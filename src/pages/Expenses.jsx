import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { currentMonth, monthRange } from '../utils/calc'
import ExpenseForm from '../components/ExpenseForm'
import ExpenseTable from '../components/ExpenseTable'

export default function Expenses({ globalSearch = '' }) {
  const [month, setMonth] = useState(currentMonth())
  const [expenses, setExpenses] = useState([])
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(month)
    const { data, error: dbError } = await supabase
      .from('expenses')
      .select('*')
      .gte('spent_on', start)
      .lt('spent_on', next)
      .order('spent_on', { ascending: false })

    if (dbError) {
      setError(dbError.message)
    } else {
      setExpenses(data || [])
      setError('')
    }
    setLoading(false)
  }, [month])

  useEffect(() => {
    load()
  }, [load])

  return (
    <>
      <ExpenseForm
        onSaved={load}
        editing={editing}
        onCancelEdit={() => setEditing(null)}
      />

      <div className="card">
        <div className="card-head">
          <h3>Monthly Expenses</h3>
          <label className="inline-label">
            Month:
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
        </div>

        {error && <p className="error">{error}</p>}
        {loading ? (
          <p className="muted">Loading expenses...</p>
        ) : (
          <ExpenseTable
            expenses={expenses}
            onChange={load}
            onEdit={(item) => {
              setEditing(item)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            month={month}
            externalSearch={globalSearch}
          />
        )}
      </div>
    </>
  )
}
