import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { CATEGORIES, currentMonth, monthRange, budgetStatus } from '../utils/calc'
import BudgetBar from '../components/BudgetBar'

export default function Budgets() {
  const [budgets, setBudgets] = useState([])
  const [expenses, setExpenses] = useState([])
  const [category, setCategory] = useState(CATEGORIES[0])
  const [limit, setLimit] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(currentMonth())
    const [b, e] = await Promise.all([
      supabase.from('budgets').select('*').order('category'),
      supabase.from('expenses').select('*').gte('spent_on', start).lt('spent_on', next),
    ])
    const err = b.error || e.error
    if (err) {
      setError(err.message)
    } else {
      setBudgets(b.data || [])
      setExpenses(e.data || [])
      setError('')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function save(ev) {
    ev.preventDefault()
    setBusy(true)
    setError('')

    const existing = budgets.find((b) => b.category === category)
    const value = Number(limit)
    const req = existing
      ? supabase.from('budgets').update({ monthly_limit: value }).eq('id', existing.id)
      : supabase.from('budgets').insert({ category, monthly_limit: value })

    const { error: dbError } = await req
    setBusy(false)

    if (dbError) return setError(dbError.message)
    setLimit('')
    load()
  }

  async function removeBudget(id, cat) {
    if (!window.confirm(`Remove budget for ${cat}?`)) return
    const { error: dbError } = await supabase.from('budgets').delete().eq('id', id)
    if (dbError) return setError(dbError.message)
    load()
  }

  const rows = budgetStatus(expenses, budgets)

  return (
    <>
      <form className="card form" onSubmit={save}>
        <h3>Set Monthly Budget</h3>
        <div className="form-grid">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="1"
            placeholder="Monthly limit (INR)"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save Budget'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>

      <div className="card">
        <h3>This Month ({currentMonth()})</h3>
        {loading ? (
          <p className="muted">Loading budgets...</p>
        ) : rows.length === 0 ? (
          <p className="muted">No budgets set yet. Add one above to track your limits.</p>
        ) : (
          rows.map((r) => (
            <BudgetBar
              key={r.id}
              category={r.category}
              {...r}
              onDelete={() => removeBudget(r.id, r.category)}
            />
          ))
        )}
      </div>
    </>
  )
}
