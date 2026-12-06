import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { daysSince, inr, latestByTitle, nextBillingDate, todayISO, totalAmount } from '../utils/calc'

export default function Subscriptions({ globalSearch = '' }) {
  const [items, setItems] = useState([])
  const [threshold, setThreshold] = useState(30)
  const [search, setSearch] = useState(globalSearch)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setSearch(globalSearch)
  }, [globalSearch])

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: dbErr } = await supabase
      .from('expenses')
      .select('*')
      .or('type.eq.subscription,is_recurring.eq.true')
      .order('spent_on', { ascending: false })

    if (dbErr) {
      setError(dbErr.message)
    } else {
      setItems(latestByTitle(data || []))
      setError('')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function confirmUsing(id) {
    const { error: dbErr } = await supabase
      .from('expenses')
      .update({ last_used_on: todayISO(), is_recurring: true })
      .eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  async function toggleStatus(item) {
    const { error: dbErr } = await supabase
      .from('expenses')
      .update({ is_recurring: !item.is_recurring })
      .eq('id', item.id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  const activeItems = items.filter((i) => i.is_recurring)
  const monthlyCost = totalAmount(activeItems)
  const needsReview = activeItems.filter(
    (i) => i.last_used_on && daysSince(i.last_used_on) > threshold
  )
  const filteredItems = items.filter((item) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.category || '').toLowerCase().includes(q) ||
      String(item.amount ?? '').includes(q)
    )
  })

  return (
    <>
      <div className="page-header">
        <h2>Subscriptions</h2>
        <label className="inline-label">
          Review threshold:
          <select value={threshold} onChange={(e) => setThreshold(Number(e.target.value))}>
            <option value={15}>15 days</option>
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
          </select>
        </label>
      </div>

      <div className="stats">
        <div className="stat-card accent-blue">
          <span className="stat-label">Active Subscriptions</span>
          <h2 className="stat-value">{activeItems.length}</h2>
          <span className="stat-sub">Monthly recurring plans</span>
        </div>
        <div className="stat-card accent-red">
          <span className="stat-label">Monthly Subscription Cost</span>
          <h2 className="stat-value text-danger">{inr(monthlyCost)}</h2>
          <span className="stat-sub">{inr(monthlyCost * 12)} / year</span>
        </div>
        <div className="stat-card accent-purple">
          <span className="stat-label">Needs Review</span>
          <h2 className="stat-value">{needsReview.length}</h2>
          <span className="stat-sub">Confirm if you still use them</span>
        </div>
      </div>

      {error && <p className="error card">{error}</p>}

      <div className="card">
        <div className="table-toolbar">
          <h3 style={{ margin: 0 }}>Subscription Management</h3>
          <input
            className="search-input"
            placeholder="Search subscriptions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {loading ? (
          <p className="muted">Loading subscriptions...</p>
        ) : filteredItems.length === 0 ? (
          <p className="muted">
            No subscriptions found. Mark an expense as type "subscription" or Recurring in Transactions.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Subscription</th>
                  <th>Monthly Cost</th>
                  <th>Next Billing</th>
                  <th>Last Used</th>
                  <th>Status</th>
                  <th>Review</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const days = item.last_used_on ? daysSince(item.last_used_on) : null
                  const reviewNeeded = item.is_recurring && days !== null && days > threshold
                  return (
                    <tr key={item.id}>
                      <td>
                        <b>{item.title}</b>
                        <div className="muted">{item.category}</div>
                      </td>
                      <td>{inr(item.amount)}</td>
                      <td>{item.is_recurring ? nextBillingDate(item.spent_on) : '-'}</td>
                      <td>{item.last_used_on || 'Not recorded'}</td>
                      <td>
                        <span className={`badge ${item.is_recurring ? 'badge-green' : 'badge-red'}`}>
                          {item.is_recurring ? 'Active' : 'Cancelled'}
                        </span>
                      </td>
                      <td>
                        {reviewNeeded ? (
                          <span className="badge badge-amber">Review ({days}d ago)</span>
                        ) : (
                          <span className="badge badge-green">OK</span>
                        )}
                      </td>
                      <td className="actions-cell">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => confirmUsing(item.id)}
                        >
                          Still Using
                        </button>
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => toggleStatus(item)}
                        >
                          {item.is_recurring ? 'Mark Cancelled' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
