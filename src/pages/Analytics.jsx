import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import {
  budgetStatus,
  byCategory,
  currentMonth,
  exportExpensesCsv,
  monthRange,
  monthlyIncomeExpenseSeries,
  sixMonthsStart,
  typeShare,
} from '../utils/calc'
import Charts from '../components/Charts'
import BudgetBar from '../components/BudgetBar'

export default function Analytics() {
  const [month, setMonth] = useState(currentMonth())
  const [expenses, setExpenses] = useState([])
  const [historyExp, setHistoryExp] = useState([])
  const [historyInc, setHistoryInc] = useState([])
  const [budgets, setBudgets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(month)
    const histStart = sixMonthsStart(month)

    const [e, b, hExp, hInc] = await Promise.all([
      supabase.from('expenses').select('*').gte('spent_on', start).lt('spent_on', next),
      supabase.from('budgets').select('*'),
      supabase.from('expenses').select('spent_on, amount').gte('spent_on', histStart).lt('spent_on', next),
      supabase.from('incomes').select('received_on, amount').gte('received_on', histStart).lt('received_on', next),
    ])

    const err = e.error || b.error || hExp.error || hInc.error
    if (err) {
      setError(err.message)
    } else {
      setExpenses(e.data || [])
      setBudgets(b.data || [])
      setHistoryExp(hExp.data || [])
      setHistoryInc(hInc.data || [])
      setError('')
    }
    setLoading(false)
  }, [month])

  useEffect(() => {
    load()
  }, [load])

  const cats = byCategory(expenses)
  const series = monthlyIncomeExpenseSeries(historyInc, historyExp, month)
  const status = budgetStatus(expenses, budgets)
  const share = typeShare(expenses)

  return (
    <>
      <div className="page-header">
        <h2>Analytics &amp; Reports</h2>
        <div className="topbar-right">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={expenses.length === 0}
            onClick={() => exportExpensesCsv(expenses, `expenses-${month}.csv`)}
          >
            Export CSV
          </button>
        </div>
      </div>

      {error && <p className="error card">{error}</p>}

      {loading ? (
        <p className="muted center-inline">Loading analytics...</p>
      ) : (
        <>
          <Charts categoryData={cats} seriesData={series} />

          <div className="card">
            <h3>Budget Utilization ({month})</h3>
            {status.length === 0 ? (
              <p className="muted">No budgets configured yet.</p>
            ) : (
              status.map((s) => <BudgetBar key={s.id} category={s.category} {...s} />)
            )}
            <p className="muted ratio-line">
              <b>50/30/20 Split:</b> Need {share.need}% | Want {share.want}% | Subscription{' '}
              {share.subscription}%
            </p>
          </div>
        </>
      )}
    </>
  )
}
