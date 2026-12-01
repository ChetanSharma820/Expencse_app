import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import { inr } from '../utils/calc'

const COLORS = ['#2563EB', '#16A34A', '#7C3AED', '#F59E0B', '#DC2626', '#0891B2', '#64748B']

export default function Charts({ categoryData, seriesData = [] }) {
  return (
    <>
      <div className="charts-grid">
        <div className="card">
          <h3>Monthly Income vs Expense</h3>
          {seriesData.length === 0 ? (
            <p className="muted">Not enough historical data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={seriesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(val) => inr(val)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expense" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h3>Category-wise Expense</h3>
          {categoryData.length === 0 ? (
            <p className="muted">No expenses recorded for this month yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                  label={({ name, percent }) => `${name} (${Math.round(percent * 100)}%)`}
                >
                  {categoryData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => inr(val)} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card">
        <h3>Monthly Savings Trend</h3>
        {seriesData.length === 0 ? (
          <p className="muted">Not enough historical data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={seriesData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(val) => inr(val)} />
              <Line
                type="monotone"
                dataKey="savings"
                name="Net Savings"
                stroke="#2563EB"
                strokeWidth={2.5}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </>
  )
}
