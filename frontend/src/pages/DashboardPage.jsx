import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Users,
  UserCheck,
  Calendar,
  Clock,
  DollarSign,
  TrendingUp,
  TrendingDown,
  MapPin,
  FileText,
  Play,
  ArrowRight,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosInstance';
import { cn } from '../lib/utils';

// ── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="card">
      <div className="flex items-start justify-between mb-4">
        <div className="skeleton w-11 h-11" />
        <div className="skeleton w-16 h-5" />
      </div>
      <div className="skeleton w-20 h-8 mb-2" />
      <div className="skeleton w-28 h-4" />
    </div>
  );
}

// ── Metric Card ───────────────────────────────────────────────────────────────
function MetricCard({ icon: Icon, label, value, trend, trendValue, iconBg, delay = 0 }) {
  const isPositive = trend === 'up';
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.25 }}
      className="card"
      style={{ cursor: 'default' }}
    >
      <div className="flex items-start justify-between mb-4">
        <div
          className="w-10 h-10 flex items-center justify-center shrink-0"
          style={{ backgroundColor: iconBg || '#0f62fe' }}
        >
          <Icon size={18} color="#ffffff" />
        </div>
        {trendValue !== undefined && (
          <div
            className="flex items-center gap-1 text-xs font-medium px-2 py-0.5"
            style={{
              backgroundColor: isPositive ? '#defbe6' : '#fff1f1',
              color: isPositive ? '#044317' : '#750e13',
            }}
          >
            {isPositive ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            {trendValue}
          </div>
        )}
      </div>
      <p className="text-2xl font-semibold tabular-nums mb-1" style={{ color: '#161616' }}>
        {value ?? '—'}
      </p>
      <p className="text-sm" style={{ color: '#525252' }}>{label}</p>
    </motion.div>
  );
}

// ── Custom Tooltip ────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label, prefix = '', suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ backgroundColor: '#161616', color: '#ffffff', padding: '8px 12px', fontSize: '0.75rem' }}>
      <p style={{ color: '#8c8c8c', marginBottom: 4 }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ fontWeight: 600 }}>
          {prefix}
          {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
          {suffix}
        </p>
      ))}
    </div>
  );
}

// ── Quick Action ──────────────────────────────────────────────────────────────
function QuickAction({ icon: Icon, label, desc, iconBg, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 p-3 w-full text-left transition-colors duration-100"
      style={{ borderBottom: '1px solid #e0e0e0' }}
      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f4f4f4')}
      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
    >
      <div
        className="w-8 h-8 flex items-center justify-center shrink-0"
        style={{ backgroundColor: iconBg || '#0f62fe' }}
      >
        <Icon size={15} color="#ffffff" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium" style={{ color: '#161616' }}>{label}</p>
        <p className="text-xs truncate" style={{ color: '#8c8c8c' }}>{desc}</p>
      </div>
      <ArrowRight size={14} style={{ color: '#8c8c8c', flexShrink: 0 }} />
    </button>
  );
}

// ── Chart Colors — Carbon semantic palette ────────────────────────────────────
const PIE_COLORS = ['#0f62fe', '#24a148', '#f1c21b', '#da1e28'];

// ── Sample data (replace with real API data in production) ────────────────────
const PAYROLL_TREND = [
  { month: 'Jan', amount: 420000 },
  { month: 'Feb', amount: 445000 },
  { month: 'Mar', amount: 432000 },
  { month: 'Apr', amount: 465000 },
  { month: 'May', amount: 478000 },
  { month: 'Jun', amount: 490000 },
  { month: 'Jul', amount: 485000 },
  { month: 'Aug', amount: 502000 },
  { month: 'Sep', amount: 515000 },
  { month: 'Oct', amount: 498000 },
  { month: 'Nov', amount: 532000 },
  { month: 'Dec', amount: 548000 },
];

const DEPT_DATA = [
  { dept: 'Eng', count: 24 },
  { dept: 'HR', count: 8 },
  { dept: 'Finance', count: 12 },
  { dept: 'Sales', count: 18 },
  { dept: 'Ops', count: 15 },
  { dept: 'Mktg', count: 10 },
];

const LEAVE_DATA = [
  { name: 'Casual', value: 32 },
  { name: 'Sick', value: 18 },
  { name: 'Earned', value: 45 },
  { name: 'LOP', value: 5 },
];

