#pragma once
#include "lighthouse.h"

// Initialise the WebSocket client and connect to the backend.
// Call once after WiFi is connected.
void ws_init();

// Must be called every loop() iteration to process keep-alive frames and
// handle automatic reconnection.
void ws_loop();

// Serialize a LighthouseReading to JSON and send it as a WebSocket text frame.
// The caller is responsible for rate-limiting calls to this function.
void ws_send_angles(const LighthouseReading &r);

// Returns true if the WebSocket is currently connected.
bool ws_connected();
