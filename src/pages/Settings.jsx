import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { exportExpensesCsv } from '../utils/calc'

export default function Settings({ session, profile }) {
  const [displayName, setDisplayName] = useState('')
  const [mobileNo, setMobileNo] = useState('')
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
    </>
  )
}
