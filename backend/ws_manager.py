import asyncio
import logging
from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """
    Manages two separate pools of WebSocket connections:
    - ESP32 senders  → /ws/esp32   (produce angle data)
    - Frontend viewers → /ws/frontend (consume position data)
    """

    def __init__(self) -> None:
        self._esp32: set[WebSocket]    = set()
        self._frontend: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    # ── Connection management ──────────────────────────────────────────────────

    async def connect_esp32(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._esp32.add(ws)
        logger.info("ESP32 connected (%d total)", len(self._esp32))

    async def connect_frontend(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self._frontend.add(ws)
        logger.info("Frontend connected (%d total)", len(self._frontend))

    async def disconnect(self, ws: WebSocket) -> None:
        async with self._lock:
            self._esp32.discard(ws)
            self._frontend.discard(ws)
        logger.info(
            "Client disconnected (esp32=%d frontend=%d)",
            len(self._esp32), len(self._frontend),
        )

    # ── Queries ────────────────────────────────────────────────────────────────

    @property
    def esp32_count(self) -> int:
        return len(self._esp32)

    @property
    def frontend_count(self) -> int:
        return len(self._frontend)

    # ── Broadcast ─────────────────────────────────────────────────────────────

    async def broadcast_to_frontends(self, message: str) -> None:
        """Send a JSON string to every connected frontend client."""
        if not self._frontend:
            return
        dead: set[WebSocket] = set()
        async with self._lock:
            clients = list(self._frontend)
        for client in clients:
            try:
                await client.send_text(message)
            except Exception:
                dead.add(client)
        if dead:
            async with self._lock:
                self._frontend -= dead

    async def send_status(self, ws: WebSocket, message: str) -> None:
        """Send a message to a single client (used for initial status on connect)."""
        try:
            await ws.send_text(message)
        except Exception:
            pass
