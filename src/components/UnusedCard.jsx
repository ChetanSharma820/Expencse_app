import { supabase } from '../lib/supabaseClient'
import { inr, nextBillingDate, todayISO } from '../utils/calc'

export default function UnusedCard({ items, threshold, onThresholdChange, onChange }) {
  const monthly = items.reduce((s, e) => s + Number(e.amount || 0), 0)

  async function confirmUsing(id) {
    const { error } = await supabase
      .from('expenses')
      .update({ last_used_on: todayISO() })
      .eq('id', id)
    if (error) return alert(error.message)
    onChange()
  }

  async function markCancelled(id) {
    const { error } = await supabase
      .from('expenses')
      .update({ is_recurring: false })
      .eq('id', id)
    if (error) return alert(error.message)
    onChange()
  }

  return (
    <div className={`card ${items.length > 0 ? 'warn' : ''}`}>
      <div className="card-head">
        <h3>
          {items.length > 0
            ? 'Subscriptions to Review (Confirm Usage)'
            : 'Subscription Usage Review'}
        </h3>
        {onThresholdChange && (
          <label className="inline-label">
            Review after:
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
        <p className="muted">All active subscriptions have been used within {threshold} days.</p>
      ) : (
        <>
          <div className="unused-list">
            {items.map((e) => (
              <div key={e.id} className="row">
                <div>
                  <b>{e.title}</b> — {inr(e.amount)}/mo
                  <span className="badge badge-amber">Review ({e.unusedDays}d since last used)</span>
                  <div className="muted">
                    Last used: {e.last_used_on} • Next billing: {nextBillingDate(e.spent_on)}
                  </div>
                </div>
                <div className="actions-cell">
                  <button type="button" className="btn-sm" onClick={() => confirmUsing(e.id)}>
                    Still Using
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => markCancelled(e.id)}
                  >
                    Mark Cancelled
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="savings-line muted">
            Potential savings if cancelled: <b>{inr(monthly)}/mo</b> ({inr(monthly * 12)}/year)
          </p>
        </>
      )}
    </div>
  )
}
