"""Multi-instance management for nanobot bots."""

from __future__ import annotations

import json
import os
import psutil
import subprocess
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from pydantic import BaseModel


class BotInstance(BaseModel):
    """Bot instance metadata."""
    id: str
    name: str
    config_path: str
    port: int
    status: str = "stopped"  # stopped, running, error
    pid: Optional[int] = None
    created_at: str
    channels: list[str] = []


class InstanceMetadata(BaseModel):
    """Metadata file structure."""
    instances: list[BotInstance] = []


class InstanceManager:
    """Manager for multiple bot instances."""

    def __init__(self, base_dir: Optional[Path] = None):
        """Initialize the instance manager.

        Args:
            base_dir: Base directory for nanobot data. Defaults to ~/.nanobot
        """
        self.base_dir = base_dir or (Path.home() / ".nanobot")
        self.instances_dir = self.base_dir / "instances"
        self.metadata_file = self.base_dir / "instances.json"
        self._ensure_directories()

    def _ensure_directories(self) -> None:
        """Ensure required directories exist."""
        self.instances_dir.mkdir(parents=True, exist_ok=True)

    def _load_metadata(self) -> InstanceMetadata:
        """Load instance metadata from file."""
        if self.metadata_file.exists():
            with open(self.metadata_file) as f:
                data = json.load(f)
                return InstanceMetadata(**data)
        return InstanceMetadata(instances=[])

    def _save_metadata(self, metadata: InstanceMetadata) -> None:
        """Save instance metadata to file."""
        with open(self.metadata_file, "w") as f:
            json.dump(metadata.model_dump(), f, indent=2)

    def list_instances(self) -> list[BotInstance]:
        """List all bot instances with updated status."""
        metadata = self._load_metadata()
        instances = []

        for instance in metadata.instances:
            # Check if process is still alive
            if instance.status == "running" and instance.pid:
                if not self._is_process_running(instance.pid):
                    instance.status = "stopped"
                    instance.pid = None

            # Update metadata if status changed
            instances.append(instance)

        # Save updated metadata
        metadata.instances = instances
        self._save_metadata(metadata)

        return instances

    def _is_process_running(self, pid: int) -> bool:
        """Check if a process is running."""
        try:
            process = psutil.Process(pid)
            return process.is_running() and process.status() != psutil.STATUS_ZOMBIE
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            return False

    def get_instance(self, instance_id: str) -> Optional[BotInstance]:
        """Get a specific instance by ID."""
        metadata = self._load_metadata()
        for instance in metadata.instances:
            if instance.id == instance_id:
                # Check if process is still alive
                if instance.status == "running" and instance.pid:
                    if not self._is_process_running(instance.pid):
                        instance.status = "stopped"
                        instance.pid = None
                        self._save_metadata(metadata)
                return instance
        return None

    def create_instance(
        self,
        name: str,
        port: int,
        model: str = "anthropic/claude-sonnet-4-20250514",
        provider: str = "anthropic",
        channels: Optional[list[str]] = None,
    ) -> BotInstance:
        """Create a new bot instance.

        Args:
            name: Display name for the instance
            port: Gateway port for the instance
            model: Model to use
            provider: Provider to use
            channels: List of channels to enable

        Returns:
            The created BotInstance
        """
        instance_id = f"bot-{uuid.uuid4().hex[:8]}"

        # Create instance directory and config
        instance_dir = self.instances_dir / instance_id
        instance_dir.mkdir(parents=True, exist_ok=True)

        # Create config file from template
        config = self._create_config(
            model=model,
            provider=provider,
            channels=channels or [],
        )

        config_path = instance_dir / "config.json"
        with open(config_path, "w") as f:
            json.dump(config, f, indent=2)

        # Create metadata
        instance = BotInstance(
            id=instance_id,
            name=name,
            config_path=str(config_path),
            port=port,
            status="stopped",
            created_at=datetime.now().isoformat(),
            channels=channels or [],
        )

        # Save metadata
        metadata = self._load_metadata()
        metadata.instances.append(instance)
        self._save_metadata(metadata)

        return instance

    def _create_config(
        self,
        model: str,
        provider: str,
        channels: list[str],
    ) -> dict[str, Any]:
        """Create a default config for a new instance."""
        config = {
            "agents": {
                "defaults": {
                    "workspace": "~/.nanobot/workspace",
                    "model": model,
                    "provider": provider,
                    "maxTokens": 8192,
                    "temperature": 0.1,
                    "maxToolIterations": 40,
                    "memoryWindow": 100,
                }
            },
            "channels": {
                "sendProgress": True,
                "sendToolHints": False,
                "whatsapp": {"enabled": "whatsapp" in channels, "bridge_url": "", "bridge_token": ""},
                "telegram": {"enabled": "telegram" in channels, "token": ""},
                "discord": {"enabled": "discord" in channels, "gateway_url": "", "bot_token": ""},
                "feishu": {"enabled": "feishu" in channels, "app_id": "", "app_secret": ""},
                "mochat": {"enabled": "mochat" in channels, "base_url": "", "api_key": ""},
                "dingtalk": {"enabled": "dingtalk" in channels, "client_id": "", "client_secret": ""},
                "email": {"enabled": "email" in channels, "imap_host": "", "smtp_host": "", "email": "", "password": ""},
                "slack": {"enabled": "slack" in channels, "app_token": "", "bot_token": ""},
                "qq": {"enabled": "qq" in channels, "app_id": "", "token": ""},
                "matrix": {"enabled": "matrix" in channels, "homeserver": "", "user_id": "", "password": ""},
            },
            "providers": {
                "anthropic": {"apiKey": ""},
                "openai": {"apiKey": ""},
                "openrouter": {"apiKey": ""},
                "custom": {"apiKey": "", "apiBase": None, "extraHeaders": None},
            },
            "gateway": {
                "host": "0.0.0.0",
                "port": 18790,
                "heartbeat": {"enabled": True, "intervalS": 1800},
            },
            "tools": {
                "web": {"search": {"apiKey": "", "maxResults": 5}},
                "exec": {"timeout": 60, "pathAppend": ""},
                "restrictToWorkspace": False,
                "mcpServers": {},
            },
        }

        return config

    def update_instance(
        self,
        instance_id: str,
        name: Optional[str] = None,
        port: Optional[int] = None,
        model: Optional[str] = None,
        provider: Optional[str] = None,
        channels: Optional[list[str]] = None,
    ) -> Optional[BotInstance]:
        """Update an existing instance.

        Args:
            instance_id: The instance ID to update
            name: New display name
            port: New port
            model: New model
            provider: New provider
            channels: New channel list

        Returns:
            The updated BotInstance or None if not found
        """
        metadata = self._load_metadata()
        instance = None

        for inst in metadata.instances:
            if inst.id == instance_id:
                instance = inst
                break

        if not instance:
            return None

        # Update fields
        if name is not None:
            instance.name = name
        if port is not None:
            instance.port = port

        # Update config file if needed
        if model or provider or channels is not None:
            config_path = Path(instance.config_path)
            if config_path.exists():
                with open(config_path) as f:
                    config = json.load(f)

                if model and config.get("agents", {}).get("defaults"):
                    config["agents"]["defaults"]["model"] = model
                if provider and config.get("agents", {}).get("defaults"):
                    config["agents"]["defaults"]["provider"] = provider

                # Update channels
                if channels is not None:
                    all_channels = [
                        "whatsapp", "telegram", "discord", "feishu",
                        "mochat", "dingtalk", "email", "slack", "qq", "matrix"
                    ]
                    for ch in all_channels:
                        if ch in config.get("channels", {}):
                            config["channels"][ch]["enabled"] = ch in channels

                with open(config_path, "w") as f:
                    json.dump(config, f, indent=2)

        # Update channels in metadata
        if channels is not None:
            instance.channels = channels

        self._save_metadata(metadata)
        return instance

    def delete_instance(self, instance_id: str) -> bool:
        """Delete an instance.

        Args:
            instance_id: The instance ID to delete

        Returns:
            True if deleted, False if not found
        """
        metadata = self._load_metadata()
        instance = None

        for inst in metadata.instances:
            if inst.id == instance_id:
                instance = inst
                break

        if not instance:
            return False

        # Stop if running
        if instance.status == "running" and instance.pid:
            try:
                self.stop_instance(instance_id)
            except Exception:
                pass

        # Remove config directory
        instance_dir = Path(instance.config_path).parent
        if instance_dir.exists():
            import shutil
            shutil.rmtree(instance_dir)

        # Remove from metadata
        metadata.instances = [i for i in metadata.instances if i.id != instance_id]
        self._save_metadata(metadata)

        return True

    def start_instance(self, instance_id: str) -> BotInstance:
        """Start a bot instance.

        Args:
            instance_id: The instance ID to start

        Returns:
            The started BotInstance

        Raises:
            ValueError: If instance not found or already running
        """
        instance = self.get_instance(instance_id)
        if not instance:
            raise ValueError(f"Instance {instance_id} not found")

        if instance.status == "running":
            raise ValueError(f"Instance {instance_id} is already running")

        # Check if port is in use
        if self._is_port_in_use(instance.port):
            raise ValueError(f"Port {instance.port} is already in use")

        # Start the process
        config_path = instance.config_path
        process = subprocess.Popen(
            ["python", "-m", "nanobot", "gateway", "--config", config_path],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )

        # Update metadata
        metadata = self._load_metadata()
        for inst in metadata.instances:
            if inst.id == instance_id:
                inst.status = "running"
                inst.pid = process.pid
                break

        self._save_metadata(metadata)
        return inst

    def stop_instance(self, instance_id: str) -> BotInstance:
        """Stop a bot instance.

        Args:
            instance_id: The instance ID to stop

        Returns:
            The stopped BotInstance

        Raises:
            ValueError: If instance not found or not running
        """
        instance = self.get_instance(instance_id)
        if not instance:
            raise ValueError(f"Instance {instance_id} not found")

        if instance.status != "running" or not instance.pid:
            raise ValueError(f"Instance {instance_id} is not running")

        # Kill the process
        try:
            process = psutil.Process(instance.pid)
            process.terminate()
            # Wait for process to terminate
            try:
                process.wait(timeout=5)
            except psutil.TimeoutExpired:
                # Force kill if it doesn't terminate
                process.kill()
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass

        # Update metadata
        metadata = self._load_metadata()
        for inst in metadata.instances:
            if inst.id == instance_id:
                inst.status = "stopped"
                inst.pid = None
                break

        self._save_metadata(metadata)
        return inst

    def get_instance_status(self, instance_id: str) -> dict[str, Any]:
        """Get detailed status of an instance.

        Args:
            instance_id: The instance ID

        Returns:
            Status dict with process info
        """
        instance = self.get_instance(instance_id)
        if not instance:
            return {"error": f"Instance {instance_id} not found"}

        status = {
            "id": instance.id,
            "name": instance.name,
            "status": instance.status,
            "port": instance.port,
            "pid": instance.pid,
            "channels": instance.channels,
            "config_path": instance.config_path,
        }

        if instance.status == "running" and instance.pid:
            try:
                process = psutil.Process(instance.pid)
                status["cpu_percent"] = process.cpu_percent()
                status["memory_mb"] = process.memory_info().rss / 1024 / 1024
                status["create_time"] = datetime.fromtimestamp(
                    process.create_time()
                ).isoformat()
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                pass

        return status

    def _is_port_in_use(self, port: int) -> bool:
        """Check if a port is already in use."""
        for conn in psutil.net_connections():
            if conn.laddr.port == port:
                return True
        return False


# Global instance manager
_instance_manager: Optional[InstanceManager] = None


def get_instance_manager() -> InstanceManager:
    """Get the global instance manager."""
    global _instance_manager
    if _instance_manager is None:
        _instance_manager = InstanceManager()
    return _instance_manager