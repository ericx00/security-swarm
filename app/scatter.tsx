import type { StrategyRow } from '@/lib/results'
import { pct } from '@/lib/results'

const W = 660
const H = 420
const PLOT = 380
const PAD = { left: 56, top: 16, bottom: 52 }
/** Labels sit in a column right of the plot, each joined to its point by a thin line, so points that
 * land close together (several tools find every real flaw) never hide each other's names. */
const LABEL_X = PAD.left + PLOT + 28
const GAP = 17
const x = (fpr: number) => PAD.left + fpr * PLOT
const y = (tpr: number) => H - PAD.bottom - tpr * (H - PAD.top - PAD.bottom)

/**
 * Each strategy as a point: false alarm rate across, real flaws found up. The dashed diagonal is
 * what guessing gets; the further a point sits above it, the better. Drawn as SVG, since the
 * page's CSP allows no inline styles.
 */
export function Scatter({ rows, title }: { rows: StrategyRow[]; title: string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const order = [...rows].sort((a, b) => b.overall.tpr - a.overall.tpr || a.overall.fpr - b.overall.fpr)
  const labelY = new Map<string, number>()
  const ys = order.map((r) => y(r.overall.tpr))
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! + GAP)
  const overflow = Math.max(0, ys[ys.length - 1]! - (H - PAD.bottom))
  order.forEach((r, i) => labelY.set(r.id, Math.max(PAD.top + 4, ys[i]! - overflow)))
  return (
    <figure className="scatter">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="scatter-title scatter-desc">
        <title id="scatter-title">{title}</title>
        <desc id="scatter-desc">
          {rows.map((r) => `${r.label}: finds ${pct(r.overall.tpr)} of real flaws, flags ${pct(r.overall.fpr)} of safe code.`).join(' ')}
        </desc>
        {ticks.map((t) => (
          <g key={t} className="sc-axis">
            <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(1)} />
            <line x1={x(0)} x2={x(1)} y1={y(t)} y2={y(t)} />
            <text x={x(t)} y={H - PAD.bottom + 18} textAnchor="middle">
              {t * 100}%
            </text>
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {t * 100}%
            </text>
          </g>
        ))}
        <line className="sc-guess" x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} />
        <text className="sc-guess-label" x={x(0.62)} y={y(0.56)} textAnchor="start">
          guessing
        </text>
        <text className="sc-title" x={(x(0) + x(1)) / 2} y={H - 8} textAnchor="middle">
          Safe code flagged (false alarms)
        </text>
        <text className="sc-title" transform={`translate(14 ${(y(0) + y(1)) / 2}) rotate(-90)`} textAnchor="middle">
          Real flaws found
        </text>
        {rows.map((r) => {
          const cx = x(r.overall.fpr)
          const cy = y(r.overall.tpr)
          const ly = labelY.get(r.id)!
          return (
            <g key={r.id} className={`pt pt-${r.kind}`}>
              {r.kind === 'tool' ? (
                <circle cx={cx} cy={cy} r={6} />
              ) : r.kind === 'vote' ? (
                <rect x={cx - 6} y={cy - 6} width={12} height={12} />
              ) : (
                <path d={`M${cx} ${cy - 8} L${cx + 8} ${cy} L${cx} ${cy + 8} L${cx - 8} ${cy} Z`} />
              )}
              <polyline className="sc-leader" points={`${cx + 8},${cy} ${LABEL_X - 16},${ly} ${LABEL_X - 6},${ly}`} />
              <text x={LABEL_X} y={ly + 4} textAnchor="start">
                {r.label}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="legend">
        <span className="key key-tool">One tool</span>
        <span className="key key-vote">Tools voting</span>
        <span className="key key-router">Per-category pick</span>
      </figcaption>
    </figure>
  )
}
