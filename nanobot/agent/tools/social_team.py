"""
社交团队管理工具 - NanoBot 数字员工
用于管理 socialagent 中的社交智能体团队
"""
import json
import requests
from typing import Any, List, Optional
from datetime import datetime

from nanobot.agent.tools.base import Tool


# 配置
SOCIAL_AGENT_API = "http://localhost:10016"


class SocialTeamManager:
    """社交智能体团队管理器"""

    def __init__(self, api_base: str = SOCIAL_AGENT_API):
        self.api_base = api_base

    def get_all_agents(self) -> List[Any]:
        """获取所有社交智能体"""
        try:
            response = requests.get(f"{self.api_base}/social_network", timeout=10)
            if response.status_code == 200:
                agents = response.json()
                if isinstance(agents, list):
                    return agents
            return []
        except Exception as e:
            return [{"error": str(e)}]

    def get_agent(self, agent_id: str) -> Optional[Any]:
        """获取单个智能体详情"""
        try:
            response = requests.get(f"{self.api_base}/social_network/{agent_id}", timeout=10)
            if response.status_code == 200:
                data = response.json()
                return data.get("data") if isinstance(data, dict) else data
            return None
        except Exception as e:
            return {"error": str(e)}

    def get_agent_capabilities(self, agent_id: str) -> dict:
        """获取智能体的能力详情"""
        agent = self.get_agent(agent_id)
        if not agent or "error" in agent:
            return {"error": agent.get("error") if agent else "Agent not found"}
        return {
            "agent_id": agent.get("id"),
            "name": agent.get("name"),
            "platforms": agent.get("platforms", []),
            "tools": agent.get("tools", []),
            "type": agent.get("type"),
            "persona": agent.get("persona", ""),
        }

    def get_all_agents_capabilities(self) -> List[dict]:
        """获取所有智能体的能力列表"""
        agents = self.get_all_agents()
        capabilities = []
        for agent in agents:
            if agent.get("type") == "social":
                caps = self.get_agent_capabilities(agent.get("id"))
                capabilities.append(caps)
        return capabilities

    def send_message(self, agent_id: str, message: str) -> dict:
        """发送消息给智能体"""
        try:
            url = f"{self.api_base}/social_network/{agent_id}/messages"
            data = {"message": message, "stream": "false"}
            response = requests.post(url, data=data, timeout=300)
            if response.status_code == 200:
                return response.json()
            return {"error": f"HTTP {response.status_code}", "detail": response.text}
        except Exception as e:
            return {"error": str(e)}

    def get_task_status(self, agent_id: str) -> dict:
        """获取智能体的任务状态"""
        try:
            response = requests.get(
                f"{self.api_base}/social_network/social/{agent_id}/tasks_debug",
                timeout=10
            )
            if response.status_code == 200:
                return response.json()
            return {"error": f"HTTP {response.status_code}"}
        except Exception as e:
            return {"error": str(e)}

    def create_browse_task(self, agent_id: str, platform: str,
                           browse_type: str, task_duration: int = 5,
                           task_content: str = "") -> dict:
        """创建浏览任务"""
        message = f"""在 {platform} 平台上进行 {browse_type} 类型浏览"""
        if task_content:
            message += f"，重点关注：{task_content}"
        if task_duration:
            message += f"，浏览时长：{task_duration} 分钟"
        return self.send_message(agent_id, message)

    def create_interact_task(self, agent_id: str, platform: str,
                             action_type: str, target_url: str,
                             content: str = "") -> dict:
        """创建互动任务"""
        message = f"""在 {platform} 上进行 {action_type} 操作"""
        if target_url:
            message += f"，目标内容：{target_url}"
        if content:
            message += f"，内容：{content}"
        return self.send_message(agent_id, message)


# 全局实例
_manager: Optional[SocialTeamManager] = None


def _get_manager() -> SocialTeamManager:
    global _manager
    if _manager is None:
        _manager = SocialTeamManager()
    return _manager


# ==================== Tool 类实现 ====================

