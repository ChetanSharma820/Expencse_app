import { useCallback, useEffect, useState } from 'react'
import { Wallet, ChevronDown, ChevronUp } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { calcModeBalances, currentMonth, inr, monthRange } from '../utils/calc'
import ExpenseForm from '../components/ExpenseForm'
import ExpenseTable from '../components/ExpenseTable'

export default function Expenses({ globalSearch = '' }) {
  const [month, setMonth] = useState(currentMonth())
  const [expenses, setExpenses] = useState([])
  const [incomes, setIncomes] = useState([])
  const [transfers, setTransfers] = useState([])
  const [showRemaining, setShowRemaining] = useState(false)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(month)
    const [expRes, incRes, trRes] = await Promise.all([
      supabase
        .from('expenses')
        .select('*')
        .gte('spent_on', start)
        .lt('spent_on', next)
        .order('spent_on', { ascending: false }),
      supabase
        .from('incomes')
        .select('amount, payment_mode')
        .gte('received_on', start)
        .lt('received_on', next),
      supabase
        .from('mode_transfers')
        .select('amount, direction')
        .gte('transfer_date', start)
        .lt('transfer_date', next),
    ])

    if (expRes.error) {
      setError(expRes.error.message)
    } else {
      setExpenses(expRes.data || [])
      setIncomes(incRes.data || [])
      setTransfers(trRes.data || [])
      setError('')
    }
    setLoading(false)
  }, [month])

  useEffect(() => {
    load()
  }, [load])

  const balances = calcModeBalances(incomes, expenses, transfers)

  return (
    <>
      <div className="card">
        <div className="card-head" style={{ marginBottom: showRemaining ? '12px' : 0 }}>
          <div>
            <h3 style={{ margin: 0 }}>Transactions ({month})</h3>
            <small className="muted">Cash expenses deduct from Cash; Online expenses deduct from Online.</small>
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            onClick={() => setShowRemaining((s) => !s)}
          >
            <Wallet size={16} />
            <span>Remaining Amount: {inr(balances.totalRemaining)}</span>
            {showRemaining ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {showRemaining && (
          <div className="stats" style={{ marginBottom: 0 }}>
            <div className="stat-card accent-green">
              <span className="stat-label">Cash Remaining</span>
              <h2 className={`stat-value ${balances.cashBalance < 0 ? 'text-danger' : 'text-success'}`}>
                {inr(balances.cashBalance)}
              </h2>
              <span className="stat-sub">
                In: {inr(balances.cashIncome)} • Out: {inr(balances.cashExpense)}
              </span>
            </div>
            <div className="stat-card accent-blue">
              <span className="stat-label">Online Remaining</span>
              <h2 className={`stat-value ${balances.onlineBalance < 0 ? 'text-danger' : 'text-primary'}`}>
                {inr(balances.onlineBalance)}
              </h2>
              <span className="stat-sub">
                In: {inr(balances.onlineIncome)} • Out: {inr(balances.onlineExpense)}
              </span>
            </div>
            <div className="stat-card accent-purple">
              <span className="stat-label">Total Remaining</span>
              <h2 className={`stat-value ${balances.totalRemaining < 0 ? 'text-danger' : ''}`}>
                {inr(balances.totalRemaining)}
              </h2>
              <span className="stat-sub">Cash + Online ({month})</span>
            </div>
          </div>
        )}
      </div>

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
