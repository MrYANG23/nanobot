# nanobot 结构解析

**日期**: 2026-02-27

---

## 1. 整体架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                      nanobot gateway                            │
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │   Channels   │───▶│  MessageBus  │◀───│   AgentLoop      │  │
│  │  (Telegram,  │    │   (Queue)    │    │   (核心引擎)      │  │
│  │   DingTalk,  │    │              │    │                  │  │
│  │   Discord,   │    │  inbound     │    │  ┌────────────┐  │  │
│  │   Feishu...) │    │  outbound    │    │  │  Provider  │  │  │
│  └──────────────┘    └──────────────┘    │  │  (LLM)     │  │  │
│                                          │  └────────────┘  │  │
│                                          │                  │  │
│                                          │  ┌────────────┐  │  │
│                                          │  │  Tools     │  │  │
│                                          │  │ (工具集)   │  │  │
│                                          │  └────────────┘  │  │
│                                          └──────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. 核心组件

### 2.1 MessageBus (消息总线)

**位置**: `nanobot/bus/queue.py`

```python
class MessageBus:
    def __init__(self):
        self.inbound: asyncio.Queue[InboundMessage] = asyncio.Queue()
        self.outbound: asyncio.Queue[OutboundMessage] = asyncio.Queue()
```

**作用**: 解耦通道(Channels)和Agent之间的通信

- **inbound queue**: 通道收到消息后放入此队列
- **outbound queue**: Agent处理完后，响应放入此队列

**消息类型**:

```python
# InboundMessage - 接收到的消息
@dataclass
class InboundMessage:
    channel: str       # telegram, discord, slack, whatsapp
    sender_id: str     # 用户ID
    chat_id: str       # 聊天ID
    content: str       # 消息内容
    media: list[str]   # 媒体URL
    metadata: dict     # 通道特定数据

# OutboundMessage - 发送的消息
@dataclass
class OutboundMessage:
    channel: str
    chat_id: str
    content: str
    reply_to: str | None
    media: list[str]
    metadata: dict
```

---

### 2.2 AgentLoop (Agent核心引擎)

**位置**: `nanobot/agent/loop.py`

**核心流程**:

```
1. run() - 主循环
   └─> 从 inbound queue 获取消息 (bus.consume_inbound)
       └─> _process_message(msg) - 处理单条消息
           ├─> 获取/创建会话 (sessions.get_or_create)
           ├─> 获取历史记录 (session.get_history)
           ├─> 构建消息上下文 (context.build_messages)
           │   ├─> 系统提示 (build_system_prompt)
           │   │   ├─> 核心身份 (_get_identity)
           │   │   ├─> Bootstrap文件 (AGENTS.md, SOUL.md...)
           │   │   ├─> 记忆上下文 (memory.get_memory_context)
           │   │   └─> 技能 (skills.get_always_skills)
           │   ├─> 历史消息
           │   └─> 当前消息
           └─> _run_agent_loop(messages) - 执行 Agent 循环
               └─> 循环直到达到 max_iterations 或 LLM 返回文本
                   ├─> provider.chat() - 调用 LLM
                   │   └─> 如果有 tool_calls:
                   │       ├─> 执行工具 (tools.execute)
                   │       ├─> 添加结果到消息列表
                   │       └─> 继续循环
                   └─> 返回最终内容
```

---

### 2.3 Channels (消息通道)

**位置**: `nanobot/channels/`

| 通道 | 文件 | 说明 |
|------|------|------|
| DingTalk | `dingtalk.py` | 钉钉 WebSocket 模式 |
| Telegram | `telegram.py` | Telegram Bot API |
| Discord | `discord.py` | Discord Gateway |
| Feishu | `feishu.py` | 飞书卡片机器人 |
| Slack | `slack.py` | Slack Socket Mode |
| WhatsApp | `whatsapp.py` | WhatsApp Business API |
| Email | `email.py` | IMAP/SMTP |
| MoChat | `mochat.py` | MoChat 企业微信 |
| QQ | `qq.py` | QQ 频道机器人 |

**工作流程**:

```
外部消息 ──▶ Channel._handle_message() ──▶
    bus.publish_inbound(msg) ──▶
    MessageBus.inbound queue
```

