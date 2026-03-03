---
name: social-team
description: 社交团队管理 - 管理社交智能体团队，执行社交媒体任务
metadata: {"nanobot":{"emoji":"📱","always":true,"requires":{}}}
---

# 社交团队管理

管理社交智能体团队，执行社交媒体营销任务。

## 功能概述

1. **了解团队成员**: 获取所有社交智能体的人设、能力、支持的平台
2. **任务分配**: 分配浏览、互动等任务给合适的智能体
3. **活动策划**: 根据事件创建社交媒体活动并分配任务
4. **进度跟踪**: 跟踪每个智能体的任务完成情况

## API 端点

所有请求发送到 socialagent 后端: `http://localhost:10016`

### 获取所有社交智能体

```bash
curl -s http://localhost:10016/social_network | jq .
```

返回每个智能体的:
- id: 智能体ID
- name: 人设名称
- type: social
- platforms: 支持的平台列表
- tools: 可用工具列表

### 获取单个智能体详情

```bash
curl -s http://localhost:10016/social_network/{agent_id} | jq .
```

### 获取智能体任务状态

```bash
# 获取今天的任务
curl -s "http://localhost:10016/social_network/social/{agent_id}/tasks_debug" | jq .
```

### 发送消息给智能体

```bash
curl -s -X POST "http://localhost:10016/social_network/{agent_id}/messages" \
  -F "message=帮我搜索今天的科技新闻" \
  -F "stream=false"
```

### 流式响应（实时看到处理过程）

```bash
curl -s -X POST "http://localhost:10016/social_network/{agent_id}/messages" \
  -F "message=帮我搜索科技新闻" \
  -F "stream=true"
```

## 社交智能体能力参考

| 智能体人设 | 支持平台 | 能力 |
|-----------|---------|------|
| 小明 | Twitter, Instagram | 发布、点赞、评论、转发 |
| 小红 | YouTube, TikTok | 视频内容浏览、点赞 |
| ... | ... | ... |

## 平台支持

所有智能体支持以下平台: Instagram, Twitter, Reddit, Facebook, Threads, TikTok, YouTube

### 浏览类型
- `randomBrowse`: 随机浏览（滑动内容）
- `deepBrowse`: 深度浏览（根据兴趣互动）
- `deepSearch`: 深度搜索并浏览

### 动作类型
- `post`: 发布内容
- `like`: 点赞
- `comment`: 评论
- `share`: 转发
- `follow`: 关注
- `commentControl`: 评论操控

## 使用示例

### 1. 了解团队成员
```
用户: 列出所有社交智能体及其能力
Agent: 调用 get_social_agents 获取并展示
```

### 2. 分配任务
```
用户: 让张三去 Twitter 上搜索 AI 相关内容并进行深度浏览
Agent: 调用 send_message 给对应智能体
```

### 3. 创建活动
```
用户: 针对"新品发布"事件，创建一个社交媒体推广活动
Agent:
  1. 网上搜索相关信息
  2. 为每个智能体分配任务
  3. 跟踪完成情况
```

## 任务状态跟踪

使用 `get_task_status` 工具可以查看:
- pending: 待执行
- processing: 执行中
- completed: 已完成
- failed: 失败