#pragma once

// ─── WiFi ────────────────────────────────────────────────────────────────────
#define WIFI_SSID   "manara"
#define WIFI_PASS   "your_password_here"

// ─── Backend (Raspberry Pi 4) ─────────────────────────────────────────────────
#define WS_HOST     "192.168.1.100"   // Set to RPi4 static IP on manara network
#define WS_PORT     8000
#define WS_PATH     "/ws/esp32"

// ─── Hardware ─────────────────────────────────────────────────────────────────
#define IR_PIN      19                // BPW34 photodiode output (active HIGH on pulse)

// ─── Station geometry (meters, for reference only — math is done in backend) ──
#define S1_X  0.00f
#define S1_Y  0.00f
#define S1_Z  0.22f
#define S2_X  0.40f
#define S2_Y  0.00f
#define S2_Z  0.22f

// ─── Lighthouse V2 timing ─────────────────────────────────────────────────────
// Each rotor sweeps at 50 Hz (one full revolution per 20ms).
// Two rotors (H and V) per station alternate, so the event rate is 4 per ~20ms
// for a 2-station setup: H_S1, V_S1, H_S2, V_S2.
// SWEEP_PERIOD_US is the time for one rotor full revolution.
// NOTE: Tune these values empirically by printing raw pulse durations to Serial.
#define SWEEP_PERIOD_US        20000UL   // one full rotor revolution (50 Hz)

// Sync pulse thresholds (µs).
// Lighthouse V2 encodes station/axis info in the sync pulse width via OOTX.
// Observed approximate values (tune after measuring with Serial):
//   S1-Horizontal ≈ 3000 µs (short-data-0 pattern)
//   S1-Vertical   ≈ 4500 µs
//   S2-Horizontal ≈ 6000 µs
//   S2-Vertical   ≈ 7500 µs
// For a simplified 2-station setup we classify by temporal order (mod-4 count)
// rather than by exact width. The thresholds below just distinguish sync from sweep.
#define SYNC_MIN_US             50UL    // anything wider than this is a sync pulse
#define SYNC_MAX_US          10000UL   // upper bound for plausible sync width

// Sweep pulse thresholds (µs). The laser crossing the BPW34 is very brief.
#define SWEEP_MIN_US             1UL
#define SWEEP_MAX_US            20UL

// Accept a sweep hit only if it arrives within this window after the last sync.
// Half the sweep period is the theoretical maximum useful angle measurement window.
#define ANGLE_VALID_WINDOW_US   9500UL

// ─── Send rate ────────────────────────────────────────────────────────────────
// Cap WebSocket sends to avoid flooding (20 Hz max).
#define SEND_INTERVAL_MS        50UL

// ─── Ring buffer ──────────────────────────────────────────────────────────────
#define RING_BUF_SIZE           16     // must be a power of 2
