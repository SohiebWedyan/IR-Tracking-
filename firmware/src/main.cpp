#include <Arduino.h>
#include <WiFi.h>
#include "config.h"
#include "lighthouse.h"
#include "ws_client.h"

static void wifi_connect() {
    Serial.printf("[WiFi] Connecting to %s", WIFI_SSID);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    while (WiFi.status() != WL_CONNECTED) {
        delay(250);
        Serial.print('.');
    }
    Serial.printf("\n[WiFi] Connected, IP: %s\n", WiFi.localIP().toString().c_str());
}

void setup() {
    Serial.begin(115200);
    delay(100);
    Serial.println("\n[IR Tracker] Starting up");

    wifi_connect();
    ws_init();
    lighthouse_init();

    Serial.println("[IR Tracker] Ready");
}

void loop() {
    // Reconnect WiFi if dropped.
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[WiFi] Lost connection, reconnecting...");
        wifi_connect();
    }

    ws_loop();
    lighthouse_process();

    LighthouseReading reading;
    if (lighthouse_get_reading(reading)) {
        static uint32_t last_send_ms = 0;
        uint32_t now_ms = millis();
        if (now_ms - last_send_ms >= SEND_INTERVAL_MS) {
            ws_send_angles(reading);
            last_send_ms = now_ms;
        }
    }
}
