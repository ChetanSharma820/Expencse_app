import { useCallback, useEffect, useState } from 'react'
import { TrendingUp, TrendingDown, PiggyBank, ShieldCheck, CalendarClock } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import {
  currentMonth,
  monthRange,
  prevMonth,
  pctChange,
  remainingDaysInMonth,
  sixMonthsStart,
  totalAmount,
  byCategory,
  monthlyIncomeExpenseSeries,
  budgetStatus,
  findUnused,
  latestByTitle,
  typeShare,
  inr,
} from '../utils/calc'
import UnusedCard from '../components/UnusedCard'
import BudgetBar from '../components/BudgetBar'
import Charts from '../components/Charts'
import ExpenseTable from '../components/ExpenseTable'

export default function Dashboard({ selectedMonth, globalSearch = '', onAlertsChange }) {
  const month = selectedMonth || currentMonth()
  const [expenses, setExpenses] = useState([])
  const [prevExpenses, setPrevExpenses] = useState([])
  const [incomes, setIncomes] = useState([])
  const [prevIncomes, setPrevIncomes] = useState([])
  const [udhaar, setUdhaar] = useState([])
  const [historyExp, setHistoryExp] = useState([])
  const [historyInc, setHistoryInc] = useState([])
  const [budgets, setBudgets] = useState([])
  const [recurring, setRecurring] = useState([])
  const [threshold, setThreshold] = useState(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(month)
    const pm = monthRange(prevMonth(month))
    const histStart = sixMonthsStart(month)

    const [e, pe, inc, pinc, b, r, hexp, hinc, udh] = await Promise.all([
      supabase.from('expenses').select('*').gte('spent_on', start).lt('spent_on', next).order('spent_on', { ascending: false }),
      supabase.from('expenses').select('amount').gte('spent_on', pm.start).lt('spent_on', pm.next),
      supabase.from('incomes').select('amount, received_on').gte('received_on', start).lt('received_on', next),
      supabase.from('incomes').select('amount').gte('received_on', pm.start).lt('received_on', pm.next),
      supabase.from('budgets').select('*'),
      supabase.from('expenses').select('*').eq('is_recurring', true),
      supabase.from('expenses').select('spent_on, amount').gte('spent_on', histStart).lt('spent_on', next),
      supabase.from('incomes').select('received_on, amount').gte('received_on', histStart).lt('received_on', next),
      supabase.from('udhaar').select('amount, direction, is_settled').eq('is_settled', false),
    ])

    const err = e.error || b.error || r.error || hexp.error
    if (err) {
      setError(err.message)
      setLoading(false)
      return
    }

    const expData = e.data || []
    const budData = b.data || []
    setExpenses(expData)
    setPrevExpenses(pe.data || [])
    setIncomes(inc.data || [])
    setPrevIncomes(pinc.data || [])
    setBudgets(budData)
    setRecurring(r.data || [])
    setHistoryExp(hexp.data || [])
    setHistoryInc(hinc.data || [])
    setUdhaar(udh.data || [])
    setError('')
    setLoading(false)

    if (onAlertsChange) {
      const st = budgetStatus(expData, budData)
      onAlertsChange(st.filter((s) => s.pct >= 80))
    }
  }, [month, onAlertsChange])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <p className="muted center-inline">Loading dashboard...</p>
  if (error) return <p className="error card">{error}</p>

  const totalInc = totalAmount(incomes)
  const prevInc = totalAmount(prevIncomes)
  const incDelta = pctChange(totalInc, prevInc)

  const totalExp = totalAmount(expenses)
  const prevExp = totalAmount(prevExpenses)
  const expDelta = pctChange(totalExp, prevExp)

  // This month remaining = Total Income - Total Expenses
  const remainingAmount = totalInc - totalExp
  // Savings = Last month's remaining amount (prevMonth Income - prevMonth Expenses)
  const lastMonthSavings = prevInc - prevExp
  // Per-day safe spend = Remaining Amount / days left in month (including today)
  const daysLeft = remainingDaysInMonth(month)
  const perDaySpend = daysLeft > 0 ? Math.max(0, Math.floor(remainingAmount / daysLeft)) : 0

  const status = budgetStatus(expenses, budgets)
  const totalLimit = status.reduce((s, b) => s + b.limit, 0)
  const budgetLeft = totalLimit - totalExp

  const unused = findUnused(latestByTitle(recurring), threshold)
  const share = typeShare(expenses)
  const cats = byCategory(expenses)
  const series = monthlyIncomeExpenseSeries(historyInc, historyExp, month)
  const warnings = status.filter((b) => b.pct >= 80)

  const pendingGiven = totalAmount(udhaar.filter((u) => u.direction === 'given'))
  const pendingTaken = totalAmount(udhaar.filter((u) => u.direction === 'taken'))

  return (
    <>
      <div className="stats">
        <div className="stat-card accent-green">
          <div className="stat-top">
            <span className="stat-label">Total Income</span>
            <span className="stat-icon icon-green">
              <TrendingUp size={18} />
            </span>
          </div>
          <h2 className="stat-value text-success">{inr(totalInc)}</h2>
          <span className="stat-sub">
            {incDelta >= 0 ? `+${incDelta}%` : `${incDelta}%`} vs last month
          </span>
        </div>

        <div className="stat-card accent-red">
          <div className="stat-top">
            <span className="stat-label">Total Expenses</span>
            <span className="stat-icon icon-red">
              <TrendingDown size={18} />
            </span>
          </div>
          <h2 className="stat-value text-danger">{inr(totalExp)}</h2>
          <span className="stat-sub">
            {expDelta >= 0 ? `+${expDelta}%` : `${expDelta}%`} vs last month
          </span>
        </div>

        <div className="stat-card accent-blue">
          <div className="stat-top">
            <span className="stat-label">Total Savings</span>
            <span className="stat-icon icon-blue">
              <PiggyBank size={18} />
            </span>
          </div>
          <h2 className={`stat-value ${lastMonthSavings < 0 ? 'text-danger' : 'text-primary'}`}>
            {inr(lastMonthSavings)}
          </h2>
          <span className="stat-sub">
            Last month remaining ({prevMonth(month)})
          </span>
        </div>

        <div className="stat-card accent-purple">
          <div className="stat-top">
            <span className="stat-label">Remaining Amount</span>
            <span className="stat-icon icon-purple">
              <ShieldCheck size={18} />
            </span>
          </div>
          <h2 className={`stat-value ${remainingAmount < 0 ? 'text-danger' : ''}`}>
            {inr(remainingAmount)}
          </h2>
          <span className="stat-sub">
            Income − Expenses ({month})
            {totalLimit > 0 ? ` • Budget left: ${inr(budgetLeft)}` : ''}
          </span>
        </div>

        <div className="stat-card accent-blue">
          <div className="stat-top">
            <span className="stat-label">Daily Spend Limit</span>
            <span className="stat-icon icon-blue">
              <CalendarClock size={18} />
            </span>
          </div>
          <h2 className={`stat-value ${remainingAmount <= 0 ? 'text-danger' : 'text-primary'}`}>
            {inr(perDaySpend)}/day
          </h2>
          <span className="stat-sub">
            {daysLeft > 0
              ? `${daysLeft} days left in ${month}`
              : `Month ${month} ended`}
          </span>
        </div>
      </div>

      {(pendingGiven > 0 || pendingTaken > 0) && (
        <div className="card">
          <b>Pending Len-Den:</b> Lena Hai (Given):{' '}
          <span className="text-success">{inr(pendingGiven)}</span> • Dena Hai (Taken):{' '}
          <span className="text-danger">{inr(pendingTaken)}</span>
        </div>
      )}

      {globalSearch.trim() && (
        <div className="card">
          <h3>Search Results for &ldquo;{globalSearch.trim()}&rdquo; ({month})</h3>
          <ExpenseTable
            expenses={expenses}
            onChange={load}
            month={month}
            externalSearch={globalSearch}
          />
        </div>
      )}

      {warnings.length > 0 && (
        <div className="card warn">
          <b>Budget Alerts:</b>{' '}
          {warnings
            .map((w) =>
              w.pct > 100
                ? `${w.category} OVER BUDGET (${w.pct}%)`
                : `${w.category} near limit (${w.pct}%)`
            )
            .join(' • ')}
        </div>
      )}

      <Charts categoryData={cats} seriesData={series} />

      <div className="card">
        <h3>Budget Utilization ({month})</h3>
        {status.length === 0 ? (
          <p className="muted">No budgets configured yet. Set limits in Budgets.</p>
        ) : (
          status.map((s) => <BudgetBar key={s.id} category={s.category} {...s} />)
        )}
        <p className="muted ratio-line">
          <b>50/30/20 Split:</b> Need {share.need}% | Want {share.want}% | Subscription{' '}
          {share.subscription}%
        </p>
      </div>

      <UnusedCard
        items={unused}
        threshold={threshold}
        onThresholdChange={setThreshold}
        onChange={load}
      />

      <div className="card">
        <h3>Recent Transactions ({month})</h3>
        <ExpenseTable
          expenses={expenses}
          onChange={load}
          month={month}
          externalSearch={globalSearch}
        />
      </div>
    </>
  )
}
