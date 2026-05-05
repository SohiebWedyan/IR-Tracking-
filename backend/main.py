import logging

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from models import AngleData, StatusMessage
from positioning import AngleBuffer, PositionCalculator
from ws_manager import ConnectionManager

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="IR Tracking Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)

# Module-level singletons shared across WebSocket handlers.
manager    = ConnectionManager()
angle_buf  = AngleBuffer()
calculator = PositionCalculator()


def _status_json() -> str:
    return StatusMessage(
        esp32_connected=manager.esp32_count > 0,
        frontend_clients=manager.frontend_count,
    ).model_dump_json()


@app.get("/api/status")
async def api_status():
    return {
        "esp32_connected": manager.esp32_count > 0,
        "frontend_clients": manager.frontend_count,
    }


@app.websocket("/ws/esp32")
async def esp32_endpoint(ws: WebSocket):
    await manager.connect_esp32(ws)
    try:
        while True:
            raw_text = await ws.receive_text()
            try:
                angle_data = AngleData.model_validate_json(raw_text)
            except Exception as exc:
                logger.warning("Bad angle message: %s", exc)
                continue

            angle_buf.update(angle_data)

            position = calculator.compute(angle_buf, angle_data)
            if position is not None:
                await manager.broadcast_to_frontends(position.model_dump_json())

    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(ws)
        # Notify frontends that the ESP32 dropped.
        await manager.broadcast_to_frontends(_status_json())


@app.websocket("/ws/frontend")
async def frontend_endpoint(ws: WebSocket):
    await manager.connect_frontend(ws)
    # Immediately send current connection state to the new client.
    await manager.send_status(ws, _status_json())
    try:
        while True:
            # Keep the connection alive; ignore any incoming messages for now.
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(ws)


# Run with:
#   uvicorn main:app --host 0.0.0.0 --port 8000
# (single worker — asyncio WebSockets do not benefit from multiple processes)
