import { useEffect, useRef, useState } from 'react'
import type { PositionData, StatusMessage, WsMessage } from '../types'

export interface TrackingState {
  position: PositionData | null
  status: StatusMessage | null
  connected: boolean
  lastUpdate: number   // Date.now() of the last position message
}

const RECONNECT_DELAY_MS = 3000

export function useWebSocket(url: string): TrackingState {
  const [state, setState] = useState<TrackingState>({
    position: null,
    status: null,
    connected: false,
    lastUpdate: 0,
  })
  const wsRef = useRef<WebSocket | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let cancelled = false

    const connect = () => {
      if (cancelled) return

      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) { ws.close(); return }
        setState(prev => ({ ...prev, connected: true }))
      }

      ws.onclose = () => {
        if (cancelled) return
        setState(prev => ({ ...prev, connected: false }))
        timerRef.current = setTimeout(connect, RECONNECT_DELAY_MS)
      }

      ws.onerror = () => ws.close()

      ws.onmessage = (event: MessageEvent<string>) => {
        if (cancelled) return
        try {
          const msg = JSON.parse(event.data) as WsMessage
          if (msg.type === 'position') {
            setState(prev => ({
              ...prev,
              position: msg as PositionData,
              lastUpdate: Date.now(),
            }))
          } else if (msg.type === 'status') {
            setState(prev => ({ ...prev, status: msg as StatusMessage }))
          }
        } catch {
          // Ignore malformed messages.
        }
      }
    }

    connect()

    return () => {
      cancelled = true
      if (timerRef.current) clearTimeout(timerRef.current)
      wsRef.current?.close()
    }
  }, [url])

  return state
}
