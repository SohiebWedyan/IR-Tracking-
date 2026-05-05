export interface AngleData {
  type: 'angles'
  h1: number   // horizontal angle from S1 (radians)
  v1: number   // vertical angle from S1 (radians)
  h2: number   // horizontal angle from S2 (radians)
  v2: number   // vertical angle from S2 (radians)
  valid: [number, number, number, number]
}

export interface PositionData {
  type: 'position'
  x: number          // metres
  y: number          // metres
  z: number          // metres
  confidence: number // 0–1
  raw_angles?: AngleData
}

export interface StatusMessage {
  type: 'status'
  esp32_connected: boolean
  frontend_clients: number
}

export type WsMessage = PositionData | AngleData | StatusMessage

// Physical constants matching the hardware setup.
export const BASELINE_M = 0.40         // distance between stations (m)
export const DISPLAY_AREA_M = 1.0      // side of the square display area (m)

export const S1_POS = { x: 0.00, y: 0.0 } as const
export const S2_POS = { x: 0.40, y: 0.0 } as const
