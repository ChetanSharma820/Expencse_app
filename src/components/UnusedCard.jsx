import { supabase } from '../lib/supabaseClient'
import { inr, todayISO } from '../utils/calc'

export default function UnusedCard({ items, threshold, onThresholdChange, onChange }) {
  const monthly = items.reduce((s, e) => s + Number(e.amount || 0), 0)

  async function markUsed(id) {
    const { error } = await supabase
      .from('expenses')
      .update({ last_used_on: todayISO() })
      .eq('id', id)
    if (error) return alert(error.message)
    onChange()
  }

  return (
    <div className={`card ${items.length > 0 ? 'warn' : ''}`}>
      <div className="card-head">
        <h3>{items.length > 0 ? 'Cut These (Unused Subscriptions)' : 'Unused Subscriptions'}</h3>
        {onThresholdChange && (
          <label className="inline-label">
            Threshold:
            <select
              value={threshold}
              onChange={(e) => onThresholdChange(Number(e.target.value))}
            >
              <option value={15}>15 days</option>
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
            </select>
          </label>
        )}
      </div>

      {items.length === 0 ? (
        <p className="muted">No unused recurring expenses beyond {threshold} days. Great job!</p>
      ) : (
        <>
          <div className="unused-list">
            {items.map((e) => (
              <div key={e.id} className="row">
                <span>
                  <b>{e.title}</b>: {inr(e.amount)}/mo ({e.unusedDays} days unused)
                </span>
                <button type="button" className="btn-sm" onClick={() => markUsed(e.id)}>
                  Used today
                </button>
              </div>
            ))}
          </div>
          <p className="savings-line">
            <b>Potential Savings:</b> {inr(monthly)}/month = <b>{inr(monthly * 12)}/year</b>
          </p>
        </>
      )}
    </div>
  )
}
