interface VelaConstellationProps {
  progress: number
  connected: boolean
}

const STARS = [
  { x: 48, y: 18, r: 0.9 },
  { x: 18, y: 33, r: 0.8 },
  { x: 8, y: 68, r: 1.1 },
  { x: 33, y: 86, r: 0.85 },
  { x: 50, y: 90, r: 0.85 },
  { x: 72, y: 88, r: 1.2 },
  { x: 95, y: 55, r: 1.3 },
  { x: 63, y: 32, r: 0.9 },
]

const LIGHT_ORDER = [3, 6, 0, 5, 1, 7, 2, 4]

const LINES = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 0],
]

const DUST_STARS = [
  { x: 12, y: 12, r: 0.25, o: 0.5 },
  { x: 28, y: 8, r: 0.2, o: 0.4 },
  { x: 55, y: 6, r: 0.3, o: 0.6 },
  { x: 78, y: 14, r: 0.22, o: 0.45 },
  { x: 90, y: 25, r: 0.25, o: 0.5 },
  { x: 5, y: 40, r: 0.2, o: 0.4 },
  { x: 40, y: 48, r: 0.25, o: 0.35 },
  { x: 88, y: 70, r: 0.28, o: 0.5 },
  { x: 22, y: 60, r: 0.22, o: 0.45 },
  { x: 60, y: 55, r: 0.2, o: 0.4 },
  { x: 15, y: 92, r: 0.25, o: 0.5 },
  { x: 45, y: 70, r: 0.18, o: 0.35 },
  { x: 70, y: 40, r: 0.25, o: 0.5 },
  { x: 35, y: 30, r: 0.2, o: 0.4 },
  { x: 82, y: 92, r: 0.22, o: 0.45 },
]

export default function VelaConstellation({
  progress,
  connected,
}: VelaConstellationProps) {
  const litCount = progress * STARS.length

  const starLit = (starIndex: number) => {
    const orderPos = LIGHT_ORDER.indexOf(starIndex)
    const t = litCount - orderPos
    return Math.max(0, Math.min(1, t))
  }

  return (
    <svg
      viewBox="-15 -15 130 130"
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      style={{ display: 'block' }}
      aria-hidden="true"
    >
      <defs>
        {/* 별빛 번짐 필터 */}
        <filter id="starGlow" x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
      </defs>

      {/* 배경 잔별 */}
      {DUST_STARS.map((s, i) => (
        <circle
          key={`dust-${i}`}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#ffffff"
          opacity={s.o}
        />
      ))}

      {/* 선 — 가입 후에만, 아주 얇게 */}
      {LINES.map(([a, b], i) => (
        <line
          key={i}
          x1={STARS[a].x}
          y1={STARS[a].y}
          x2={STARS[b].x}
          y2={STARS[b].y}
          stroke="#c7d2fe"
          strokeWidth={0.12}
          opacity={connected ? 0.4 : 0}
          style={{ transition: 'opacity 1.5s ease' }}
        />
      ))}

      {/* 별 — 번지는 빛(glow) + 또렷한 중심 */}
      {STARS.map((star, i) => {
        const lit = starLit(i)
        return (
          <g key={i}>
            {/* 번지는 후광 */}
            <circle
              cx={star.x}
              cy={star.y}
              r={star.r * 2.2}
              fill="#dbe4ff"
              opacity={lit * 0.55}
              filter="url(#starGlow)"
              style={{ transition: 'opacity 1.4s ease' }}
            />
            {/* 또렷한 별 중심 */}
            <circle
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill="#ffffff"
              opacity={lit}
              style={{ transition: 'opacity 1.4s ease' }}
            />
          </g>
        )
      })}
    </svg>
  )
}
