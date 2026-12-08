import { useState } from 'react'
import { Routes, Route, Navigate, NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  HandCoins,
  Target,
  CreditCard,
  Repeat,
  BarChart3,
  Settings as SettingsIcon,
  Bell,
  Search,
  Menu,
  LogOut,
  X,
} from 'lucide-react'
import { useAuth } from './hooks/useAuth'
import { useProfile } from './hooks/useProfile'
import { useIdleLogout } from './hooks/useIdleLogout'
import { supabase } from './lib/supabaseClient'
import { currentMonth } from './utils/calc'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Expenses from './pages/Expenses'
import IncomeCalendar from './pages/IncomeCalendar'
import Udhaar from './pages/Udhaar'
import Budgets from './pages/Budgets'
import Subscriptions from './pages/Subscriptions'
import Recurring from './pages/Recurring'
import Analytics from './pages/Analytics'
import Settings from './pages/Settings'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/expenses', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/income', label: 'Income', icon: Wallet },
  { to: '/udhaar', label: 'Len-Den', icon: HandCoins },
  { to: '/budgets', label: 'Budgets', icon: Target },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/recurring', label: 'Recurring Expenses', icon: Repeat },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function Layout({
  children,
  name,
  selectedMonth,
  onMonthChange,
  search,
  onSearchChange,
  alerts = [],
  onLogout,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)

  const initials = (name || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="My Expense Manager" className="sidebar-logo-img" />
          <button
            type="button"
            className="menu-toggle"
            style={{ marginLeft: 'auto' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-logout"
            onClick={onLogout}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-greeting">
              <h1>Good Morning!</h1>
              <p>Welcome back, {name}</p>
            </div>
          </div>

          <div className="topbar-right">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              aria-label="Select month and year"
            />

            <div className="topbar-search">
              <Search size={15} />
              <input
                type="search"
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>

            <div className="notif-wrap">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {alerts.length > 0 && <span className="notif-dot" />}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <h4>Notifications</h4>
                  {alerts.length === 0 ? (
                    <p className="muted">All budgets are within safe limits.</p>
                  ) : (
                    alerts.map((a) => (
                      <div key={a.id} className="notif-item">
                        <b>{a.category}</b>: {a.pct}% of budget used ({a.pct > 100 ? 'Over' : 'Near limit'})
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="user-pill" title={name}>
              <div className="avatar">{initials}</div>
              <span className="user-name">{name}</span>
            </div>
          </div>
        </header>

        <main className="container">{children}</main>
      </div>
    </div>
  )
}

export default function App() {
  const { session, loading, isRecovery, clearRecovery, logout } = useAuth()
  const profile = useProfile(session)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')
  const [alerts, setAlerts] = useState([])
  const [idleNotice, setIdleNotice] = useState('')

  useIdleLogout(Boolean(session && !isRecovery), async () => {
    await logout()
    setIdleNotice('You were automatically logged out after 2 minutes of inactivity.')
  })

  if (loading) return <p className="center">Loading...</p>
  if (!session || isRecovery) {
    return (
      <Login
        initialMode={isRecovery ? 'new_password' : 'login'}
        initialNotice={idleNotice}
        onClearNotice={() => setIdleNotice('')}
        onPasswordUpdated={clearRecovery}
      />
    )
  }

  const displayName = profile?.display_name || session.user.email

  return (
    <Layout
      name={displayName}
      selectedMonth={selectedMonth}
      onMonthChange={setSelectedMonth}
      search={search}
      onSearchChange={setSearch}
      alerts={alerts}
      onLogout={logout}
    >
      <Routes>
        <Route
          path="/"
          element={
            <Dashboard
              selectedMonth={selectedMonth}
              globalSearch={search}
              onAlertsChange={setAlerts}
            />
          }
        />
        <Route path="/expenses" element={<Expenses globalSearch={search} />} />
        <Route path="/income" element={<IncomeCalendar globalSearch={search} />} />
        <Route path="/udhaar" element={<Udhaar globalSearch={search} />} />
        <Route path="/budgets" element={<Budgets />} />
        <Route path="/subscriptions" element={<Subscriptions globalSearch={search} />} />
        <Route path="/recurring" element={<Recurring globalSearch={search} />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/settings" element={<Settings session={session} profile={profile} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
