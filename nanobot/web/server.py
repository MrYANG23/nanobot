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
        # Create session endpoint
        self._router.add_api_route(
            "/sessions",
            self.create_session,
            methods=["POST"],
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
        # Provider endpoints for model configuration
        self._router.add_api_route(
            "/providers",
            self.get_providers,
            methods=["GET"],
        )
        self._router.add_api_route(
            "/models",
            self.get_models,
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

    async def create_session(self, request: Request) -> JSONResponse:
        """Create a new session."""
        try:
            body = await request.json()
        except Exception:
            body = {}

        name = body.get("name", "")
        session_id = str(uuid.uuid4())

        # Create a new session
        session_key = f"console:{session_id}"
        session = self.agent_loop.sessions.get_or_create_session(
            session_key=session_key,
            channel="console",
            name=name or None,
        )

        return JSONResponse({
            "id": session.key,
            "name": session.name or f"Session {session.key[:8]}",
            "channel": session.channel,
            "last_message": None,
            "updated_at": session.updated_at.isoformat() if session.updated_at else None,
        })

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

    async def get_providers(self) -> JSONResponse:
        """Get available providers and models."""
        from nanobot.config.loader import load_config

        try:
            config = load_config()
        except Exception:
            config = None

        providers = [
            {
                "id": "anthropic",
                "name": "Anthropic (Claude)",
                "type": "remote",
                "models": [
                    "claude-opus-4-5",
                    "claude-sonnet-4-5",
                    "claude-haiku-3-5",
                ],
            },
            {
                "id": "openai",
                "name": "OpenAI",
                "type": "remote",
                "models": [
                    "gpt-4o",
                    "gpt-4o-mini",
                    "gpt-4-turbo",
                ],
            },
            {
                "id": "deepseek",
                "name": "DeepSeek",
                "type": "remote",
                "models": [
                    "deepseek-chat",
                    "deepseek-coder",
                ],
            },
            {
                "id": "google",
                "name": "Google (Gemini)",
                "type": "remote",
                "models": [
                    "gemini-2.0-flash",
                    "gemini-1.5-pro",
                ],
            },
            {
                "id": "openrouter",
                "name": "OpenRouter",
                "type": "gateway",
                "models": [
                    "anthropic/claude-opus-4-5",
                    "anthropic/claude-sonnet-4-5",
                    "openai/gpt-4o",
                ],
            },
            {
                "id": "ollama",
                "name": "Ollama (Local)",
                "type": "local",
                "models": [],
            },
        ]

        # Determine active model
        active_model = None
        if config and config.agents.defaults.model:
            active_model = {
                "provider_id": config.agents.defaults.provider or "anthropic",
                "model": config.agents.defaults.model,
            }

        return JSONResponse({
            "providers": providers,
            "active_llm": active_model,
        })

    async def get_models(self) -> JSONResponse:
        """Get available models."""
        # This is a simplified version - in production would check actual provider configs
        models = {
            "anthropic": ["claude-opus-4-5", "claude-sonnet-4-5", "claude-haiku-3-5"],
            "openai": ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
            "deepseek": ["deepseek-chat", "deepseek-coder"],
            "google": ["gemini-2.0-flash", "gemini-1.5-pro"],
            "openrouter": [
                "anthropic/claude-opus-4-5",
                "anthropic/claude-sonnet-4-5",
                "openai/gpt-4o",
                "openai/gpt-4o-mini",
            ],
        }
        return JSONResponse(models)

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