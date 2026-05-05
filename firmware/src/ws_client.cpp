#include "ws_client.h"
#include "config.h"
#include <Arduino.h>
#include <WebSocketsClient.h>
#include <stdio.h>

static WebSocketsClient ws;
static bool _connected = false;

static void ws_event_handler(WStype_t type, uint8_t *payload, size_t length) {
    switch (type) {
        case WStype_CONNECTED:
            _connected = true;
            Serial.printf("[WS] Connected to %s:%d%s\n", WS_HOST, WS_PORT, WS_PATH);
            break;
        case WStype_DISCONNECTED:
            _connected = false;
            Serial.println("[WS] Disconnected");
            break;
        case WStype_TEXT:
            // Ignore incoming messages for now (reserved for future commands).
            break;
        default:
            break;
    }
}

void ws_init() {
    ws.begin(WS_HOST, WS_PORT, WS_PATH);
    ws.onEvent(ws_event_handler);
    ws.setReconnectInterval(3000);   // retry every 3 s if disconnected
    ws.enableHeartbeat(15000, 3000, 2); // ping every 15 s, timeout 3 s, 2 retries
}

void ws_loop() {
    ws.loop();
}

bool ws_connected() {
    return _connected;
}

void ws_send_angles(const LighthouseReading &r) {
    if (!_connected) return;

    // Use snprintf to avoid heap allocations — safe to call near ISR code.
    char buf[256];
    int  n = snprintf(buf, sizeof(buf),
        "{\"type\":\"angles\","
        "\"h1\":%.5f,\"v1\":%.5f,"
        "\"h2\":%.5f,\"v2\":%.5f,"
        "\"valid\":[%d,%d,%d,%d]}",
        r.h_s1, r.v_s1,
        r.h_s2, r.v_s2,
        (int)r.valid[0], (int)r.valid[1],
        (int)r.valid[2], (int)r.valid[3]);

    if (n > 0 && n < (int)sizeof(buf)) {
        ws.sendTXT(buf, n);
    }
}