// ── Page ──────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { isHR, isAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/company/stats')
      .then((res) => setStats(res.data?.data ?? res.data))
      .catch(() => {
        // Fallback demo stats
        setStats({
          total_employees: 87,
          present_today: 74,
          on_leave: 6,
          pending_approvals: 4,
          monthly_payroll: 548000,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const metrics = [
    {
      icon: Users,
      label: 'Total Employees',
      value: stats?.total_employees,
      trend: 'up',
      trendValue: '+3 this month',
      iconBg: '#0f62fe',
    },
    {
      icon: UserCheck,
      label: 'Present Today',
      value: stats?.present_today,
      trend: 'up',
      trendValue: '85% rate',
      iconBg: '#24a148',
    },
    {
      icon: Calendar,
      label: 'On Leave',
      value: stats?.on_leave,
      trend: 'down',
      trendValue: '-2 vs yesterday',
      iconBg: '#f1c21b',
    },
    {
      icon: Clock,
      label: 'Pending Approvals',
      value: stats?.pending_approvals,
      trend: 'up',
      trendValue: 'Needs review',
      iconBg: '#da1e28',
    },
    {
      icon: DollarSign,
      label: 'Monthly Payroll',
      value: stats?.monthly_payroll
        ? `₹${(stats.monthly_payroll / 1000).toFixed(0)}K`
        : '₹548K',
      trend: 'up',
      trendValue: '+3.0%',
      iconBg: '#6929c4',
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Metric Cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
          : metrics.map((m, i) => (
              <MetricCard key={m.label} {...m} delay={i * 0.07} />
            ))}
      </div>

      {/* ── Charts Row ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Payroll Trend — Area Chart */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.25 }}
          className="card xl:col-span-2"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: '#161616' }}>Payroll Trend</h3>
              <p className="text-xs mt-0.5" style={{ color: '#8c8c8c' }}>Monthly payroll cost (this year)</p>
            </div>
            <span className="badge badge-active">2024</span>
          </div>
          {loading ? (
            <div className="skeleton h-48 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={PAYROLL_TREND} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="payrollGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f62fe" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#0f62fe" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 2" stroke="#e0e0e0" />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#8c8c8c', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8c8c8c', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
                />
                <Tooltip
                  content={<ChartTooltip prefix="₹" />}
                  cursor={{ stroke: '#e0e0e0', strokeWidth: 1 }}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#0f62fe"
                  strokeWidth={2}
                  fill="url(#payrollGrad)"
                  dot={false}
                  activeDot={{ r: 4, fill: '#0f62fe', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        {/* Leave Utilization — Donut */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.25 }}
          className="card"
        >
          <div className="mb-5">
            <h3 className="text-sm font-semibold" style={{ color: '#161616' }}>Leave Utilization</h3>
            <p className="text-xs mt-0.5" style={{ color: '#8c8c8c' }}>By leave type (days)</p>
          </div>
          {loading ? (
            <div className="skeleton h-48 w-full" />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={LEAVE_DATA}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {LEAVE_DATA.map((_, index) => (
                      <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div style={{ backgroundColor: '#161616', color: '#ffffff', padding: '6px 10px', fontSize: '0.75rem' }}>
                          <p>{payload[0].name}: <strong>{payload[0].value} days</strong></p>
                        </div>
                      ) : null
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {LEAVE_DATA.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: PIE_COLORS[i] }} />
                    <span className="text-xs truncate" style={{ color: '#525252' }}>
                      {d.name}{' '}
                      <span style={{ color: '#161616', fontWeight: 600 }}>{d.value}d</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* ── Department + Quick Actions ───────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Department Headcount — Bar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38, duration: 0.25 }}
          className="card xl:col-span-2"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: '#161616' }}>Department Headcount</h3>
              <p className="text-xs mt-0.5" style={{ color: '#8c8c8c' }}>Employees per department</p>
            </div>
            <span className="badge badge-info">Live</span>
          </div>
          {loading ? (
            <div className="skeleton h-48 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={DEPT_DATA}
                margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
                barSize={26}
              >
                <CartesianGrid strokeDasharray="2 2" stroke="#e0e0e0" vertical={false} />
                <XAxis
                  dataKey="dept"
                  tick={{ fill: '#8c8c8c', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#8c8c8c', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<ChartTooltip suffix=" employees" />}
                  cursor={{ fill: 'rgba(15,98,254,0.06)' }}
                />
                <Bar dataKey="count" fill="#0f62fe" radius={0} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.25 }}
          className="card"
          style={{ padding: 0 }}
        >
          <h3 className="text-sm font-semibold px-4 pt-4 pb-3" style={{ color: '#161616', borderBottom: '1px solid #e0e0e0' }}>Quick Actions</h3>
          <div>
            <QuickAction
              icon={MapPin}
              label="Mark Attendance"
              desc="Record today's attendance"
              iconBg="#24a148"
              onClick={() => navigate('/attendance')}
            />
            <QuickAction
              icon={Calendar}
              label="Apply Leave"
              desc="Submit a leave request"
              iconBg="#f1c21b"
              onClick={() => navigate('/leave')}
            />
            {isHR() && (
              <>
                <QuickAction
                  icon={Play}
                  label="Run Payroll"
                  desc="Process monthly payroll"
                  iconBg="#0f62fe"
                  onClick={() => navigate('/payroll')}
                />
                <QuickAction
                  icon={Users}
                  label="Add Employee"
                  desc="Onboard a new team member"
                  iconBg="#6929c4"
                  onClick={() => navigate('/employees')}
                />
              </>
            )}
            <QuickAction
              icon={FileText}
              label="Correction Request"
              desc="Fix attendance discrepancy"
              iconBg="#da1e28"
              onClick={() => navigate('/attendance/correction')}
            />
            {isHR() && (
              <QuickAction
                icon={AlertCircle}
                label="Pending Reviews"
                desc={`${stats?.pending_approvals ?? 0} items need attention`}
                iconBg="#525252"
                onClick={() => navigate('/leave/admin')}
              />
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
