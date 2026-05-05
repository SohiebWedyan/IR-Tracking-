import React from 'react'
import type { PositionData } from '../types'
import { S1_POS, S2_POS, DISPLAY_AREA_M } from '../types'

interface Props {
  position: PositionData | null
  stale: boolean   // true if last update was > 200 ms ago
}

// SVG canvas = 480×480 px representing DISPLAY_AREA_M × DISPLAY_AREA_M metres.
const SVG_SIZE = 480
const M_TO_PX  = SVG_SIZE / DISPLAY_AREA_M   // pixels per metre

const toSvgX = (mx: number) => mx * M_TO_PX
// Y axis: stations are at the top of the SVG (y=0 in metres), depth goes down.
const toSvgY = (my: number) => my * M_TO_PX

const stationStyle: React.CSSProperties = { fontSize: 11, fill: '#94a3b8' }

function AngleRay({
  sx, sy, angle, color,
}: { sx: number; sy: number; angle: number; color: string }) {
  const len = SVG_SIZE * 1.5
  const ex  = sx + Math.sin(angle) * len
  const ey  = sy + Math.cos(angle) * len
  return (
    <line
      x1={sx} y1={sy} x2={ex} y2={ey}
      stroke={color} strokeWidth={0.8} strokeOpacity={0.35} strokeDasharray="4 4"
    />
  )
}

const PositionMap = React.memo(function PositionMap({ position, stale }: Props) {
  const s1x = toSvgX(S1_POS.x)
  const s1y = toSvgY(S1_POS.y)
  const s2x = toSvgX(S2_POS.x)
  const s2y = toSvgY(S2_POS.y)

  const hasPos = position !== null
  const px = hasPos ? toSvgX(position.x) : null
  const py = hasPos ? toSvgY(position.y) : null

  // Confidence-based colour: green → yellow → red.
  const conf  = position?.confidence ?? 0
  const r     = Math.round(255 * (1 - conf))
  const g     = Math.round(255 * conf)
  const dotColor = stale ? '#475569' : `rgb(${r},${g},50)`

  return (
    <div style={{ background: '#1e293b', borderRadius: 12, padding: 16, display: 'inline-block' }}>
      <svg
        width={SVG_SIZE}
        height={SVG_SIZE}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        style={{ display: 'block' }}
      >
        {/* Tracking area background */}
        <rect x={0} y={0} width={SVG_SIZE} height={SVG_SIZE} fill="#0f172a" rx={8} />

        {/* Grid lines every 10 cm */}
        {Array.from({ length: 10 }, (_, i) => (i + 1) * 0.1).map(v => (
          <React.Fragment key={v}>
            <line x1={toSvgX(v)} y1={0} x2={toSvgX(v)} y2={SVG_SIZE}
              stroke="#1e293b" strokeWidth={1} />
            <line x1={0} y1={toSvgY(v)} x2={SVG_SIZE} y2={toSvgY(v)}
              stroke="#1e293b" strokeWidth={1} />
          </React.Fragment>
        ))}

        {/* Angle rays (debug aid) */}
        {hasPos && position.raw_angles && (
          <>
            <AngleRay sx={s1x} sy={s1y} angle={position.raw_angles.h1} color="#38bdf8" />
            <AngleRay sx={s2x} sy={s2y} angle={position.raw_angles.h2} color="#f472b6" />
          </>
        )}

        {/* Station S1 */}
        <circle cx={s1x} cy={s1y} r={10} fill="#1d4ed8" stroke="#60a5fa" strokeWidth={2} />
        <text x={s1x + 14} y={s1y + 4} style={stationStyle}>S1</text>

        {/* Station S2 */}
        <circle cx={s2x} cy={s2y} r={10} fill="#7e22ce" stroke="#c084fc" strokeWidth={2} />
        <text x={s2x + 14} y={s2y + 4} style={stationStyle}>S2</text>

        {/* Baseline label */}
        <text
          x={(s1x + s2x) / 2} y={s1y - 14}
          textAnchor="middle"
          style={{ fontSize: 10, fill: '#64748b' }}
        >
          40 cm
        </text>

        {/* Receiver position */}
        {hasPos && px !== null && py !== null && (
          <>
            <circle cx={px} cy={py} r={10} fill={dotColor} opacity={stale ? 0.4 : 0.9} />
            <circle cx={px} cy={py} r={14} fill="none" stroke={dotColor}
              strokeWidth={1.5} opacity={stale ? 0.2 : 0.4} />
            <text
              x={px + 16} y={py + 4}
              style={{ fontSize: 10, fill: stale ? '#475569' : '#e2e8f0' }}
            >
              ({position.x.toFixed(3)}, {position.y.toFixed(3)})
            </text>
          </>
        )}

        {!hasPos && (
          <text x={SVG_SIZE / 2} y={SVG_SIZE / 2}
            textAnchor="middle" style={{ fontSize: 14, fill: '#475569' }}>
            Waiting for signal…
          </text>
        )}
      </svg>

      {/* Z height bar */}
      {hasPos && (
        <div style={{ marginTop: 8, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
          Height Z = <strong style={{ color: '#e2e8f0' }}>{position.z.toFixed(3)} m</strong>
          &nbsp;·&nbsp;
          Confidence{' '}
          <strong style={{ color: dotColor }}>{Math.round(conf * 100)}%</strong>
          {stale && <span style={{ color: '#ef4444', marginLeft: 8 }}>(stale)</span>}
        </div>
      )}
    </div>
  )
})

export default PositionMap
