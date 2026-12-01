import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { currentMonth, exportExpensesCsv, monthRange } from '../utils/calc'

export default function Settings({ session, profile }) {
  const [displayName, setDisplayName] = useState('')
  const [mobileNo, setMobileNo] = useState('')
  const [deleteMonth, setDeleteMonth] = useState(currentMonth())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || '')
      setMobileNo(profile.mobile_no || '')
    }
  }, [profile])

  async function saveProfile(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    setError('')

    const { error: dbErr } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        mobile_no: mobileNo.trim() || null,
      })
      .eq('id', session.user.id)

    setBusy(false)
    if (dbErr) return setError(dbErr.message)
    setMsg('Profile updated successfully!')
  }

  async function downloadBackup() {
    const { data, error: dbErr } = await supabase
      .from('expenses')
      .select('*')
      .order('spent_on', { ascending: false })
    if (dbErr) return setError(dbErr.message)
    exportExpensesCsv(data || [], 'all-expenses-backup.csv')
  }

  async function deleteMonthData() {
    if (
      !window.confirm(
        `Are you sure you want to delete ALL your expenses, income, and len-den entries for ${deleteMonth}?`
      )
    ) {
      return
    }

    setBusy(true)
    setMsg('')
    setError('')
    const { start, next } = monthRange(deleteMonth)
    const uid = session.user.id

    const [eRes, iRes, uRes] = await Promise.all([
      supabase.from('expenses').delete().eq('user_id', uid).gte('spent_on', start).lt('spent_on', next),
      supabase.from('incomes').delete().eq('user_id', uid).gte('received_on', start).lt('received_on', next),
      supabase.from('udhaar').delete().eq('user_id', uid).gte('txn_date', start).lt('txn_date', next),
    ])

    setBusy(false)
    const err = eRes.error || iRes.error || uRes.error
    if (err) return setError(err.message)
    setMsg(`All data for ${deleteMonth} has been deleted.`)
  }

  async function deleteAllData() {
    const confirmText = window.prompt(
      'This will permanently delete ALL your expenses, income, budgets, and len-den records. Type DELETE to confirm:'
    )
    if (confirmText !== 'DELETE') return

    setBusy(true)
    setMsg('')
    setError('')
    const uid = session.user.id

    const [eRes, iRes, bRes, uRes] = await Promise.all([
      supabase.from('expenses').delete().eq('user_id', uid),
      supabase.from('incomes').delete().eq('user_id', uid),
      supabase.from('budgets').delete().eq('user_id', uid),
      supabase.from('udhaar').delete().eq('user_id', uid),
    ])

    setBusy(false)
    const err = eRes.error || iRes.error || bRes.error || uRes.error
    if (err) return setError(err.message)
    setMsg('All your financial data has been deleted.')
  }

  return (
    <>
      <div className="page-header">
        <h2>Settings</h2>
      </div>

      <form className="card form" onSubmit={saveProfile}>
        <h3>Profile Settings</h3>
        <div className="form-grid">
          <input value={session?.user?.email || ''} disabled title="Email" />
          <input
            placeholder="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
          <input
            type="tel"
            placeholder="Mobile Number"
            value={mobileNo}
            onChange={(e) => setMobileNo(e.target.value)}
          />
        </div>
        <button type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Save Profile'}
        </button>
        {msg && <p className="success-msg">{msg}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <div className="card">
        <h3>Data &amp; Backup</h3>
        <p className="muted">Download all your recorded expenses as a CSV file for offline backup.</p>
        <button type="button" className="btn-secondary" onClick={downloadBackup}>
          Download Full CSV Backup
        </button>
      </div>

      <div className="card warn">
        <h3>Delete Data</h3>
        <p className="muted">
          Delete only a specific month&apos;s entries or clear all data for your profile. This cannot be undone.
        </p>

        <div className="form-extras" style={{ marginBottom: '12px' }}>
          <label className="inline-label">
            Select Month:
            <input
              type="month"
              value={deleteMonth}
              onChange={(e) => setDeleteMonth(e.target.value)}
            />
          </label>
          <button type="button" className="danger" disabled={busy} onClick={deleteMonthData}>
            Delete This Month Data
          </button>
        </div>

        <button type="button" className="danger" disabled={busy} onClick={deleteAllData}>
          Delete All Data
        </button>
      </div>
    </>
  )
}
