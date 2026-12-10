export const CATEGORIES = [
  'Food',
  'Rent',
  'Transport',
  'Entertainment',
  'Health',
  'Subscriptions',
  'Other',
]

export const TYPES = ['need', 'want', 'subscription']

export const PAYMENT_METHODS = ['UPI', 'Card', 'Cash', 'Bank Transfer']

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investment',
  'Gift',
  'Other',
]

export function buildMonthCalendar(ym) {
  const [y, m] = ym.split('-').map(Number)
  const firstDay = new Date(y, m - 1, 1).getDay() // 0 = Sun
  const daysInMonth = new Date(y, m, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${ym}-${String(d).padStart(2, '0')}`)
  }
  return cells
}

export const inr = (n) => '\u20B9' + Number(n || 0).toLocaleString('en-IN')

export function todayISO() {
  return new Date().toLocaleDateString('en-CA')
}

export function currentMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number)
  const start = `${ym}-01`
  const next =
    m === 12
      ? `${y + 1}-01-01`
      : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { start, next }
}

export function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

export function pctChange(curr, prev) {
  if (!prev) return curr > 0 ? 100 : 0
  return Math.round(((curr - prev) / prev) * 100)
}

export function nextBillingDate(spentOn) {
  if (!spentOn) return '-'
  const [y, m, d] = spentOn.split('-').map(Number)
  const dt = new Date(y, m, d)
  return dt.toLocaleDateString('en-CA')
}

export function monthlyIncomeExpenseSeries(incomes, expenses, ym) {
  const [y, m] = ym.split('-').map(Number)
  const months = []
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(y, m - 1 - i, 1)
    months.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`)
  }
  const incMap = {}
  const expMap = {}
  incomes.forEach((r) => {
    const k = (r.received_on || '').slice(0, 7)
    if (k) incMap[k] = (incMap[k] || 0) + Number(r.amount || 0)
  })
  expenses.forEach((r) => {
    const k = (r.spent_on || '').slice(0, 7)
    if (k) expMap[k] = (expMap[k] || 0) + Number(r.amount || 0)
  })
  return months.map((month) => {
    const income = incMap[month] || 0
    const expense = expMap[month] || 0
    return { month, income, expense, savings: income - expense }
  })
}

export function remainingDaysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number)
  const totalDays = new Date(y, m, 0).getDate()
  const curr = currentMonth()
  if (ym < curr) return 0
  if (ym > curr) return totalDays
  const todayDate = new Date().getDate()
  return Math.max(1, totalDays - todayDate + 1)
}

export function sixMonthsStart(ym) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 6, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export function totalAmount(list) {
  return list.reduce((sum, e) => sum + Number(e.amount || 0), 0)
}

export function calcModeBalances(incomes = [], expenses = [], transfers = []) {
  const cashIncome = totalAmount(incomes.filter((i) => i.payment_mode === 'Cash'))
  const onlineIncome = totalAmount(incomes.filter((i) => (i.payment_mode || 'Online') === 'Online'))
  const cashExpense = totalAmount(expenses.filter((e) => e.payment_mode === 'Cash'))
  const onlineExpense = totalAmount(expenses.filter((e) => (e.payment_mode || 'Online') === 'Online'))
  const onlineToCash = totalAmount(transfers.filter((t) => t.direction === 'online_to_cash'))
  const cashToOnline = totalAmount(transfers.filter((t) => t.direction === 'cash_to_online'))

  const cashBalance = cashIncome - cashExpense + onlineToCash - cashToOnline
  const onlineBalance = onlineIncome - onlineExpense - onlineToCash + cashToOnline

  return {
    cashIncome,
    onlineIncome,
    cashExpense,
    onlineExpense,
    onlineToCash,
    cashToOnline,
    cashBalance,
    onlineBalance,
    totalRemaining: cashBalance + onlineBalance,
  }
}

export function byCategory(expenses) {
  const map = {}
  expenses.forEach((e) => {
    map[e.category] = (map[e.category] || 0) + Number(e.amount || 0)
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
}

export function byMonth(expenses) {
  const map = {}
  expenses.forEach((e) => {
    const ym = (e.spent_on || '').slice(0, 7)
    if (!ym) return
    map[ym] = (map[ym] || 0) + Number(e.amount || 0)
  })
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, total]) => ({ month, total }))
}

export function budgetStatus(expenses, budgets) {
  const spent = Object.fromEntries(byCategory(expenses).map((c) => [c.name, c.value]))
  return budgets.map((b) => {
    const s = spent[b.category] || 0
    const limit = Number(b.monthly_limit || 0)
    const pct = limit === 0 ? 0 : Math.round((s / limit) * 100)
    return { ...b, spent: s, limit, pct, over: s > limit, near: pct >= 80 && s <= limit }
  })
}

export function daysSince(dateStr) {
  if (!dateStr) return 0
  const [y, m, d] = dateStr.split('-').map(Number)
  const then = new Date(y, m - 1, d).getTime()
  const now = new Date()
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.max(0, Math.floor((todayMidnight - then) / 86400000))
}

export function latestByTitle(list) {
  const map = {}
  list.forEach((e) => {
    const key = (e.title || '').trim().toLowerCase()
    if (!map[key] || e.spent_on > map[key].spent_on) {
      map[key] = e
    }
  })
  return Object.values(map)
}

export function findUnused(list, thresholdDays = 30) {
  return list
    .filter((e) => e.is_recurring && e.last_used_on && daysSince(e.last_used_on) > thresholdDays)
    .map((e) => ({ ...e, unusedDays: daysSince(e.last_used_on) }))
    .sort((a, b) => b.unusedDays - a.unusedDays)
}

export function typeShare(expenses) {
  const total = totalAmount(expenses)
  const pct = (t) =>
    total === 0
      ? 0
      : Math.round((totalAmount(expenses.filter((e) => e.type === t)) / total) * 100)
  return {
    need: pct('need'),
    want: pct('want'),
    subscription: pct('subscription'),
  }
}

export function exportExpensesCsv(expenses, filename = 'expenses.csv') {
  const headers = ['spent_on', 'title', 'category', 'type', 'payment_mode', 'amount', 'is_recurring', 'last_used_on', 'notes']
  const escape = (val) => {
    const s = val == null ? '' : String(val)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = expenses.map((e) => headers.map((h) => escape(e[h])).join(','))
  const csv = [headers.join(','), ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
