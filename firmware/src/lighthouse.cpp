#include "lighthouse.h"
#include "config.h"
#include <Arduino.h>
#include <math.h>

// ─── ISR shared state ─────────────────────────────────────────────────────────
// Written by ISR, read by lighthouse_process(). Access under noInterrupts().

static volatile uint32_t isr_pulse_start    = 0;
static volatile uint32_t isr_pulse_duration = 0;
static volatile bool     isr_pulse_ready    = false;

// IRAM_ATTR places the ISR in internal RAM so it runs even during flash reads.
void IRAM_ATTR ir_isr() {
    uint32_t now = micros();
    if (digitalRead(IR_PIN) == HIGH) {
        isr_pulse_start = now;
    } else {
        uint32_t dur = now - isr_pulse_start;
        if (dur > 0) {
            isr_pulse_duration = dur;
            isr_pulse_ready    = true;
        }
    }
}

// ─── Ring buffer (ISR → main loop) ───────────────────────────────────────────

static AngleReading ring_buf[RING_BUF_SIZE];
static volatile uint8_t ring_head = 0;  // written by lighthouse_process
static volatile uint8_t ring_tail = 0;  // read by lighthouse_get_reading

static void ring_push(const AngleReading &r) {
    uint8_t next = (ring_head + 1) & (RING_BUF_SIZE - 1);
    if (next != ring_tail) {           // drop silently if full
        ring_buf[ring_head] = r;
        ring_head = next;
    }
}

static bool ring_pop(AngleReading &out) {
    if (ring_tail == ring_head) return false;
    out = ring_buf[ring_tail];
    ring_tail = (ring_tail + 1) & (RING_BUF_SIZE - 1);
    return true;
}

// ─── Angle state machine ──────────────────────────────────────────────────────

// Lighthouse V2 with 2 stations produces 4 alternating sweep events per cycle:
//   channel 0 = horizontal sweep from S1
//   channel 1 = vertical sweep from S1
//   channel 2 = horizontal sweep from S2
//   channel 3 = vertical sweep from S2
// The channel is identified by counting sync pulses modulo 4.
// This assumes both stations are active and in sync (default factory behaviour).

static uint8_t  sync_channel  = 0;     // 0–3, incremented on each sync pulse
static uint32_t last_sync_us  = 0;     // micros() of the last sync pulse rising edge
static bool     in_sweep      = false; // true between a sync and its sweep hit

void lighthouse_init() {
    pinMode(IR_PIN, INPUT);
    attachInterrupt(digitalPinToInterrupt(IR_PIN), ir_isr, CHANGE);
}

void lighthouse_process() {
    // Snapshot the ISR fields atomically.
    noInterrupts();
    bool   ready = isr_pulse_ready;
    uint32_t dur = isr_pulse_duration;
    uint32_t t0  = isr_pulse_start;
    if (ready) isr_pulse_ready = false;
    interrupts();

    if (!ready) return;

    uint32_t now = micros();

    if (dur >= SYNC_MIN_US && dur <= SYNC_MAX_US) {
        // ── Sync pulse ────────────────────────────────────────────────────────
        sync_channel = (sync_channel + 1) & 0x03;
        last_sync_us = t0;
        in_sweep     = true;

    } else if (dur >= SWEEP_MIN_US && dur <= SWEEP_MAX_US && in_sweep) {
        // ── Sweep hit ─────────────────────────────────────────────────────────
        uint32_t dt = (t0 + dur / 2) - last_sync_us;  // time to laser midpoint

        if (dt < ANGLE_VALID_WINDOW_US) {
            // angle = (dt / T) * 2π - π  maps [0, T] → [-π, +π]
            float angle = ((float)dt / (float)SWEEP_PERIOD_US) * (2.0f * M_PI) - M_PI;

            AngleReading r;
            r.channel      = sync_channel;
            r.angle_rad    = angle;
            r.timestamp_us = t0 + dur / 2;
            ring_push(r);
        }
        in_sweep = false;

    } else if (dur > SYNC_MAX_US) {
        // Very long pulse — noise or sync timeout. Reset sweep expectation.
        in_sweep = false;
    }

    // Safety: if no sync seen for too long, assume we lost lock.
    if (in_sweep && (now - last_sync_us) > SWEEP_PERIOD_US) {
        in_sweep = false;
    }
}

// ─── LighthouseReading accumulator ───────────────────────────────────────────

static LighthouseReading accum = {};
static bool fresh[4] = {false, false, false, false};

bool lighthouse_get_reading(LighthouseReading &out) {
    // Drain ring buffer into accumulator.
    AngleReading r;
    while (ring_pop(r)) {
        if (r.channel < 4) {
            switch (r.channel) {
                case 0: accum.h_s1 = r.angle_rad; accum.valid[0] = true; break;
                case 1: accum.v_s1 = r.angle_rad; accum.valid[1] = true; break;
                case 2: accum.h_s2 = r.angle_rad; accum.valid[2] = true; break;
                case 3: accum.v_s2 = r.angle_rad; accum.valid[3] = true; break;
            }
            fresh[r.channel] = true;
        }
    }

    // Require at least both horizontal angles to report a reading.
    if (!fresh[0] || !fresh[2]) return false;

    out = accum;
    fresh[0] = fresh[1] = fresh[2] = fresh[3] = false;
    return true;
}