**Channel 基类** (`nanobot/channels/base.py`):

```python
class BaseChannel:
    def __init__(self, config, bus: MessageBus):
        self.bus = bus
        self.config = config

    async def _handle_message(self, sender_id, chat_id, content, ...):
        # 权限检查
        if not self.is_allowed(sender_id):
            return

        # 创建消息并发布到总线
        msg = InboundMessage(
            channel=self.name,
            sender_id=sender_id,
            chat_id=chat_id,
            content=content,
            ...
        )
        await self.bus.publish_inbound(msg)

    async def send(self, msg: OutboundMessage):
        # 发送消息到对应平台
        ...
```

---

### 2.4 Provider (LLM 提供商)

**位置**: `nanobot/providers/`

| 提供商 | 文件 | 配置项 |
|--------|------|--------|
| Anthropic | `__init__.py` | `apiKey` |
| OpenAI | `__init__.py` | `apiKey`, `apiBase` |
| OpenRouter | `__init__.py` | `apiKey` |
| DeepSeek | `__init__.py` | `apiKey` |
| Zhipu (智谱) | `__init__.py` | `apiKey`, `apiBase` |
| DashScope | `__init__.py` | `apiKey` |
| LiteLLM | `litellm_provider.py` | `apiKey`, `apiBase` |

**Provider 基类** (`nanobot/providers/base.py`):

```python
class LLMProvider(ABC):
    @abstractmethod
    async def chat(
        self,
        messages: list[dict],
        tools: list[dict] | None = None,
        model: str | None = None,
        max_tokens: int = 4096,
        temperature: float = 0.7,
    ) -> LLMResponse:
        pass

@dataclass
class LLMResponse:
    content: str | None
    tool_calls: list[ToolCallRequest]
    finish_reason: str
    reasoning_content: str | None  # 思考模型输出
```

---

### 2.5 ToolRegistry (工具注册表)

**位置**: `nanobot/agent/tools/registry.py`

**内置工具**:

| 工具名 | 功能 | 文件 |
|--------|------|------|
| `read_file` | 读取文件内容 | `filesystem.py` |
| `write_file` | 写入文件 | `filesystem.py` |
| `edit_file` | 编辑文件 | `filesystem.py` |
| `list_dir` | 列出目录 | `filesystem.py` |
| `exec` | 执行shell命令 | `shell.py` |
| `web_search` | 网页搜索 | `web.py` |
| `web_fetch` | 获取网页内容 | `web.py` |
| `message` | 发送消息到通道 | `message.py` |
| `spawn` | 创建后台任务 | `spawn.py` |
| `cron` | 定时提醒 | `cron.py` |

**工具基类** (`nanobot/agent/tools/base.py`):

```python
class Tool(ABC):
    @property
    @abstractmethod
    def name(self) -> str:
        pass

    @property
    @abstractmethod
    def description(self) -> str:
        pass

    @property
    @abstractmethod
    def parameters(self) -> dict:
        # JSON Schema 格式
        pass

    @abstractmethod
    async def execute(self, **kwargs) -> str:
        pass
```

---

### 2.6 ContextBuilder (上下文构建)

**位置**: `nanobot/agent/context.py`

**构建系统提示的流程**:

```
build_system_prompt()
├─ _get_identity()
│   ├─ 当前时间
│   ├─ 运行时信息 (OS, Python版本)
│   └─ 工作区路径
├─ _load_bootstrap_files()
│   ├─ AGENTS.md
│   ├─ SOUL.md
│   ├─ USER.md
│   ├─ TOOLS.md
│   └─ IDENTITY.md
├─ memory.get_memory_context()
│   └─ MEMORY.md 内容
├─ skills.get_always_skills()  (always=true 的技能)
└─ skills.build_skills_summary()  (所有技能摘要)

build_messages()
├─ system prompt
├─ history (会话历史)
└─ current_message (用户当前消息)
```

---

### 2.7 SessionManager (会话管理)

**位置**: `nanobot/session/manager.py`

**会话存储**:

- 位置: `workspace/sessions/`
- 格式: JSONL (每行一个JSON)
- 命名: `{channel}_{chat_id}.jsonl`

