#pragma once
#include <stdint.h>
#include <stdbool.h>

// One angle measurement from a single station/axis sweep.
struct AngleReading {
    uint8_t  channel;      // 0=H_S1, 1=V_S1, 2=H_S2, 3=V_S2 (mod-4 order)
    float    angle_rad;    // computed angle (-π … +π)
    uint32_t timestamp_us; // micros() at sweep midpoint
};

// Snapshot of the most recent angle from all four channels.
struct LighthouseReading {
    float    h_s1;         // horizontal angle from station 1 (radians)
    float    v_s1;         // vertical angle from station 1 (radians)
    float    h_s2;         // horizontal angle from station 2 (radians)
    float    v_s2;         // vertical angle from station 2 (radians)
    bool     valid[4];     // true if the corresponding angle has been set at least once
};

// Attach the interrupt and initialize state.
void lighthouse_init();

// Called every loop() iteration. Drains the ISR ring buffer and updates internal
// angle state. Must be called frequently (< 1 ms latency is ideal).
void lighthouse_process();

// Returns true and fills `out` when both horizontal channels have fresh data.
// Resets the freshness flags so the same snapshot is not returned twice.
bool lighthouse_get_reading(LighthouseReading &out);
