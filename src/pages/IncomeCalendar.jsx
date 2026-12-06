import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import {
  INCOME_CATEGORIES,
  buildMonthCalendar,
  currentMonth,
  inr,
  monthRange,
  todayISO,
  totalAmount,
} from '../utils/calc'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const makeEmptyIncome = () => ({
  title: '',
  amount: '',
  category: 'Salary',
  payment_mode: 'Online',
  received_on: todayISO(),
  notes: '',
})

const makeEmptyTransfer = () => ({
  direction: 'online_to_cash',
  amount: '',
  transfer_date: todayISO(),
  notes: '',
})

export default function IncomeCalendar({ globalSearch = '' }) {
  const [month, setMonth] = useState(currentMonth())
  const [selectedDate, setSelectedDate] = useState(todayISO())
  const [search, setSearch] = useState(globalSearch)
  const [incomes, setIncomes] = useState([])
  const [expenses, setExpenses] = useState([])
  const [udhaar, setUdhaar] = useState([])
  const [transfers, setTransfers] = useState([])
  const [form, setForm] = useState(makeEmptyIncome)
  const [transferForm, setTransferForm] = useState(makeEmptyTransfer)
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { start, next } = monthRange(month)
    const [incRes, expRes, udhRes, trRes] = await Promise.all([
      supabase
        .from('incomes')
        .select('*')
        .gte('received_on', start)
        .lt('received_on', next)
        .order('received_on', { ascending: false }),
      supabase
        .from('expenses')
        .select('*')
        .gte('spent_on', start)
        .lt('spent_on', next)
        .order('spent_on', { ascending: false }),
      supabase
        .from('udhaar')
        .select('*')
        .gte('txn_date', start)
        .lt('txn_date', next)
        .order('txn_date', { ascending: false }),
      supabase
        .from('mode_transfers')
        .select('*')
        .gte('transfer_date', start)
        .lt('transfer_date', next)
        .order('transfer_date', { ascending: false }),
    ])

    const err = incRes.error || expRes.error || udhRes.error
    if (err) {
      setError(err.message)
    } else {
      setIncomes(incRes.data || [])
      setExpenses(expRes.data || [])
      setUdhaar(udhRes.data || [])
      setTransfers(trRes.data || [])
      setError('')
    }
    setLoading(false)
  }, [month])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!selectedDate.startsWith(month)) {
      setSelectedDate(`${month}-01`)
    }
  }, [month, selectedDate])

  useEffect(() => {
    setSearch(globalSearch)
  }, [globalSearch])

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')

    const row = {
      title: form.title.trim(),
      amount: Number(form.amount),
      category: form.category,
      payment_mode: form.payment_mode || 'Online',
      received_on: form.received_on,
      notes: form.notes.trim() || null,
    }

    const req = editingId
      ? supabase.from('incomes').update(row).eq('id', editingId)
      : supabase.from('incomes').insert(row)

    const { error: dbErr } = await req
    setBusy(false)

    if (dbErr) return setError(dbErr.message)
    setForm(makeEmptyIncome())
    setEditingId(null)
    load()
  }

  async function removeIncome(id) {
    if (!window.confirm('Delete this income entry?')) return
    const { error: dbErr } = await supabase.from('incomes').delete().eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  async function handleTransferSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')

    const { error: dbErr } = await supabase.from('mode_transfers').insert({
      direction: transferForm.direction,
      amount: Number(transferForm.amount),
      transfer_date: transferForm.transfer_date,
      notes: transferForm.notes.trim() || null,
    })

    setBusy(false)
    if (dbErr) return setError(dbErr.message)
    setTransferForm(makeEmptyTransfer())
    load()
  }

  async function removeTransfer(id) {
    if (!window.confirm('Delete this conversion entry?')) return
    const { error: dbErr } = await supabase.from('mode_transfers').delete().eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      title: item.title || '',
      amount: item.amount ?? '',
      category: item.category || 'Salary',
      payment_mode: item.payment_mode || 'Online',
      received_on: item.received_on || todayISO(),
      notes: item.notes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const totalIncome = totalAmount(incomes)
  const cashIncome = totalAmount(incomes.filter((i) => i.payment_mode === 'Cash'))
  const onlineIncome = totalAmount(incomes.filter((i) => (i.payment_mode || 'Online') === 'Online'))
  const totalExpense = totalAmount(expenses)
  const cashExpense = totalAmount(expenses.filter((e) => e.payment_mode === 'Cash'))
  const onlineExpense = totalAmount(expenses.filter((e) => (e.payment_mode || 'Online') === 'Online'))
  const onlineToCash = totalAmount(transfers.filter((t) => t.direction === 'online_to_cash'))
  const cashToOnline = totalAmount(transfers.filter((t) => t.direction === 'cash_to_online'))
  const cashBalance = cashIncome - cashExpense + onlineToCash - cashToOnline
  const onlineBalance = onlineIncome - onlineExpense - onlineToCash + cashToOnline
  const netBalance = totalIncome - totalExpense

  // Group daily totals for calendar cells
  const dailyMap = {}
  incomes.forEach((i) => {
    const d = i.received_on
    if (!dailyMap[d]) dailyMap[d] = { inc: 0, exp: 0 }
    dailyMap[d].inc += Number(i.amount || 0)
  })
  expenses.forEach((e) => {
    const d = e.spent_on
    if (!dailyMap[d]) dailyMap[d] = { inc: 0, exp: 0 }
    dailyMap[d].exp += Number(e.amount || 0)
  })

  const calendarCells = buildMonthCalendar(month)

  // Selected date items for Date-wise Hisaab
  const dayIncomes = incomes.filter((i) => i.received_on === selectedDate)
  const dayExpenses = expenses.filter((e) => e.spent_on === selectedDate)
  const dayUdhaar = udhaar.filter((u) => u.txn_date === selectedDate)
  const dayIncTotal = totalAmount(dayIncomes)
  const dayExpTotal = totalAmount(dayExpenses)

  const filteredIncomes = incomes.filter((i) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      (i.title || '').toLowerCase().includes(q) ||
      (i.category || '').toLowerCase().includes(q) ||
      (i.payment_mode || 'online').toLowerCase().includes(q) ||
      (i.notes || '').toLowerCase().includes(q) ||
      (i.received_on || '').toLowerCase().includes(q) ||
      String(i.amount ?? '').includes(q)
    )
  })

  return (
    <>
      <div className="stats">
        <div className="card stat">
          <small>Total Income ({month})</small>
          <h2 className="text-success">{inr(totalIncome)}</h2>
          <small className="muted">
            Cash: {inr(cashIncome)} • Online: {inr(onlineIncome)}
          </small>
        </div>
        <div className="card stat">
          <small>Total Expense ({month})</small>
          <h2 className="text-danger">{inr(totalExpense)}</h2>
        </div>
        <div className="card stat">
          <small>Remaining Amount</small>
          <h2 className={netBalance < 0 ? 'text-danger' : 'text-success'}>{inr(netBalance)}</h2>
          <small className="muted">
            Cash Bal: {inr(cashBalance)} • Online Bal: {inr(onlineBalance)}
          </small>
        </div>
        <div className="card stat">
          <small>Mode Conversions ({month})</small>
          <h2 className="stat-sm">{inr(onlineToCash + cashToOnline)}</h2>
          <small className="muted">
            Online→Cash: {inr(onlineToCash)} • Cash→Online: {inr(cashToOnline)}
          </small>
        </div>
      </div>

      <form className="card form" onSubmit={handleSubmit}>
        <div className="card-head">
          <h3>{editingId ? 'Edit Income' : 'Add Income'}</h3>
          {editingId && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => {
                setEditingId(null)
                setForm(makeEmptyIncome())
              }}
            >
              Cancel
            </button>
          )}
        </div>
        <div className="form-grid">
          <input
            placeholder="Source (e.g. Salary, Freelance)"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            required
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Amount (INR)"
            value={form.amount}
            onChange={(e) => setField('amount', e.target.value)}
            required
          />
          <select value={form.category} onChange={(e) => setField('category', e.target.value)}>
            {INCOME_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select value={form.payment_mode} onChange={(e) => setField('payment_mode', e.target.value)}>
            <option value="Online">Online</option>
            <option value="Cash">Cash</option>
          </select>
          <input
            type="date"
            value={form.received_on}
            onChange={(e) => setField('received_on', e.target.value)}
            required
          />
          <input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setField('notes', e.target.value)}
          />
        </div>
        <button type="submit" disabled={busy}>
          {busy ? 'Saving...' : editingId ? 'Update Income' : 'Add Income'}
        </button>
        {error && <p className="error">{error}</p>}
      </form>

      <form className="card form" onSubmit={handleTransferSubmit}>
        <h3>Convert Online ↔ Cash</h3>
        <div className="form-grid">
          <select
            value={transferForm.direction}
            onChange={(e) => setTransferForm((f) => ({ ...f, direction: e.target.value }))}
          >
            <option value="online_to_cash">Online → Cash (Withdraw)</option>
            <option value="cash_to_online">Cash → Online (Deposit)</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Amount (INR)"
            value={transferForm.amount}
            onChange={(e) => setTransferForm((f) => ({ ...f, amount: e.target.value }))}
            required
          />
          <input
            type="date"
            value={transferForm.transfer_date}
            onChange={(e) => setTransferForm((f) => ({ ...f, transfer_date: e.target.value }))}
            required
          />
          <input
            placeholder="Notes (e.g. ATM, Bank deposit)"
            value={transferForm.notes}
            onChange={(e) => setTransferForm((f) => ({ ...f, notes: e.target.value }))}
          />
        </div>
        <button type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Save Conversion'}
        </button>

        {transfers.length > 0 && (
          <div className="table-wrap" style={{ marginTop: '8px' }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Conversion</th>
                  <th>Amount</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td>{t.transfer_date}</td>
                    <td>
                      <span
                        className={`badge ${
                          t.direction === 'online_to_cash' ? 'badge-amber' : 'badge-green'
                        }`}
                      >
                        {t.direction === 'online_to_cash' ? 'Online → Cash' : 'Cash → Online'}
                      </span>
                    </td>
                    <td>{inr(t.amount)}</td>
                    <td>{t.notes || '-'}</td>
                    <td>
                      <button
                        type="button"
                        className="danger btn-sm"
                        onClick={() => removeTransfer(t.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </form>

      <div className="card">
        <div className="card-head">
          <h3>Date-wise Calendar ({month})</h3>
          <label className="inline-label">
            Month:
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
        </div>

        <div className="calendar-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {calendarCells.map((dateStr, idx) => {
            if (!dateStr) return <div key={`empty-${idx}`} className="cal-day cal-empty" />
            const dayNum = Number(dateStr.slice(8))
            const info = dailyMap[dateStr]
            const isSelected = dateStr === selectedDate
            return (
              <button
                type="button"
                key={dateStr}
                className={`cal-day ${isSelected ? 'cal-selected' : ''}`}
                onClick={() => setSelectedDate(dateStr)}
              >
                <span className="cal-num">{dayNum}</span>
                {info?.inc > 0 && <span className="cal-inc">+{inr(info.inc)}</span>}
                {info?.exp > 0 && <span className="cal-exp">-{inr(info.exp)}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Hisaab for {selectedDate}</h3>
          <span className="muted">
            Income: <b className="text-success">{inr(dayIncTotal)}</b> | Expense:{' '}
            <b className="text-danger">{inr(dayExpTotal)}</b> | Net:{' '}
            <b>{inr(dayIncTotal - dayExpTotal)}</b>
          </span>
        </div>

        {loading ? (
          <p className="muted">Loading date-wise records...</p>
        ) : dayIncomes.length === 0 && dayExpenses.length === 0 && dayUdhaar.length === 0 ? (
          <p className="muted">No income, expense, or len-den recorded on {selectedDate}.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Title / Person</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {dayIncomes.map((i) => (
                  <tr key={`inc-${i.id}`}>
                    <td>
                      <span className="pill pill-need">Income</span>
                    </td>
                    <td>{i.title}</td>
                    <td>
                      {i.category} ({i.payment_mode || 'Online'})
                    </td>
                    <td className="text-success">+{inr(i.amount)}</td>
                    <td>{i.notes || '-'}</td>
                  </tr>
                ))}
                {dayExpenses.map((e) => (
                  <tr key={`exp-${e.id}`}>
                    <td>
                      <span className="pill pill-want">Expense</span>
                    </td>
                    <td>{e.title}</td>
                    <td>{e.category}</td>
                    <td className="text-danger">-{inr(e.amount)}</td>
                    <td>{e.notes || '-'}</td>
                  </tr>
                ))}
                {dayUdhaar.map((u) => (
                  <tr key={`udh-${u.id}`}>
                    <td>
                      <span className={`pill ${u.direction === 'given' ? 'pill-subscription' : 'pill-want'}`}>
                        {u.direction === 'given' ? 'Diye (Lent)' : 'Liye (Borrowed)'}
                      </span>
                    </td>
                    <td>{u.person_name}</td>
                    <td>{u.is_settled ? 'Settled' : 'Pending'}</td>
                    <td>{inr(u.amount)}</td>
                    <td>{u.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="table-toolbar">
          <h3 style={{ margin: 0 }}>All Income Entries ({month})</h3>
          <input
            className="search-input"
            placeholder="Search income source, category, mode, amount..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {filteredIncomes.length === 0 ? (
          <p className="muted">No income entries found for {month}.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Category</th>
                  <th>Mode</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredIncomes.map((i) => (
                  <tr key={i.id}>
                    <td>{i.received_on}</td>
                    <td>
                      <div>{i.title}</div>
                      {i.notes && <small className="muted">{i.notes}</small>}
                    </td>
                    <td>{i.category}</td>
                    <td>
                      <span className={`badge ${i.payment_mode === 'Cash' ? 'badge-amber' : 'badge-green'}`}>
                        {i.payment_mode || 'Online'}
                      </span>
                    </td>
                    <td className="text-success">+{inr(i.amount)}</td>
                    <td className="actions-cell">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => startEdit(i)}>
                        Edit
                      </button>
                      <button type="button" className="danger btn-sm" onClick={() => removeIncome(i.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="4">
                    <b>Total Income (Cash: {inr(cashIncome)} | Online: {inr(onlineIncome)})</b>
                  </td>
                  <td colSpan="2">
                    <b className="text-success">{inr(totalIncome)}</b>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