**会话结构**:

```python
@dataclass
class Session:
    key: str                    # channel:chat_id
    messages: list[dict]        # 消息列表
    created_at: datetime
    updated_at: datetime
    metadata: dict
    last_consolidated: int      # 已整合的消息数量
```

**会话历史获取**:

```python
def get_history(self, max_messages=500):
    # 获取未整合的消息
    unconsolidated = self.messages[self.last_consolidated:]
    # 截取最近的消息
    sliced = unconsolidated[-max_messages:]
    # 跳过开头非用户消息，避免孤立的 tool_result
    ...
```

---

### 2.8 MemoryStore (记忆系统)

**位置**: `nanobot/agent/memory.py`

**双层记忆**:

| 层级 | 文件 | 用途 |
|------|------|------|
| 长期记忆 | `memory/MEMORY.md` | 重要事实、用户偏好 |
| 历史日志 | `memory/HISTORY.md` | 可grep搜索的事件记录 |

**整合机制 (Consolidation)**:

```python
async def consolidate(self, session, provider, model, ...):
    # 当消息数超过 memory_window 时触发
    # 1. 收集待整合的消息
    # 2. 调用 LLM 总结
    # 3. 调用 save_memory 工具保存
    # 4. 更新 last_consolidated 指针
```

---

### 2.9 SkillsLoader (技能系统)

**位置**: `nanobot/agent/skills.py`

**技能位置**:

- 工作区: `workspace/skills/{skill-name}/SKILL.md`
- 内置: `nanobot/skills/{skill-name}/SKILL.md`

**技能元数据** (SKILL.md 头部):

```markdown
---
name: skill-name
description: 技能描述
metadata:
  nanobot:
    always: true  # 是否始终加载
---
```

**技能加载策略**:

1. **always=true**: 完整内容加载到系统提示
2. **always=false**: 仅在技能摘要中列出，按需读取

---

## 3. 消息流转完整流程

```
用户发送消息
     │
     ▼
┌─────────────────┐
│  DingTalk SDK  │  (通过 WebSocket 接收)
└────────┬────────┘
         │
         ▼
┌─────────────────────────┐
│ NanobotDingTalkHandler │  解析消息
│ .process()              │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ BaseChannel._handle_msg │  权限检查
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ bus.publish_inbound()   │  放入 inbound queue
└────────┬────────────────┘
         │
         ▼ (AgentLoop.run 主循环)
┌─────────────────────────┐
│ bus.consume_inbound()   │  获取消息
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ _process_message()      │  处理消息
│ 1. 获取会话             │
│ 2. 获取历史             │
│ 3. 构建上下文           │
│ 4. 运行 Agent 循环      │
│ 5. 保存会话             │
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ bus.publish_outbound()  │  放入 outbound queue
└────────┬────────────────┘
         │
         ▼ (ChannelManager 分发)
┌─────────────────────────┐
│ _dispatch_outbound()    │  按通道发送
└────────┬────────────────┘
         │
         ▼
┌─────────────────────────┐
│ DingTalk 发送 HTTP      │  返回响应给用户
└─────────────────────────┘
```

---

## 4. 配置文件结构

**位置**: `~/.nanobot/config.json`

```json
{
  "agents": {
    "defaults": {
      "workspace": "~/.nanobot/workspace",
      "model": "anthropic/claude-opus-4-5",
      "maxTokens": 8192,
      "temperature": 0.1,
      "maxToolIterations": 40,
      "memoryWindow": 100
    }
  },
  "channels": {
    "dingtalk": {
      "enabled": true,
      "clientId": "...",
      "clientSecret": "...",
      "allowFrom": []
    },
    "telegram": { "enabled": false, "token": "", "allowFrom": [] },
    "feishu": { "enabled": false, "appId": "", "appSecret": "" },
    "slack": { "enabled": false, "botToken": "" },
    "discord": { "enabled": false, "token": "" }
  },
  "providers": {
    "anthropic": { "apiKey": "" },
    "zhipu": { "apiKey": "...", "apiBase": "https://open.bigmodel.cn/api/anthropic" },
    "openai": { "apiKey": "" },
    "deepseek": { "apiKey": "" }
  },
  "tools": {
    "web": {
      "search": { "apiKey": "", "maxResults": 5 }
    },
    "exec": { "timeout": 60 },
    "restrictToWorkspace": false,
    "mcpServers": {}
  },
  "gateway": {
    "host": "0.0.0.0",
    "port": 18790,
    "heartbeat": { "enabled": true, "intervalS": 1800 }
  }
}
```

