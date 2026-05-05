import { useMemo } from 'react'
import { useWebSocket } from './hooks/useWebSocket'
import PositionMap from './components/PositionMap'
import StatusPanel from './components/StatusPanel'

// Override in production by setting VITE_WS_URL in your .env file.
const WS_URL = import.meta.env.VITE_WS_URL ?? 'ws://raspberrypi.local:8000/ws/frontend'

const STALE_THRESHOLD_MS = 200

export default function App() {
  const { position, status, connected, lastUpdate } = useWebSocket(WS_URL)

  const isStale = useMemo(
    () => lastUpdate > 0 && Date.now() - lastUpdate > STALE_THRESHOLD_MS,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [position, lastUpdate],
  )

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: 24,
      gap: 16,
    }}>
      <h1 style={{
        fontSize: 20,
        fontWeight: 600,
        color: '#e2e8f0',
        letterSpacing: '0.05em',
      }}>
        IR Tracker — Lighthouse V2
      </h1>

      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <PositionMap position={position} stale={isStale} />
        <StatusPanel
          position={position}
          status={status}
          wsConnected={connected}
          lastUpdate={lastUpdate}
        />
      </div>
    </div>
  )
}