class GetSocialAgentsTool(Tool):
    """获取所有社交智能体列表"""

    name = "get_social_agents"
    description = "获取所有社交智能体列表，了解团队成员的人设、ID和支持的平台"
    parameters = {
        "type": "object",
        "properties": {},
        "required": []
    }

    async def execute(self, **kwargs: Any) -> str:
        manager = _get_manager()
        agents = manager.get_all_agents()

        if not agents:
            return json.dumps({"error": "无法获取智能体列表，请检查 socialagent 服务是否启动"}, ensure_ascii=False, indent=2)

        social_agents = [a for a in agents if a.get("type") == "social"]

        result = {
            "total": len(social_agents),
            "agents": [
                {
                    "id": a.get("id"),
                    "name": a.get("name"),
                    "platforms": a.get("platforms", []),
                    "tools_count": len(a.get("tools", []))
                }
                for a in social_agents
            ]
        }

        return json.dumps(result, ensure_ascii=False, indent=2)


class GetAgentCapabilitiesTool(Tool):
    """获取指定智能体的详细能力"""

    name = "get_agent_capabilities"
    description = "获取指定社交智能体的详细能力，包括人设、可用的工具和社交平台"
    parameters = {
        "type": "object",
        "properties": {
            "agent_id": {"type": "string", "description": "社交智能体的ID"}
        },
        "required": ["agent_id"]
    }

    async def execute(self, agent_id: str = "", **kwargs: Any) -> str:
        manager = _get_manager()
        capabilities = manager.get_agent_capabilities(agent_id)
        return json.dumps(capabilities, ensure_ascii=False, indent=2)


class SendTaskToAgentTool(Tool):
    """发送任务给智能体"""

    name = "send_task_to_agent"
    description = "发送任务描述给指定的社交智能体，让其执行社交媒体任务"
    parameters = {
        "type": "object",
        "properties": {
            "agent_id": {"type": "string", "description": "社交智能体的ID"},
            "task_description": {"type": "string", "description": "任务描述，告诉智能体要做什么"}
        },
        "required": ["agent_id", "task_description"]
    }

    async def execute(self, agent_id: str = "", task_description: str = "", **kwargs: Any) -> str:
        manager = _get_manager()
        result = manager.send_message(agent_id, task_description)
        return json.dumps(result, ensure_ascii=False, indent=2)


class GetTaskStatusTool(Tool):
    """获取智能体任务状态"""

    name = "get_task_status"
    description = "获取指定社交智能体的当前任务执行状态和完成情况"
    parameters = {
        "type": "object",
        "properties": {
            "agent_id": {"type": "string", "description": "社交智能体的ID"}
        },
        "required": ["agent_id"]
    }

    async def execute(self, agent_id: str = "", **kwargs: Any) -> str:
        manager = _get_manager()
        status = manager.get_task_status(agent_id)
        return json.dumps(status, ensure_ascii=False, indent=2)


class AssignBrowseTaskTool(Tool):
    """分配浏览任务"""

    name = "assign_browse_task"
    description = "分配社交媒体浏览任务给智能体，支持随机浏览、深度浏览和深度搜索"
    parameters = {
        "type": "object",
        "properties": {
            "agent_id": {"type": "string", "description": "社交智能体的ID"},
            "platform": {
                "type": "string",
                "description": "平台名称",
                "enum": ["Instagram", "Twitter", "Reddit", "Facebook", "Threads", "TikTok", "YouTube"]
            },
            "browse_type": {
                "type": "string",
                "description": "浏览类型",
                "enum": ["randomBrowse", "deepBrowse", "deepSearch"]
            },
            "task_duration": {"type": "integer", "description": "浏览时长（分钟）", "minimum": 1, "maximum": 20},
            "task_content": {"type": "string", "description": "浏览重点描述"}
        },
        "required": ["agent_id", "platform", "browse_type"]
    }

    async def execute(self, agent_id: str = "", platform: str = "",
                     browse_type: str = "", task_duration: int = 5,
                     task_content: str = "", **kwargs: Any) -> str:
        manager = _get_manager()
        result = manager.create_browse_task(agent_id, platform, browse_type, task_duration, task_content)
        return json.dumps(result, ensure_ascii=False, indent=2)


