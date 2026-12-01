import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import {
  currentMonth,
  monthRange,
  sixMonthsStart,
  totalAmount,
  byCategory,
  byMonth,
  budgetStatus,
  findUnused,
  latestByTitle,
  typeShare,
  exportExpensesCsv,
  inr,
} from '../utils/calc'
import UnusedCard from '../components/UnusedCard'
import BudgetBar from '../components/BudgetBar'
import Charts from '../components/Charts'

export default function Dashboard() {
  const [expenses, setExpenses] = useState([])
  const [incomes, setIncomes] = useState([])
  const [udhaar, setUdhaar] = useState([])
  const [history, setHistory] = useState([])
  const [budgets, setBudgets] = useState([])
  const [recurring, setRecurring] = useState([])
  const [threshold, setThreshold] = useState(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const ym = currentMonth()
    const { start, next } = monthRange(ym)
    const histStart = sixMonthsStart(ym)

    const [e, b, r, h, inc, udh] = await Promise.all([
      supabase.from('expenses').select('*').gte('spent_on', start).lt('spent_on', next),
      supabase.from('budgets').select('*'),
      supabase.from('expenses').select('*').eq('is_recurring', true),
      supabase.from('expenses').select('spent_on, amount').gte('spent_on', histStart).lt('spent_on', next),
      supabase.from('incomes').select('amount').gte('received_on', start).lt('received_on', next),
      supabase.from('udhaar').select('amount, direction, is_settled').eq('is_settled', false),
    ])

    const err = e.error || b.error || r.error || h.error
    if (err) {
      setError(err.message)
      setLoading(false)
      return
    }

    setExpenses(e.data || [])
    setBudgets(b.data || [])
    setRecurring(r.data || [])
    setHistory(h.data || [])
    setIncomes(inc.data || [])
    setUdhaar(udh.data || [])
    setError('')
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <p className="muted center-inline">Loading dashboard...</p>
  if (error) return <p className="error card">{error}</p>

  const total = totalAmount(expenses)
  const totalIncome = totalAmount(incomes)
  const netSavings = totalIncome - total
  const pendingGiven = totalAmount(udhaar.filter((u) => u.direction === 'given'))
  const pendingTaken = totalAmount(udhaar.filter((u) => u.direction === 'taken'))
  const status = budgetStatus(expenses, budgets)
  const totalLimit = status.reduce((s, b) => s + b.limit, 0)
  const budgetLeft = totalLimit - total
  const unused = findUnused(latestByTitle(recurring), threshold)
  const unusedCost = totalAmount(unused)
  const share = typeShare(expenses)
  const cats = byCategory(expenses)
  const monthlyTrend = byMonth(history)
  const topCategory = cats[0] ? `${cats[0].name} (${inr(cats[0].value)})` : 'None'
  const warnings = status.filter((b) => b.pct >= 80)

  return (
    <>
      <div className="page-header">
        <h2>Dashboard ({currentMonth()})</h2>
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={expenses.length === 0}
          onClick={() => exportExpensesCsv(expenses, `expenses-${currentMonth()}.csv`)}
        >
          Export Month CSV
        </button>
      </div>

      <div className="stats">
        <div className="card stat">
          <small>Income this month</small>
          <h2 className="text-success">{inr(totalIncome)}</h2>
        </div>
        <div className="card stat">
          <small>Spent this month</small>
          <h2 className="text-danger">{inr(total)}</h2>
        </div>
        <div className="card stat">
          <small>Net savings</small>
          <h2 className={netSavings < 0 ? 'text-danger' : 'text-success'}>{inr(netSavings)}</h2>
        </div>
        <div className="card stat">
          <small>Budget left</small>
          <h2 className={budgetLeft < 0 ? 'text-danger' : ''}>{inr(budgetLeft)}</h2>
        </div>
        <div className="card stat">
          <small>Unused / month</small>
          <h2 className={unusedCost > 0 ? 'text-danger' : ''}>{inr(unusedCost)}</h2>
        </div>
        <div className="card stat">
          <small>Len-Den (Lena / Dena)</small>
          <h2 className="stat-sm">
            {inr(pendingGiven)} / {inr(pendingTaken)}
          </h2>
        </div>
        <div className="card stat">
          <small>Top category</small>
          <h2 className="stat-sm">{topCategory}</h2>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="card warn">
          <b>Budget Alerts:</b>{' '}
          {warnings
            .map((w) => `${w.category} (${w.pct}% used)`)
            .join(' • ')}
        </div>
      )}

      <UnusedCard
        items={unused}
        threshold={threshold}
        onThresholdChange={setThreshold}
        onChange={load}
      />

      <Charts categoryData={cats} monthlyData={monthlyTrend} />

      <div className="card">
        <h3>Budget Status</h3>
        {status.length === 0 ? (
          <p className="muted">No budgets configured yet. Set limits in the Budgets tab.</p>
        ) : (
          status.map((s) => <BudgetBar key={s.id} category={s.category} {...s} />)
        )}
        <p className="muted ratio-line">
          <b>50/30/20 Split:</b> Need {share.need}% | Want {share.want}% | Subscription {share.subscription}%
        </p>
      </div>
    </>
  )
}
