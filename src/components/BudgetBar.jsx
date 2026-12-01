import { inr } from '../utils/calc'

export default function BudgetBar({ category, spent, limit, pct, onDelete }) {
  const color = pct > 100 ? '#d93025' : pct >= 80 ? '#f29900' : '#188038'
  const statusLabel = pct > 100 ? 'OVER BUDGET' : pct >= 80 ? 'Near limit' : 'OK'
  const badgeClass = pct > 100 ? 'badge badge-red' : pct >= 80 ? 'badge badge-amber' : 'badge badge-green'

  return (
    <div className="bar-row">
      <div className="bar-head">
        <div className="bar-title">
          <b>{category}</b>
          <span className={badgeClass}>{statusLabel}</span>
        </div>
        <div className="bar-meta">
          <span>
            {inr(spent)} / {inr(limit)} ({pct}%)
          </span>
          {onDelete && (
            <button type="button" className="btn-sm danger" onClick={onDelete}>
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="bar-bg">
        <div
          className="bar-fill"
          style={{ width: `${Math.min(pct, 100)}%`, background: color }}
        />
      </div>
    </div>
  )
}