---

## 5. 工作区结构

```
~/.nanobot/workspace/
├── AGENTS.md           # Agent 行为配置
├── SOUL.md             # 核心个性
├── USER.md             # 用户信息
├── TOOLS.md            # 工具说明
├── IDENTITY.md         # 身份定义
├── HEARTBEAT.md        # 心跳消息配置
├── memory/
│   ├── MEMORY.md       # 长期记忆 (重要事实)
│   └── HISTORY.md      # 历史日志 (可grep搜索)
├── skills/             # 自定义技能目录
│   └── {skill-name}/
│       ├── SKILL.md    # 技能定义
│       └── _meta.json  # 技能元数据
└── sessions/           # 会话存储 (JSONL格式)
    ├── dingtalk_123456789.jsonl
    └── cli_direct.jsonl
```

---

## 6. 启动流程

**命令**: `nanobot gateway`

```
1. load_config()
   └─> 读取 ~/.nanobot/config.json

2. 创建组件
   ├─> MessageBus()
   ├─> _make_provider(config)  # 根据 model 创建 LLM Provider
   ├─> SessionManager(workspace)
   ├─> CronService(cron_store_path)
   └─> AgentLoop(...)
       ├─> ContextBuilder(workspace)
       │   ├─> MemoryStore(workspace)
       │   └─> SkillsLoader(workspace)
       └─> ToolRegistry()
           ├─> 注册内置工具
           └─> 注册 MCP 工具

3. ChannelManager(config, bus)
   └─> 根据配置启用通道

4. 启动服务
   ├─> agent.run()  # Agent 主循环
   ├─> cron.start()  # 定时任务
   ├─> heartbeat.start()  # 心跳
   ├─> channels.start_all()  # 启动所有通道
   └─> _dispatch_outbound()  # 出站消息分发
```

---

## 7. 核心代码文件索引

| 功能 | 文件路径 |
|------|----------|
| 入口点 | `nanobot/__main__.py` |
| CLI命令 | `nanobot/cli/commands.py` |
| Agent核心 | `nanobot/agent/loop.py` |
| 消息总线 | `nanobot/bus/queue.py` |
| 消息事件 | `nanobot/bus/events.py` |
| 通道管理 | `nanobot/channels/manager.py` |
| 通道基类 | `nanobot/channels/base.py` |
| 钉钉通道 | `nanobot/channels/dingtalk.py` |
| 上下文构建 | `nanobot/agent/context.py` |
| 会话管理 | `nanobot/session/manager.py` |
| 记忆系统 | `nanobot/agent/memory.py` |
| 技能加载 | `nanobot/agent/skills.py` |
| 工具注册 | `nanobot/agent/tools/registry.py` |
| 工具基类 | `nanobot/agent/tools/base.py` |
| LLM Provider基类 | `nanobot/providers/base.py` |
| 配置加载 | `nanobot/config/loader.py` |
| 配置schema | `nanobot/config/schema.py` |

---

## 8. 总结

nanobot 是一个**基于消息队列的异步架构**AI Agent，主要特点:

1. **解耦设计**: MessageBus 解耦通道和 Agent
2. **多通道支持**: 支持钉钉、Telegram、飞书等多种IM
3. **多LLM支持**: 通过 Provider 抽象支持多种LLM
4. **工具系统**: 灵活的 ToolRegistry 支持内置和 MCP 工具
5. **记忆系统**: 双层记忆 (MEMORY.md + HISTORY.md) + 自动整合
6. **技能系统**: 支持从 ClawHub 安装扩展技能
7. **会话管理**: JSONL 格式持久化，支持多会话

核心流程是: **消息输入 → 构建上下文 → LLM循环调用工具 → 消息输出**