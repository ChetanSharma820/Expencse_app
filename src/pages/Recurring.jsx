import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { inr, latestByTitle, nextBillingDate, todayISO, totalAmount } from '../utils/calc'

export default function Recurring() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: dbErr } = await supabase
      .from('expenses')
      .select('*')
      .eq('is_recurring', true)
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

  async function markUsed(id) {
    const { error: dbErr } = await supabase
      .from('expenses')
      .update({ last_used_on: todayISO() })
      .eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  async function stopRecurring(id) {
    if (!window.confirm('Stop marking this expense as recurring?')) return
    const { error: dbErr } = await supabase
      .from('expenses')
      .update({ is_recurring: false })
      .eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  const totalMonthly = totalAmount(items)

  return (
    <>
      <div className="page-header">
        <h2>Recurring Expenses</h2>
      </div>

      <div className="stats">
        <div className="stat-card accent-blue">
          <span className="stat-label">Active Recurring Items</span>
          <h2 className="stat-value">{items.length}</h2>
          <span className="stat-sub">Fixed monthly commitments</span>
        </div>
        <div className="stat-card accent-red">
          <span className="stat-label">Monthly Total</span>
          <h2 className="stat-value text-danger">{inr(totalMonthly)}</h2>
          <span className="stat-sub">{inr(totalMonthly * 12)} / year</span>
        </div>
      </div>

      {error && <p className="error card">{error}</p>}

      <div className="card">
        <h3>All Recurring Expenses</h3>
        {loading ? (
          <p className="muted">Loading recurring expenses...</p>
        ) : items.length === 0 ? (
          <p className="muted">No recurring expenses yet. Check "Recurring" when adding an expense.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Next Billing</th>
                  <th>Last Used</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <b>{e.title}</b>
                    </td>
                    <td>{e.category}</td>
                    <td>
                      <span className={`pill pill-${e.type || 'need'}`}>{e.type || 'need'}</span>
                    </td>
                    <td>{inr(e.amount)}</td>
                    <td>{nextBillingDate(e.spent_on)}</td>
                    <td>{e.last_used_on || 'Not set'}</td>
                    <td className="actions-cell">
                      <button type="button" className="btn-sm" onClick={() => markUsed(e.id)}>
                        Used today
                      </button>
                      <button
                        type="button"
                        className="danger btn-sm"
                        onClick={() => stopRecurring(e.id)}
                      >
                        Stop
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
