import { Routes, Route, Navigate, NavLink } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { useProfile } from './hooks/useProfile'
import { supabase } from './lib/supabaseClient'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Expenses from './pages/Expenses'
import Budgets from './pages/Budgets'
import IncomeCalendar from './pages/IncomeCalendar'
import Udhaar from './pages/Udhaar'

function Layout({ children, name }) {
  return (
    <>
      <nav className="nav">
        <span className="brand">Expense Tracker</span>
        <div className="nav-links">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/expenses">Expenses</NavLink>
          <NavLink to="/income">Income &amp; Calendar</NavLink>
          <NavLink to="/udhaar">Len-Den</NavLink>
          <NavLink to="/budgets">Budgets</NavLink>
        </div>
        <div className="nav-user">
          <span className="who" title={name}>
            {name}
          </span>
          <button type="button" className="btn-sm" onClick={() => supabase.auth.signOut()}>
            Logout
          </button>
        </div>
      </nav>
      <main className="container">{children}</main>
    </>
  )
}

export default function App() {
  const { session, loading, isRecovery, clearRecovery } = useAuth()
  const profile = useProfile(session)

  if (loading) return <p className="center">Loading...</p>
  if (!session || isRecovery) {
    return (
      <Login
        initialMode={isRecovery ? 'new_password' : 'login'}
        onPasswordUpdated={clearRecovery}
      />
    )
  }

  const displayName = profile?.display_name || session.user.email

  return (
    <Layout name={displayName}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/income" element={<IncomeCalendar />} />
        <Route path="/udhaar" element={<Udhaar />} />
        <Route path="/budgets" element={<Budgets />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