class AssignInteractTaskTool(Tool):
    """分配互动任务"""

    name = "assign_interact_task"
    description = "分配社交媒体互动任务（点赞、评论、转发、关注等）给智能体"
    parameters = {
        "type": "object",
        "properties": {
            "agent_id": {"type": "string", "description": "社交智能体的ID"},
            "platform": {
                "type": "string",
                "description": "平台名称",
                "enum": ["Instagram", "Twitter", "Reddit", "Facebook", "Threads", "TikTok", "YouTube"]
            },
            "action_type": {
                "type": "string",
                "description": "互动类型",
                "enum": ["post", "like", "comment", "share", "follow"]
            },
            "target_url": {"type": "string", "description": "目标内容URL"},
            "content": {"type": "string", "description": "评论内容（可选）"}
        },
        "required": ["agent_id", "platform", "action_type", "target_url"]
    }

    async def execute(self, agent_id: str = "", platform: str = "",
                     action_type: str = "", target_url: str = "",
                     content: str = "", **kwargs: Any) -> str:
        manager = _get_manager()
        result = manager.create_interact_task(agent_id, platform, action_type, target_url, content)
        return json.dumps(result, ensure_ascii=False, indent=2)


class CreateCampaignTool(Tool):
    """创建社交媒体活动"""

    name = "create_social_campaign"
    description = "创建一个社交媒体推广活动，自动为多个平台的智能体分配任务"
    parameters = {
        "type": "object",
        "properties": {
            "campaign_name": {"type": "string", "description": "活动名称"},
            "campaign_theme": {"type": "string", "description": "活动主题/关键词"},
            "platforms": {
                "type": "array",
                "items": {"type": "string"},
                "description": "目标平台列表",
                "enum": ["Instagram", "Twitter", "Reddit", "Facebook", "Threads", "TikTok", "YouTube"]
            }
        },
        "required": ["campaign_name", "campaign_theme"]
    }

    async def execute(self, campaign_name: str = "", campaign_theme: str = "",
                     platforms: List[str] = None, **kwargs: Any) -> str:
        manager = _get_manager()
        agents = manager.get_all_agents_capabilities()

        if not agents:
            return json.dumps({"error": "没有可用的社交智能体"}, ensure_ascii=False, indent=2)

        valid_platforms = ["Instagram", "Twitter", "Reddit", "Facebook", "Threads", "TikTok", "YouTube"]
        if platforms is None:
            platforms = valid_platforms

        results = []
        for platform in platforms:
            for agent in agents:
                agent_platforms = agent.get("platforms", [])
                if platform in agent_platforms:
                    task_result = manager.create_browse_task(
                        agent.get("agent_id"), platform, "deepSearch", 10, campaign_theme
                    )
                    results.append({
                        "agent_id": agent.get("agent_id"),
                        "agent_name": agent.get("name"),
                        "platform": platform,
                        "task": task_result
                    })
                    break

        campaign_result = {
            "campaign_name": campaign_name,
            "campaign_theme": campaign_theme,
            "platforms": platforms,
            "assigned_tasks": len(results),
            "tasks": results
        }

        return json.dumps(campaign_result, ensure_ascii=False, indent=2)


class GetTeamStatusTool(Tool):
    """获取团队状态"""

    name = "get_team_status"
    description = "获取整个社交智能体团队的状态，包括所有智能体的任务完成情况"
    parameters = {
        "type": "object",
        "properties": {},
        "required": []
    }

    async def execute(self, **kwargs: Any) -> str:
        manager = _get_manager()
        agents = manager.get_all_agents_capabilities()

        if not agents:
            return json.dumps({"error": "没有可用的社交智能体"}, ensure_ascii=False, indent=2)

        team_status = {
            "timestamp": datetime.now().isoformat(),
            "total_agents": len(agents),
            "agents": []
        }

        for agent in agents:
            agent_id = agent.get("agent_id")
            task_status = manager.get_task_status(agent_id)

            team_status["agents"].append({
                "agent_id": agent_id,
                "name": agent.get("name"),
                "platforms": agent.get("platforms", []),
                "task_status": task_status.get("debug_info", {})
            })

        return json.dumps(team_status, ensure_ascii=False, indent=2)


# ==================== 注册所有工具 ====================

def get_all_social_team_tools() -> list:
    """获取所有社交团队管理工具"""
    return [
        GetSocialAgentsTool(),
        GetAgentCapabilitiesTool(),
        SendTaskToAgentTool(),
        GetTaskStatusTool(),
        AssignBrowseTaskTool(),
        AssignInteractTaskTool(),
        CreateCampaignTool(),
        GetTeamStatusTool(),
    ]