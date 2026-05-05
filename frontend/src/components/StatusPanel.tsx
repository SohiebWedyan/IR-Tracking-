import { useEffect, useRef, useState } from 'react'
import type { PositionData, StatusMessage } from '../types'

interface Props {
  position: PositionData | null
  status: StatusMessage | null
  wsConnected: boolean
  lastUpdate: number
}

const cell: React.CSSProperties = {
  padding: '4px 10px',
  borderBottom: '1px solid #1e293b',
  fontVariantNumeric: 'tabular-nums',
}

function toDeg(rad: number) {
  return (rad * 180 / Math.PI).toFixed(2) + '°'
}

export default function StatusPanel({ position, status, wsConnected, lastUpdate }: Props) {
  // Measure update rate client-side.
  const [updateHz, setUpdateHz] = useState(0)
  const countRef = useRef(0)

  useEffect(() => {
    if (lastUpdate === 0) return
    countRef.current += 1
  }, [lastUpdate])

  useEffect(() => {
    const id = setInterval(() => {
      setUpdateHz(countRef.current)
      countRef.current = 0
    }, 1000)
    return () => clearInterval(id)
  }, [])

  const a = position?.raw_angles

  return (
    <div style={{
      background: '#1e293b',
      borderRadius: 12,
      padding: 16,
      minWidth: 260,
      fontSize: 13,
    }}>
      <h2 style={{ color: '#94a3b8', fontSize: 12, textTransform: 'uppercase',
        letterSpacing: '0.08em', marginBottom: 12 }}>
        Status
      </h2>

      <table style={{ width: '100%', borderCollapse: 'collapse', color: '#cbd5e1' }}>
        <tbody>
          <tr>
            <td style={cell}>Frontend WS</td>
            <td style={{ ...cell, color: wsConnected ? '#4ade80' : '#f87171' }}>
              {wsConnected ? '● Connected' : '○ Disconnected'}
            </td>
          </tr>
          <tr>
            <td style={cell}>ESP32</td>
            <td style={{ ...cell, color: status?.esp32_connected ? '#4ade80' : '#f87171' }}>
              {status?.esp32_connected ? '● Connected' : '○ Disconnected'}
            </td>
          </tr>
          <tr>
            <td style={cell}>Update rate</td>
            <td style={cell}>{updateHz} Hz</td>
          </tr>
        </tbody>
      </table>

      <h2 style={{ color: '#94a3b8', fontSize: 12, textTransform: 'uppercase',
        letterSpacing: '0.08em', margin: '16px 0 8px' }}>
        Position
      </h2>

      <table style={{ width: '100%', borderCollapse: 'collapse', color: '#cbd5e1' }}>
        <tbody>
          {(['x', 'y', 'z'] as const).map(axis => (
            <tr key={axis}>
              <td style={cell}>{axis.toUpperCase()}</td>
              <td style={cell}>
                {position ? `${position[axis].toFixed(4)} m` : '—'}
              </td>
            </tr>
          ))}
          <tr>
            <td style={cell}>Confidence</td>
            <td style={cell}>
              {position ? `${Math.round(position.confidence * 100)}%` : '—'}
            </td>
          </tr>
        </tbody>
      </table>

      <h2 style={{ color: '#94a3b8', fontSize: 12, textTransform: 'uppercase',
        letterSpacing: '0.08em', margin: '16px 0 8px' }}>
        Raw Angles
      </h2>

      <table style={{ width: '100%', borderCollapse: 'collapse', color: '#cbd5e1' }}>
        <tbody>
          <tr>
            <td style={cell}>S1 Horizontal</td>
            <td style={cell}>{a && a.valid[0] ? toDeg(a.h1) : '—'}</td>
          </tr>
          <tr>
            <td style={cell}>S1 Vertical</td>
            <td style={cell}>{a && a.valid[1] ? toDeg(a.v1) : '—'}</td>
          </tr>
          <tr>
            <td style={cell}>S2 Horizontal</td>
            <td style={cell}>{a && a.valid[2] ? toDeg(a.h2) : '—'}</td>
          </tr>
          <tr>
            <td style={cell}>S2 Vertical</td>
            <td style={cell}>{a && a.valid[3] ? toDeg(a.v2) : '—'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
