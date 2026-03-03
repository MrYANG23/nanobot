"""WebUI server for nanobot using FastAPI."""

from __future__ import annotations

import asyncio
import json
import uuid
from pathlib import Path
from typing import TYPE_CHECKING, Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from nanobot import __version__

if TYPE_CHECKING:
    from nanobot.agent.loop import AgentLoop

# ============================================================================
# API Models
# ============================================================================


class ChatMessage(BaseModel):
    """Chat message model."""
    role: str
    content: str
    timestamp: Optional[str] = None


class ChatRequest(BaseModel):
    """Chat request model."""
    message: str
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    """Chat response model."""
    session_id: str
    message: str
    thinking: Optional[str] = None


class SessionInfo(BaseModel):
    """Session info model."""
    id: str
    name: str
    channel: str
    last_message: Optional[str] = None
    updated_at: Optional[str] = None


# ============================================================================
# Global state
# ============================================================================

_web_server: "WebServer" | None = None
_agent_loop: "AgentLoop | None" = None


class WebServer:
    """WebUI server for nanobot."""

    def __init__(
        self,
        agent_loop: "AgentLoop",
        host: str = "127.0.0.1",
        port: int = 8080,
        static_dir: Path | None = None,
    ):
        self.agent_loop = agent_loop
        self.host = host
        self.port = port
        self.static_dir = static_dir or Path(__file__).parent / "static"
        self.templates_dir = Path(__file__).parent / "templates"

        self.app = None
        self._router = APIRouter()
        self._setup_routes()

    def _setup_routes(self) -> None:
        """Setup API routes."""
        # Static files
        if self.static_dir.exists():
            self._router.mount(
                "/static",
                StaticFiles(directory=str(self.static_dir)),
                name="static",
            )

        # Templates
        self._templates = Jinja2Templates(directory=str(self.templates_dir))

        # API endpoints
        self._router.add_api_route("/", self.index, methods=["GET"])
        self._router.add_api_route("/chat", self.chat, methods=["POST"])
        self._router.add_api_route("/chat/stream", self.chat_stream, methods=["POST"])
        self._router.add_api_route("/sessions", self.list_sessions, methods=["GET"])
        self._router.add_api_route(
            "/sessions/{session_id}/history",
            self.get_session_history,
            methods=["GET"],
        )
        self._router.add_api_route(
            "/sessions/{session_id}",
            self.delete_session,
            methods=["DELETE"],
        )
        self._router.add_api_route("/config", self.get_config, methods=["GET"])
        self._router.add_api_route(
            "/config",
            self.update_config,
            methods=["PUT", "POST"],
        )
        self._router.add_api_route(
            "/channels",
            self.list_channels,
            methods=["GET"],
        )
        self._router.add_api_route("/health", self.health, methods=["GET"])

        # Instance management routes
        self._router.add_api_route("/instances", self.list_instances, methods=["GET"])
        self._router.add_api_route("/instances", self.create_instance, methods=["POST"])
        self._router.add_api_route(
            "/instances/{instance_id}",
            self.get_instance,
            methods=["GET"],
        )
        self._router.add_api_route(
            "/instances/{instance_id}",
            self.update_instance,
            methods=["PUT"],
        )
        self._router.add_api_route(
            "/instances/{instance_id}",
            self.delete_instance,
            methods=["DELETE"],
        )
        self._router.add_api_route(
            "/instances/{instance_id}/start",
            self.start_instance,
            methods=["POST"],
        )
        self._router.add_api_route(
            "/instances/{instance_id}/stop",
            self.stop_instance,
            methods=["POST"],
        )
        self._router.add_api_route(
            "/instances/{instance_id}/status",
            self.get_instance_status,
            methods=["GET"],
        )

    async def index(self, request: Request) -> HTMLResponse:
        """Render main chat page."""
        return self._templates.TemplateResponse(
            "index.html",
            {"request": request, "version": __version__},
        )

    async def chat(self, request: Request) -> JSONResponse:
        """Handle chat message (non-streaming)."""
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON")

        message = body.get("message", "").strip()
        if not message:
            raise HTTPException(status_code=400, detail="Empty message")

        session_id = body.get("session_id") or str(uuid.uuid4())

        # Track thinking content
        thinking_content: list[str] = []

        async def on_progress(content: str) -> None:
            """Capture thinking progress."""
            thinking_content.append(content)

        try:
            # Use agent_loop.process_direct for processing
            response = await self.agent_loop.process_direct(
                content=message,
                session_key=f"console:{session_id}",
                channel="console",
                chat_id=session_id,
                on_progress=on_progress,
            )
        except Exception as e:
            return JSONResponse({
                "session_id": session_id,
                "message": f"Sorry, an error occurred: {str(e)}",
                "thinking": None,
            })

        return JSONResponse({
            "session_id": session_id,
            "message": response or "No response",
            "thinking": "\n".join(thinking_content) if thinking_content else None,
        })

    async def chat_stream(self, request: Request) -> JSONResponse:
        """Handle streaming chat message."""
        # For simplicity, return the same as non-streaming
        # In production, you'd use Server-Sent Events (SSE)
        return await self.chat(request)

    async def list_sessions(self) -> JSONResponse:
        """List all sessions."""
        sessions = []
        for session in self.agent_loop.sessions.list_sessions():
            sessions.append({
                "id": session.key,
                "name": session.name or f"Session {session.key[:8]}",
                "channel": session.channel,
                "last_message": session.last_message,
                "updated_at": session.updated_at.isoformat() if session.updated_at else None,
            })
        return JSONResponse(sessions)

    async def get_session_history(self, session_id: str) -> JSONResponse:
        """Get session chat history."""
        session = self.agent_loop.sessions.get_session(session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

        messages = []
        for msg in session.history:
            messages.append({
                "role": msg.get("role", "user"),
                "content": msg.get("content", ""),
            })

        return JSONResponse({"session_id": session_id, "messages": messages})

    async def delete_session(self, session_id: str) -> JSONResponse:
        """Delete a session."""
        self.agent_loop.sessions.delete_session(session_id)
        return JSONResponse({"status": "ok"})

    async def get_config(self, request: Request) -> JSONResponse:
        """Get current config."""
        from nanobot.config.loader import get_config_path

        config_path = get_config_path()
        if config_path.exists():
            with open(config_path) as f:
                config = json.load(f)
        else:
            config = {}

        # Mask sensitive fields
        sensitive_keys = ["apiKey", "api_key", "password", "token", "secret"]
        for key in sensitive_keys:
            if key in config:
                config[key] = "***" if config[key] else ""

        return JSONResponse(config)

    async def update_config(self, request: Request) -> JSONResponse:
        """Update config."""
        from nanobot.config.loader import get_config_path, load_config, save_config
        from nanobot.config.schema import Config

        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON")

        config_path = get_config_path()
        config_path.parent.mkdir(parents=True, exist_ok=True)

        # Read existing config
        existing = {}
        if config_path.exists():
            existing = load_config().model_dump()

        # Update (preserve masked values if not provided)
        # For simplicity, just save the new config
        # In production, you'd want to merge properly
        try:
            merged = Config(**{**existing, **body})
            save_config(merged)
        except Exception:
            # Fallback: just save JSON
            with open(config_path, "w") as f:
                json.dump(body, f, indent=2)

        return JSONResponse({"status": "ok"})

    async def list_channels(self) -> JSONResponse:
        """List available channels."""
        # Return static list of supported channels
        channels = [
            {"id": "console", "name": "Web Console", "status": "active"},
            {"id": "telegram", "name": "Telegram", "status": "configured"},
            {"id": "discord", "name": "Discord", "status": "configured"},
            {"id": "slack", "name": "Slack", "status": "configured"},
            {"id": "feishu", "name": "Feishu", "status": "configured"},
            {"id": "dingtalk", "name": "DingTalk", "status": "configured"},
            {"id": "whatsapp", "name": "WhatsApp", "status": "configured"},
            {"id": "matrix", "name": "Matrix", "status": "configured"},
            {"id": "email", "name": "Email", "status": "configured"},
        ]
        return JSONResponse(channels)

    async def health(self) -> JSONResponse:
        """Health check endpoint."""
        return JSONResponse({
            "status": "ok",
            "version": __version__,
        })

    # -------------------------------------------------------------------------
    # Instance Management
    # -------------------------------------------------------------------------

    async def list_instances(self) -> JSONResponse:
        """List all bot instances."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()
        instances = manager.list_instances()
        return JSONResponse([
            {
                "id": i.id,
                "name": i.name,
                "config_path": i.config_path,
                "port": i.port,
                "status": i.status,
                "pid": i.pid,
                "created_at": i.created_at,
                "channels": i.channels,
            }
            for i in instances
        ])

    async def create_instance(self, request: Request) -> JSONResponse:
        """Create a new bot instance."""
        from nanobot.web.instances import get_instance_manager

        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON")

        manager = get_instance_manager()

        try:
            instance = manager.create_instance(
                name=body.get("name", "New Bot"),
                port=body.get("port", 18791),
                model=body.get("model", "anthropic/claude-sonnet-4-20250514"),
                provider=body.get("provider", "anthropic"),
                channels=body.get("channels", []),
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        return JSONResponse({
            "id": instance.id,
            "name": instance.name,
            "config_path": instance.config_path,
            "port": instance.port,
            "status": instance.status,
            "created_at": instance.created_at,
            "channels": instance.channels,
        }, status_code=201)

    async def get_instance(self, instance_id: str) -> JSONResponse:
        """Get a specific instance."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()
        instance = manager.get_instance(instance_id)

        if not instance:
            raise HTTPException(status_code=404, detail="Instance not found")

        return JSONResponse({
            "id": instance.id,
            "name": instance.name,
            "config_path": instance.config_path,
            "port": instance.port,
            "status": instance.status,
            "pid": instance.pid,
            "created_at": instance.created_at,
            "channels": instance.channels,
        })

    async def update_instance(self, request: Request, instance_id: str) -> JSONResponse:
        """Update an instance."""
        from nanobot.web.instances import get_instance_manager

        try:
            body = await request.json()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON")

        manager = get_instance_manager()

        instance = manager.update_instance(
            instance_id=instance_id,
            name=body.get("name"),
            port=body.get("port"),
            model=body.get("model"),
            provider=body.get("provider"),
            channels=body.get("channels"),
        )

        if not instance:
            raise HTTPException(status_code=404, detail="Instance not found")

        return JSONResponse({
            "id": instance.id,
            "name": instance.name,
            "config_path": instance.config_path,
            "port": instance.port,
            "status": instance.status,
            "channels": instance.channels,
        })

    async def delete_instance(self, instance_id: str) -> JSONResponse:
        """Delete an instance."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()
        success = manager.delete_instance(instance_id)

        if not success:
            raise HTTPException(status_code=404, detail="Instance not found")

        return JSONResponse({"status": "ok"})

    async def start_instance(self, instance_id: str) -> JSONResponse:
        """Start an instance."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()

        try:
            instance = manager.start_instance(instance_id)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        return JSONResponse({
            "id": instance.id,
            "name": instance.name,
            "status": instance.status,
            "pid": instance.pid,
        })

    async def stop_instance(self, instance_id: str) -> JSONResponse:
        """Stop an instance."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()

        try:
            instance = manager.stop_instance(instance_id)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))

        return JSONResponse({
            "id": instance.id,
            "name": instance.name,
            "status": instance.status,
        })

    async def get_instance_status(self, instance_id: str) -> JSONResponse:
        """Get detailed status of an instance."""
        from nanobot.web.instances import get_instance_manager

        manager = get_instance_manager()
        status = manager.get_instance_status(instance_id)

        if "error" in status:
            raise HTTPException(status_code=404, detail=status["error"])

        return JSONResponse(status)

    def get_router(self) -> APIRouter:
        """Get the API router."""
        return self._router


def create_web_server(
    agent_loop: "AgentLoop",
    host: str = "127.0.0.1",
    port: int = 8080,
    static_dir: Path | None = None,
) -> WebServer:
    """Create and configure the web server."""
    global _web_server, _agent_loop
    _agent_loop = agent_loop
    _web_server = WebServer(
        agent_loop=agent_loop,
        host=host,
        port=port,
        static_dir=static_dir,
    )
    return _web_server


def get_web_server() -> WebServer | None:
    """Get the current web server instance."""
    return _web_server