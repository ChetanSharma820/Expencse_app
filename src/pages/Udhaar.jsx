import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { inr, todayISO, totalAmount } from '../utils/calc'

const makeEmpty = () => ({
  person_name: '',
  amount: '',
  direction: 'given',
  txn_date: todayISO(),
  due_date: '',
  notes: '',
})

export default function Udhaar({ globalSearch = '' }) {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(makeEmpty)
  const [editingId, setEditingId] = useState(null)
  const [filter, setFilter] = useState('all') // 'all' | 'pending' | 'settled'
  const [search, setSearch] = useState(globalSearch)
  const [settlingItem, setSettlingItem] = useState(null)
  const [settleMode, setSettleMode] = useState('Online')
  const [info, setInfo] = useState('')

  useEffect(() => {
    setSearch(globalSearch)
  }, [globalSearch])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const { data, error: dbErr } = await supabase
      .from('udhaar')
      .select('*')
      .order('txn_date', { ascending: false })

    if (dbErr) {
      setError(dbErr.message)
    } else {
      setItems(data || [])
      setError('')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }))

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')

    const row = {
      person_name: form.person_name.trim(),
      amount: Number(form.amount),
      direction: form.direction,
      txn_date: form.txn_date,
      due_date: form.due_date || null,
      notes: form.notes.trim() || null,
    }

    const req = editingId
      ? supabase.from('udhaar').update(row).eq('id', editingId)
      : supabase.from('udhaar').insert(row)

    const { error: dbErr } = await req
    setBusy(false)

    if (dbErr) return setError(dbErr.message)
    setForm(makeEmpty())
    setEditingId(null)
    load()
  }

  async function toggleSettled(item) {
    if (!item.is_settled) {
      setSettlingItem(item)
      setSettleMode('Online')
      setInfo('')
      setError('')
      return
    }

    setBusy(true)
    setError('')
    setInfo('')

    if (item.settled_expense_id) {
      await supabase.from('expenses').delete().eq('id', item.settled_expense_id)
    } else if (item.settled_income_id) {
      await supabase.from('incomes').delete().eq('id', item.settled_income_id)
    } else if (item.direction === 'taken') {
      await supabase
        .from('expenses')
        .delete()
        .eq('title', `Len-Den Settled (Paid to ${item.person_name})`)
        .eq('amount', Number(item.amount))
    } else {
      await supabase
        .from('incomes')
        .delete()
        .eq('title', `Len-Den Settled (From ${item.person_name})`)
        .eq('amount', Number(item.amount))
    }

    const { error: dbErr } = await supabase
      .from('udhaar')
      .update({
        is_settled: false,
        settled_expense_id: null,
        settled_income_id: null,
      })
      .eq('id', item.id)

    setBusy(false)
    if (dbErr) return setError(dbErr.message)
    setInfo('Len-Den reopened and its settlement transaction was removed.')
    load()
  }

  async function confirmSettle(e) {
    e.preventDefault()
    if (!settlingItem) return
    setBusy(true)
    setError('')
    setInfo('')

    const today = todayISO()
    let settledExpenseId = null
    let settledIncomeId = null

    if (settlingItem.direction === 'taken') {
      const { data: expData, error: expErr } = await supabase
        .from('expenses')
        .insert({
          title: `Len-Den Settled (Paid to ${settlingItem.person_name})`,
          amount: Number(settlingItem.amount),
          category: 'Other',
          type: 'need',
          payment_mode: settleMode,
          spent_on: today,
          notes: settlingItem.notes ? `Settled: ${settlingItem.notes}` : 'Len-Den settlement',
        })
        .select('id')
        .single()

      if (expErr) {
        setBusy(false)
        return setError(expErr.message)
      }
      settledExpenseId = expData?.id || null
    } else {
      const { data: incData, error: incErr } = await supabase
        .from('incomes')
        .insert({
          title: `Len-Den Settled (From ${settlingItem.person_name})`,
          amount: Number(settlingItem.amount),
          category: 'Other',
          payment_mode: settleMode,
          received_on: today,
          notes: settlingItem.notes ? `Settled: ${settlingItem.notes}` : 'Len-Den settlement',
        })
        .select('id')
        .single()

      if (incErr) {
        setBusy(false)
        return setError(incErr.message)
      }
      settledIncomeId = incData?.id || null
    }

    const { error: udhErr } = await supabase
      .from('udhaar')
      .update({
        is_settled: true,
        settled_expense_id: settledExpenseId,
        settled_income_id: settledIncomeId,
      })
      .eq('id', settlingItem.id)

    setBusy(false)
    if (udhErr) return setError(udhErr.message)

    setInfo(
      settlingItem.direction === 'taken'
        ? `Settled in ${settleMode} & added to Expenses/Transactions!`
        : `Settled in ${settleMode} & added to Income!`
    )
    setSettlingItem(null)
    load()
  }

  async function remove(id) {
    if (!window.confirm('Delete this record?')) return
    const { error: dbErr } = await supabase.from('udhaar').delete().eq('id', id)
    if (dbErr) return setError(dbErr.message)
    load()
  }

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      person_name: item.person_name || '',
      amount: item.amount ?? '',
      direction: item.direction || 'given',
      txn_date: item.txn_date || todayISO(),
      due_date: item.due_date || '',
      notes: item.notes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const pendingGiven = totalAmount(items.filter((i) => !i.is_settled && i.direction === 'given'))
  const pendingTaken = totalAmount(items.filter((i) => !i.is_settled && i.direction === 'taken'))
  const netUdhaar = pendingGiven - pendingTaken

  const filtered = items.filter((i) => {
    if (filter === 'pending' && i.is_settled) return false
    if (filter === 'settled' && !i.is_settled) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      (i.person_name || '').toLowerCase().includes(q) ||
      (i.notes || '').toLowerCase().includes(q) ||
      (i.direction || '').toLowerCase().includes(q) ||
      (i.txn_date || '').toLowerCase().includes(q) ||
      String(i.amount ?? '').includes(q)
    )
  })

  return (
    <>
      <div className="stats">
        <div className="card stat">
          <small>Paise Diye (Lena Hai)</small>
          <h2 className="text-success">{inr(pendingGiven)}</h2>
        </div>
        <div className="card stat">
          <small>Paise Liye (Dena Hai)</small>
          <h2 className="text-danger">{inr(pendingTaken)}</h2>
        </div>
        <div className="card stat">
          <small>Net Len-Den Balance</small>
          <h2 className={netUdhaar < 0 ? 'text-danger' : 'text-success'}>{inr(netUdhaar)}</h2>
        </div>
      </div>

      <form className="card form" onSubmit={handleSubmit}>
        <div className="card-head">
          <h3>{editingId ? 'Edit Len-Den Entry' : 'Add Len-Den (Udhaar)'}</h3>
          {editingId && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => {
                setEditingId(null)
                setForm(makeEmpty())
              }}
            >
              Cancel
            </button>
          )}
        </div>
        <div className="form-grid">
          <input
            placeholder="Person Name (e.g. Rahul, Amit)"
            value={form.person_name}
            onChange={(e) => setField('person_name', e.target.value)}
            required
          />
          <select value={form.direction} onChange={(e) => setField('direction', e.target.value)}>
            <option value="given">Paise Diye (Given / Lena Hai)</option>
            <option value="taken">Paise Liye (Taken / Dena Hai)</option>
          </select>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Amount (INR)"
            value={form.amount}
            onChange={(e) => setField('amount', e.target.value)}
            required
          />
          <input
            type="date"
            title="Transaction Date"
            value={form.txn_date}
            onChange={(e) => setField('txn_date', e.target.value)}
            required
          />
          <input
            type="date"
            title="Due Date (optional)"
            value={form.due_date}
            onChange={(e) => setField('due_date', e.target.value)}
          />
          <input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setField('notes', e.target.value)}
          />
        </div>
        <button type="submit" disabled={busy}>
          {busy ? 'Saving...' : editingId ? 'Update Entry' : 'Add Entry'}
        </button>
        {info && <p className="success-msg">{info}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      {settlingItem && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettlingItem(null)
          }}
        >
          <form className="card modal-card form" onSubmit={confirmSettle}>
            <h3>
              Settle Len-Den with {settlingItem.person_name} ({inr(settlingItem.amount)})
            </h3>
            <p className="muted" style={{ margin: 0 }}>
              {settlingItem.direction === 'taken'
                ? 'Select Cash or Online — this will be automatically added to Expenses / Transactions.'
                : 'Select Cash or Online — this will be automatically added to Income.'}
            </p>
            <div className="form" style={{ gap: '8px' }}>
              <span className="stat-label">Payment Mode</span>
              <div className="mode-box-grid">
                {['Cash', 'Online', 'Card'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`mode-box ${settleMode === mode ? 'active' : ''}`}
                    onClick={() => setSettleMode(mode)}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-extras" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSettlingItem(null)}
              >
                Cancel
              </button>
              <button type="submit" disabled={busy}>
                {busy ? 'Settling...' : 'Confirm Settle'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-toolbar">
          <input
            className="search-input"
            placeholder="Search person or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="pending">Pending Only</option>
            <option value="settled">Settled Only</option>
          </select>
        </div>

        {loading ? (
          <p className="muted">Loading len-den records...</p>
        ) : filtered.length === 0 ? (
          <p className="muted">No records found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Person</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>{item.txn_date}</td>
                    <td>
                      <div>{item.person_name}</div>
                      {item.notes && <small className="muted">{item.notes}</small>}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          item.direction === 'given' ? 'pill-need' : 'pill-want'
                        }`}
                      >
                        {item.direction === 'given' ? 'Paise Diye' : 'Paise Liye'}
                      </span>
                    </td>
                    <td>{inr(item.amount)}</td>
                    <td>{item.due_date || '-'}</td>
                    <td>
                      <span className={`badge ${item.is_settled ? 'badge-green' : 'badge-amber'}`}>
                        {item.is_settled ? 'Settled' : 'Pending'}
                      </span>
                    </td>
                    <td className="actions-cell">
                      <button
                        type="button"
                        className="btn-sm"
                        onClick={() => toggleSettled(item)}
                      >
                        {item.is_settled ? 'Reopen' : 'Mark Settled'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="danger btn-sm"
                        onClick={() => remove(item.id)}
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
      </div>
    </>
  )
}
