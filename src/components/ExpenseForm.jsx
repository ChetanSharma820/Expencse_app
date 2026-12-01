import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { CATEGORIES, TYPES, todayISO } from '../utils/calc'

const makeEmpty = () => ({
  title: '',
  amount: '',
  category: 'Food',
  type: 'need',
  payment_mode: 'Online',
  is_recurring: false,
  last_used_on: '',
  spent_on: todayISO(),
  notes: '',
})

export default function ExpenseForm({ onSaved, editing, onCancelEdit }) {
  const [form, setForm] = useState(makeEmpty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (editing) {
      setForm({
        title: editing.title || '',
        amount: editing.amount ?? '',
        category: editing.category || 'Food',
        type: editing.type || 'need',
        payment_mode: editing.payment_mode || 'Online',
        is_recurring: Boolean(editing.is_recurring),
        last_used_on: editing.last_used_on || '',
        spent_on: editing.spent_on || todayISO(),
        notes: editing.notes || '',
      })
    } else {
      setForm(makeEmpty())
    }
    setError('')
  }, [editing])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)

    const row = {
      title: form.title.trim(),
      amount: Number(form.amount),
      category: form.category,
      type: form.type,
      payment_mode: form.payment_mode || 'Online',
      is_recurring: form.is_recurring,
      last_used_on: form.is_recurring && form.last_used_on ? form.last_used_on : null,
      spent_on: form.spent_on,
      notes: form.notes.trim() || null,
    }

    const req = editing
      ? supabase.from('expenses').update(row).eq('id', editing.id)
      : supabase.from('expenses').insert(row)

    const { error: dbError } = await req
    setBusy(false)

    if (dbError) return setError(dbError.message)

    setForm(makeEmpty())
    if (editing && onCancelEdit) onCancelEdit()
    onSaved()
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <div className="card-head">
        <h3>{editing ? 'Edit Expense' : 'Add Expense'}</h3>
        {editing && (
          <button type="button" className="btn-secondary btn-sm" onClick={onCancelEdit}>
            Cancel
          </button>
        )}
      </div>

      <div className="form-grid">
        <input
          placeholder="Title (e.g. Netflix, Groceries)"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          required
        />
        <input
          type="number"
          step="0.01"
          min="0"
          placeholder="Amount (INR)"
          value={form.amount}
          onChange={(e) => set('amount', e.target.value)}
          required
        />
        <select value={form.category} onChange={(e) => set('category', e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={form.type} onChange={(e) => set('type', e.target.value)}>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={form.payment_mode} onChange={(e) => set('payment_mode', e.target.value)}>
          <option value="Online">Online</option>
          <option value="Cash">Cash</option>
        </select>
        <input
          type="date"
          value={form.spent_on}
          onChange={(e) => set('spent_on', e.target.value)}
          required
        />
        <input
          placeholder="Notes (optional)"
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
        />
      </div>

      <div className="form-extras">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={form.is_recurring}
            onChange={(e) => set('is_recurring', e.target.checked)}
          />
          Recurring (monthly subscription / bill)
        </label>

        {form.is_recurring && (
          <label className="inline-label">
            Last used on:
            <input
              type="date"
              value={form.last_used_on}
              onChange={(e) => set('last_used_on', e.target.value)}
            />
          </label>
        )}
      </div>

      <button type="submit" disabled={busy}>
        {busy ? 'Saving...' : editing ? 'Update Expense' : 'Add Expense'}
      </button>

      {error && <p className="error">{error}</p>}
    </form>
  )
}
