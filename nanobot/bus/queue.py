"""Async message queue for decoupled channel-agent communication."""

import asyncio
from typing import Optional

from nanobot.bus.events import InboundMessage, OutboundMessage


class MessageBus:
    """
    Async message bus that decouples chat channels from the agent core.

    Channels push messages to the inbound queue, and the agent processes
    them and pushes responses to the outbound queue.

    Supports multiple bot instances with separate inbound queues for each bot.
    """

    def __init__(self):
        self.inbound: asyncio.Queue[InboundMessage] = asyncio.Queue()
        self.outbound: asyncio.Queue[OutboundMessage] = asyncio.Queue()
        self._bot_queues: dict[str, asyncio.Queue[InboundMessage]] = {}
        self._routing_enabled = False

    def create_bot_queue(self, bot_name: str) -> asyncio.Queue[InboundMessage]:
        """Create a dedicated inbound queue for a specific bot."""
        queue = asyncio.Queue()
        self._bot_queues[bot_name] = queue
        return queue

    def get_bot_queue(self, bot_name: str) -> Optional[asyncio.Queue[InboundMessage]]:
        """Get the queue for a specific bot, or None if not exists."""
        return self._bot_queues.get(bot_name)

    def enable_routing(self, channel_to_bot: dict[str, str], default_bot: str = "default"):
        """Enable message routing to bot-specific queues.

        Args:
            channel_to_bot: Mapping of channel name to bot name
            default_bot: Default bot name for channels not in the mapping
        """
        self._channel_to_bot = channel_to_bot
        self._default_bot = default_bot
        self._routing_enabled = True

    async def publish_inbound(self, msg: InboundMessage) -> None:
        """Publish a message from a channel to the agent."""
        await self.inbound.put(msg)

    async def publish_inbound_to_bot(self, msg: InboundMessage, bot_name: str) -> None:
        """Publish a message directly to a specific bot's queue."""
        queue = self._bot_queues.get(bot_name)
        if queue:
            await queue.put(msg)

    async def route_message(self, msg: InboundMessage) -> bool:
        """Route a message to the appropriate bot queue based on channel config.

        Returns True if message was routed, False if routing is not enabled
        or no matching queue exists.
        """
        if not self._routing_enabled:
            return False

        bot_name = self._channel_to_bot.get(msg.channel, self._default_bot)
        queue = self._bot_queues.get(bot_name)
        if queue:
            await queue.put(msg)
            return True
        return False

    async def consume_inbound(self) -> InboundMessage:
        """Consume the next inbound message (blocks until available)."""
        return await self.inbound.get()

    async def consume_inbound_from_bot(self, bot_name: str) -> InboundMessage:
        """Consume the next inbound message from a specific bot's queue."""
        queue = self._bot_queues.get(bot_name)
        if not queue:
            raise ValueError(f"No queue for bot: {bot_name}")
        return await queue.get()

    async def publish_outbound(self, msg: OutboundMessage) -> None:
        """Publish a response from the agent to channels."""
        await self.outbound.put(msg)

    async def consume_outbound(self) -> OutboundMessage:
        """Consume the next outbound message (blocks until available)."""
        return await self.outbound.get()

    @property
    def inbound_size(self) -> int:
        """Number of pending inbound messages."""
        return self.inbound.qsize()

    @property
    def outbound_size(self) -> int:
        """Number of pending outbound messages."""
        return self.outbound.qsize()
