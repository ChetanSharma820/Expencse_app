import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { CATEGORIES, inr, totalAmount, todayISO, exportExpensesCsv } from '../utils/calc'

export default function ExpenseTable({ expenses, onChange, onEdit, month, externalSearch = '' }) {
  const [search, setSearch] = useState(externalSearch)
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [sortBy, setSortBy] = useState('date_desc')

  useEffect(() => {
    setSearch(externalSearch)
  }, [externalSearch])

  const filtered = expenses
    .filter((e) => {
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false
      const q = search.trim().toLowerCase()
      if (!q) return true
      return (
        (e.title || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q) ||
        (e.payment_mode || 'online').toLowerCase().includes(q) ||
        (e.type || '').toLowerCase().includes(q) ||
        (e.spent_on || '').toLowerCase().includes(q) ||
        String(e.amount ?? '').includes(q)
      )
    })
    .sort((a, b) => {
      if (sortBy === 'date_asc') return (a.spent_on || '').localeCompare(b.spent_on || '')
      if (sortBy === 'amount_desc') return Number(b.amount) - Number(a.amount)
      if (sortBy === 'amount_asc') return Number(a.amount) - Number(b.amount)
      return (b.spent_on || '').localeCompare(a.spent_on || '')
    })

  async function remove(id) {
    if (!window.confirm('Delete this transaction?')) return
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (error) return alert(error.message)
    onChange()
  }

  async function markUsed(id) {
    const { error } = await supabase
      .from('expenses')
      .update({ last_used_on: todayISO() })
      .eq('id', id)
    if (error) return alert(error.message)
    onChange()
  }

  return (
    <div>
      <div className="table-toolbar">
        <input
          className="search-input"
          placeholder="Search description, category, or notes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="date_desc">Newest First</option>
          <option value="date_asc">Oldest First</option>
          <option value="amount_desc">Amount: High to Low</option>
          <option value="amount_asc">Amount: Low to High</option>
        </select>
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={filtered.length === 0}
          onClick={() => exportExpensesCsv(filtered, `expenses-${month || 'all'}.csv`)}
        >
          Export CSV
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="muted">No transactions found for this selection.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Payment Method</th>
                <th>Amount</th>
                <th>Type</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td>{e.spent_on}</td>
                  <td>
                    <div>
                      <b>{e.title}</b>
                    </div>
                    {e.notes && <small className="muted">{e.notes}</small>}
                  </td>
                  <td>{e.category}</td>
                  <td>
                    <span className={`badge ${e.payment_mode === 'Cash' ? 'badge-amber' : 'badge-green'}`}>
                      {e.payment_mode || 'Online'}
                    </span>
                  </td>
                  <td className="text-danger">-{inr(e.amount)}</td>
                  <td>
                    <span className={`pill pill-${e.type || 'need'}`}>{e.type || 'need'}</span>
                  </td>
                  <td className="actions-cell">
                    {e.is_recurring && (
                      <button type="button" className="btn-sm" onClick={() => markUsed(e.id)}>
                        Used today
                      </button>
                    )}
                    {onEdit && (
                      <button type="button" className="btn-secondary btn-sm" onClick={() => onEdit(e)}>
                        Edit
                      </button>
                    )}
                    <button type="button" className="danger btn-sm" onClick={() => remove(e.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="4">
                  <b>
                    Total ({filtered.length} transactions) — Cash:{' '}
                    {inr(totalAmount(filtered.filter((e) => e.payment_mode === 'Cash')))} | Online:{' '}
                    {inr(totalAmount(filtered.filter((e) => (e.payment_mode || 'Online') === 'Online')))}
                  </b>
                </td>
                <td colSpan="3">
                  <b>{inr(totalAmount(filtered))}</b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
