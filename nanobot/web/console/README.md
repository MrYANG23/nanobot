# nanobot Web UI 改造

将原有的简单 HTML Web UI 改造为类似 CoPaw 的 React + TypeScript 完整管理界面。

## 项目结构

```
nanobot/
└── web/
    ├── console/          # React 前端 (Vite + Ant Design)
    │   ├── src/
    │   │   ├── pages/    # 页面组件
    │   │   │   ├── Chat/              # 聊天页面
    │   │   │   ├── Settings/          # 设置页面
    │   │   │   │   ├── Models/        # 模型配置
    │   │   │   │   └── Environments/  # 环境变量
    │   │   │   ├── Control/           # 控制页面
    │   │   │   │   ├── Channels/      # 渠道管理
    │   │   │   │   └── Sessions/     # 会话管理
    │   │   │   └── Agent/             # Agent 页面
    │   │   │       ├── Workspace/     # 工作空间
    │   │   │       ├── Skills/       # 技能管理
    │   │   │       ├── MCP/          # MCP 客户端
    │   │   │       └── Config/        # Agent 配置
    │   │   ├── layouts/    # 布局组件
    │   │   └── api/        # API 模块
    │   ├── package.json
    │   └── vite.config.ts
    └── server.py           # FastAPI 后端
```

## 启动方式

### 1. 启动后端

在 worktree 目录中启动：

```bash
cd D:\YH_Agent\nanobot-ui

# 激活虚拟环境（如果需要）
.venv\Scripts\activate

# 启动后端服务
python -m nanobot web
```

后端默认运行在 `http://127.0.0.1:8080`

### 2. 启动前端

```bash
cd D:\YH_Agent\nanobot-ui\nanobot\web\console

# 安装依赖（首次）
npm install

# 启动开发服务器
npm run dev
```

前端默认运行在 `http://localhost:5173`，并代理 API 请求到后端。

## 功能特性

### Chat 页面
- 会话列表管理
- 消息发送/接收
- 流式响应支持
- 会话历史记录

### Control - Channels
- 渠道状态查看
- 渠道启用/禁用
- 渠道配置
- 支持的渠道：
  - Web Console
  - Telegram
  - Discord
  - Slack
  - Feishu (飞书)
  - DingTalk (钉钉)
  - WhatsApp
  - Matrix
  - Email
  - QQ

### Control - Sessions
- 会话列表
- 查看会话详情
- 继续聊天
- 删除会话

### Agent - Workspace
- 文件浏览器
- Markdown 文件编辑
- 文件上传/下载

### Agent - Skills
- 技能卡片展示
- 从 Hub 导入技能
- 创建自定义技能
- 启用/禁用技能

### Agent - MCP
- MCP (Model Context Protocol) 客户端管理
- 本地/远程客户端区分
- JSON 配置编辑

### Agent - Config
- 最大迭代次数配置
- 最大输入长度配置
- 内存窗口配置
- 工具迭代限制

### Settings - Models
- 多 LLM Provider 配置
  - Anthropic (Claude)
  - OpenAI
  - DeepSeek
  - Google (Gemini)
  - OpenRouter
  - Ollama (本地)
- API Key 管理
- API Base URL 配置
- 默认模型选择

### Settings - Environments
- 环境变量管理
- API Key 配置
- 配置描述

## API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/chat` | POST | 发送消息 |
| `/sessions` | GET | 获取会话列表 |
| `/sessions` | POST | 创建新会话 |
| `/sessions/{id}` | GET | 获取会话历史 |
| `/sessions/{id}` | DELETE | 删除会话 |
| `/config` | GET | 获取配置 |
| `/config` | POST | 更新配置 |
| `/providers` | GET | 获取可用提供商 |
| `/channels` | GET | 获取渠道列表 |
| `/workspace/files` | GET | 获取文件列表 |
| `/skills` | GET | 获取技能列表 |
| `/mcp` | GET | 获取 MCP 客户端 |
| `/health` | GET | 健康检查 |

## 技术栈

- **前端**：React 18 + TypeScript + Vite
- **UI 组件**：Ant Design 5
- **状态管理**：ahooks
- **路由**：React Router DOM
- **图标**：lucide-react
- **后端**：FastAPI (Python)
- **主题**：深色主题

## 注意事项

1. 首次运行需要先安装前端依赖：`npm install`
2. 后端需要正确配置 LLM Provider 的 API Key
3. 聊天功能需要至少配置一个模型才能使用

## Git Worktree

此项目使用 Git Worktree 进行并行开发：

- `D:\YH_Agent\nanobot` - 主分支（其他修改）
- `D:\YH_Agent\nanobot-ui` - UI 改造分支 (feature/ui-redesign)

完成改造后可合并回主分支：
```bash
git checkout main
git merge feature/ui-redesign
```