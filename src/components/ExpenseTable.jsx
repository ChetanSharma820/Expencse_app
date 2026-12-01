import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { inr, totalAmount, todayISO, exportExpensesCsv } from '../utils/calc'

export default function ExpenseTable({ expenses, onChange, onEdit, month }) {
  const [search, setSearch] = useState('')

  const filtered = expenses.filter((e) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      (e.title || '').toLowerCase().includes(q) ||
      (e.category || '').toLowerCase().includes(q) ||
      (e.notes || '').toLowerCase().includes(q)
    )
  })

  async function remove(id) {
    if (!window.confirm('Delete this expense?')) return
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
          placeholder="Search title, category, or notes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
        <p className="muted">No expenses found for this selection.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Category</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Last Used</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td>{e.spent_on}</td>
                  <td>
                    <div>{e.title}</div>
                    {e.notes && <small className="muted">{e.notes}</small>}
                  </td>
                  <td>{e.category}</td>
                  <td>
                    <span className={`pill pill-${e.type || 'need'}`}>{e.type || '-'}</span>
                  </td>
                  <td>{inr(e.amount)}</td>
                  <td>{e.is_recurring ? e.last_used_on || 'Not set' : '-'}</td>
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
                  <b>Total ({filtered.length} items)</b>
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
