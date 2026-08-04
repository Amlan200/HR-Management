import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  FileText,
  Plus,
  HelpCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  FileCheck,
  Palmtree,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';

const STATUS_COLORS = {
  pending: 'pending',
  approved_by_manager: 'admin',
  rejected_by_manager: 'danger',
  approved: 'active',
  rejected: 'danger',
  cancelled: 'inactive',
};

const STATUS_LABELS = {
  pending: '⏳ Pending Approval',
  approved_by_manager: '✓ Manager Approved',
  rejected_by_manager: '✗ Manager Rejected',
  approved: '✅ Approved',
  rejected: '❌ Rejected',
  cancelled: '🚫 Cancelled',
};

export default function LeavePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('balance');
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [balances, setBalances] = useState([]);
  const [applications, setApplications] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [calendarData, setCalendarData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [year] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);

  // Apply form state
  const [form, setForm] = useState({
    leave_type_id: '',
    from_date: '',
    to_date: '',
    reason: '',
    is_half_day: false,
    half_day_session: 'morning',
  });
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [estimatedDays, setEstimatedDays] = useState(null);
  const fileInputRef = useRef();

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [typesRes, balRes, appRes, holRes] = await Promise.all([
        api.get('/leave/types'),
        api.get(`/leave/balances/me?year=${year}`),
        api.get(`/leave/my?year=${year}`),
        api.get(`/leave/holidays?year=${year}`),
      ]);
      setLeaveTypes(typesRes.data.data || []);
      setBalances(balRes.data.data || []);
      setApplications(appRes.data.data || []);
      setHolidays(holRes.data.data || []);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load leave profiles');
    } finally {
      setLoading(false);
    }
  }, [year]);

  const fetchCalendar = useCallback(async () => {
    try {
      const res = await api.get(`/leave/calendar?year=${year}&month=${calMonth}`);
      setCalendarData(res.data.data || []);
    } catch (e) {
      console.error(e);
    }
  }, [year, calMonth]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (tab === 'calendar') fetchCalendar();
  }, [tab, calMonth, fetchCalendar]);

  // Estimate days when dates change
  useEffect(() => {
    if (!form.from_date || !form.to_date || !form.leave_type_id) {
      setEstimatedDays(null);
      return;
    }
    if (form.is_half_day) {
      setEstimatedDays(0.5);
      return;
    }
    const holidaySet = new Set(holidays.map((h) => h.holiday_date?.split('T')[0]));
    const lt = leaveTypes.find((t) => t.id === parseInt(form.leave_type_id));
    const sandwichRule = lt?.sandwich_rule || false;
    let days = 0;
    const start = new Date(form.from_date);
    const end = new Date(form.to_date);
    const cur = new Date(start);
    while (cur <= end) {
      const dow = cur.getDay();
      const ds = cur.toISOString().split('T')[0];
      if (sandwichRule) {
        days++;
      } else if (dow !== 0 && dow !== 6 && !holidaySet.has(ds)) {
        days++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    setEstimatedDays(days);
  }, [form.from_date, form.to_date, form.leave_type_id, form.is_half_day, leaveTypes, holidays]);

  const selectedBalance = balances.find((b) => b.leave_type_id === parseInt(form.leave_type_id));
  const selectedLeaveType = leaveTypes.find((t) => t.id === parseInt(form.leave_type_id));

  const handleApply = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (attachment) fd.append('attachment', attachment);
      await api.post('/leave/apply', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Leave application submitted successfully!');
      setForm({
        leave_type_id: '',
        from_date: '',
        to_date: '',
        reason: '',
        is_half_day: false,
        half_day_session: 'morning',
      });
      setAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchAll();
      setTimeout(() => setTab('my'), 1000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this leave application?')) return;
    try {
      await api.put(`/leave/cancel/${id}`);
      toast.success('Leave application cancelled.');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    }
  };

  // Calendar helpers
  const getDaysInMonth = (y, m) => new Date(y, m, 0).getDate();
  const getFirstDayOfMonth = (y, m) => new Date(y, m - 1, 1).getDay();
  const monthNames = [
    '',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const calHolidaySet = new Set(holidays.map((h) => h.holiday_date?.split('T')[0]));
  const getLeaveOnDay = (dateStr) =>
    calendarData.filter((l) => {
      const from = l.from_date?.split('T')[0];
      const to = l.to_date?.split('T')[0];
      return dateStr >= from && dateStr <= to;
    });

  const leaveColors = ['#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e'];

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Time Off &amp; Leaves</h1>
          <p className="text-sm text-slate-400 mt-1">
            Track balances, request leaves, and review holiday schedules.
          </p>
        </div>
        <span className="badge badge-active py-1.5 px-3 font-semibold text-xs bg-slate-900 border-slate-800">
          Year: {year}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'balance', label: 'Leave Balance', icon: Palmtree },
          { key: 'apply', label: 'Apply Leave', icon: Plus },
          { key: 'my', label: 'My Applications', icon: FileCheck },
          { key: 'calendar', label: 'Team Calendar', icon: CalendarIcon },
        ].map((t) => {
          const TabIcon = t.icon;
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <TabIcon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Panels */}
      <div>
        {/* BALANCE TAB */}
        {tab === 'balance' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="card p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="skeleton h-5 w-16" />
                    <div className="skeleton h-4 w-28" />
                  </div>
                  <div className="skeleton h-2 w-full rounded" />
                  <div className="grid grid-cols-4 gap-2">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="skeleton h-4 w-8 mx-auto" />
                        <div className="skeleton h-3 w-12 mx-auto" />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : balances.length === 0 ? (
              <div className="card p-8 text-center text-slate-500 col-span-full">
                No leave balance details configured for this profile.
              </div>
            ) : (
              balances.map((b) => (
                <div
                  key={b.id}
                  className="card p-5 border-slate-800 flex flex-col justify-between hover:border-slate-700 transition-colors"
                >
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                      {b.code}
                    </span>
                    <span className="text-sm font-semibold text-white truncate max-w-[150px]">
                      {b.leave_type_name}
                    </span>
                  </div>

                  {b.is_unlimited ? (
                    <p className="text-2xl font-bold text-indigo-400 my-4">♾ Unlimited Days</p>
                  ) : (
                    <div className="space-y-4">
                      {/* Balance bar */}
                      <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              (b.used_days / (b.entitled_days + b.carried_forward || 1)) * 100
                            )}%`,
                          }}
                        />
                      </div>

                      {/* Numbers */}
                      <div className="grid grid-cols-4 gap-2 text-center border-t border-slate-850 pt-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-400">
                            {parseFloat(b.entitled_days || 0) + parseFloat(b.carried_forward || 0)}
                          </p>
                          <span className="text-[10px] text-slate-600 block mt-0.5">Entitled</span>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400">{parseFloat(b.used_days || 0)}</p>
                          <span className="text-[10px] text-slate-600 block mt-0.5">Used</span>
                        </div>
                        <div>
                          <p className="font-bold text-slate-400">{parseFloat(b.pending_days || 0)}</p>
                          <span className="text-[10px] text-slate-600 block mt-0.5">Pending</span>
                        </div>
                        <div>
                          <p className="font-black text-indigo-400">
                            {Math.max(0, parseFloat(b.available_days || 0)).toFixed(1)}
                          </p>
                          <span className="text-[10px] text-indigo-500/80 font-semibold block mt-0.5">
                            Available
                          </span>
                        </div>
                      </div>

                      {b.carried_forward > 0 && (
                        <p className="text-[10px] text-emerald-400 text-center font-medium bg-emerald-500/5 py-1 rounded">
                          + {b.carried_forward} days carried forward included
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* APPLY TAB */}
        {tab === 'apply' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Form */}
            <form onSubmit={handleApply} className="card p-6 border-slate-800 space-y-4 lg:col-span-2">
              <h3 className="text-base font-bold text-white mb-2">Request Leave Session</h3>

              <div className="space-y-4">
                <div>
                  <label className="label text-xs">Leave Category *</label>
                  <select
                    className="input text-xs py-2.5 bg-slate-800"
                    value={form.leave_type_id}
                    onChange={(e) => setForm((f) => ({ ...f, leave_type_id: e.target.value }))}
                    required
                  >
                    <option value="">Select leave type...</option>
                    {leaveTypes.map((lt) => {
                      const bal = balances.find((b) => b.leave_type_id === lt.id);
                      const avail = bal
                        ? bal.is_unlimited
                          ? '∞'
                          : Math.max(0, bal.available_days).toFixed(1)
                        : '?';
                      return (
                        <option key={lt.id} value={lt.id}>
                          {lt.name} — Available: {avail} days
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Previews */}
                {selectedBalance && (
                  <div className="p-3 bg-slate-950 border border-slate-850 text-xs rounded-xl">
                    {selectedBalance.is_unlimited ? (
                      <span className="text-slate-400">♾️ Unlimited leave category.</span>
                    ) : (
                      <span className="text-slate-400">
                        Balance:{' '}
                        <strong className="text-emerald-400 font-mono">
                          {Math.max(0, selectedBalance.available_days).toFixed(1)}
                        </strong>{' '}
                        days available.
                        {estimatedDays !== null && (
                          <>
                            {' '}
                            • Requested:{' '}
                            <strong
                              className={
                                estimatedDays > selectedBalance.available_days
                                  ? 'text-rose-400 font-mono font-bold'
                                  : 'text-indigo-400 font-mono font-bold'
                              }
                            >
                              {estimatedDays}
                            </strong>{' '}
                            days.
                            {estimatedDays > selectedBalance.available_days && (
                              <span className="text-rose-400 font-semibold block mt-1">
                                ⚠️ Request exceeds available balances.
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label text-xs">From Date *</label>
                    <input
                      type="date"
                      className="input text-xs"
                      value={form.from_date}
                      onChange={(e) => setForm((f) => ({ ...f, from_date: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label className="label text-xs">To Date *</label>
                    <input
                      type="date"
                      className="input text-xs"
                      value={form.to_date}
                      min={form.from_date}
                      onChange={(e) => setForm((f) => ({ ...f, to_date: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="is_half_day"
                    checked={form.is_half_day}
                    onChange={(e) => setForm((f) => ({ ...f, is_half_day: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <label htmlFor="is_half_day" className="text-xs text-slate-350 select-none">
                    Half-Day Session
                  </label>
                </div>

                {form.is_half_day && (
                  <div>
                    <label className="label text-xs">Session Half</label>
                    <select
                      className="input text-xs py-2 bg-slate-800"
                      value={form.half_day_session}
                      onChange={(e) => setForm((f) => ({ ...f, half_day_session: e.target.value }))}
                    >
                      <option value="morning">Morning Session (1st Half)</option>
                      <option value="afternoon">Afternoon Session (2nd Half)</option>
                    </select>
                  </div>
                )}

                {estimatedDays !== null && (
                  <p className="text-xs font-semibold text-slate-300">
                    Estimated Time: <span className="text-indigo-400 font-mono">{estimatedDays}</span> days.
                    {selectedLeaveType?.sandwich_rule && (
                      <span className="text-amber-400 block mt-0.5 text-[10px]">
                        ℹ️ Sandwich rule applies (includes intermediate weekends/holidays).
                      </span>
                    )}
                  </p>
                )}

                <div>
                  <label className="label text-xs">Reason/Remarks *</label>
                  <textarea
                    rows={3}
                    value={form.reason}
                    onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                    placeholder="Provide details for leave justification..."
                    className="input text-xs h-20 resize-none"
                    required
                  />
                </div>

                <div>
                  <label className="label text-xs">
                    File Attachment{' '}
                    {selectedLeaveType?.requires_document ? (
                      <span className="text-rose-400 font-bold">(Required)</span>
                    ) : (
                      '(Optional)'
                    )}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,.webp"
                    onChange={(e) => setAttachment(e.target.files[0])}
                    className="input text-xs py-2 bg-slate-800 file:mr-4 file:py-1 file:px-2 file:rounded file:border-0 file:text-[10px] file:font-semibold file:bg-slate-700 file:text-slate-200 file:hover:bg-slate-650 cursor-pointer"
                  />
                  <small className="text-[10px] text-slate-500 block mt-1">PDF, JPG, PNG up to 2MB.</small>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (estimatedDays !== null &&
                      selectedBalance &&
                      !selectedBalance.is_unlimited &&
                      estimatedDays > selectedBalance.available_days &&
                      !selectedLeaveType?.is_lop)
                  }
                  className="btn-primary text-xs py-2 px-5"
                >
                  {submitting ? (
                    <Loader2 size={12} className="animate-spin text-white" />
                  ) : (
                    'Submit Request'
                  )}
                </button>
              </div>
            </form>

            {/* Holidays sidebar */}
            <div className="card p-5 border-slate-800 space-y-4 lg:col-span-1">
              <h4 className="text-sm font-bold text-white border-b border-slate-850 pb-2 flex items-center gap-2">
                <Palmtree size={16} className="text-indigo-400" /> Holiday Calendar
              </h4>
              <div className="divide-y divide-slate-850 max-h-96 overflow-y-auto pr-1">
                {holidays
                  .filter((h) => new Date(h.holiday_date) >= new Date())
                  .slice(0, 8)
                  .map((h) => (
                    <div key={h.id} className="py-2.5 flex justify-between items-center gap-3">
                      <span className="text-xs text-slate-400 font-medium">{h.name}</span>
                      <span className="text-[10px] font-semibold font-mono text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded">
                        {new Date(h.holiday_date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  ))}
                {holidays.filter((h) => new Date(h.holiday_date) >= new Date()).length === 0 && (
                  <p className="text-xs text-slate-500 italic py-4 text-center">No upcoming holidays.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MY APPLICATIONS TAB */}
        {tab === 'my' && (
          <div className="space-y-4">
            {loading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="animate-spin text-indigo-500" />
              </div>
            ) : applications.length === 0 ? (
              <div className="card p-8 text-center text-slate-500 border-slate-850">
                No leave requests logged. Use "Apply Leave" tab to create one.
              </div>
            ) : (
              applications.map((app) => (
                <div key={app.id} className="card p-5 border-slate-800 space-y-3 relative">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-white">{app.leave_type_name}</span>
                      <Badge
                        type={STATUS_COLORS[app.status]}
                        label={STATUS_LABELS[app.status] || app.status}
                      />
                    </div>
                    <span className="text-sm font-semibold text-white bg-slate-900 border border-slate-800 px-3 py-1 rounded-lg">
                      {app.total_days} day(s)
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 flex flex-wrap gap-2">
                    <span>📅 Dates: <strong className="text-slate-200">{new Date(app.from_date).toLocaleDateString()} - {new Date(app.to_date).toLocaleDateString()}</strong></span>
                    {app.is_half_day && (
                      <span className="text-indigo-400 font-semibold bg-indigo-500/10 px-1.5 py-0.2 rounded text-[10px]">
                        Half Day ({app.half_day_session})
                      </span>
                    )}
                  </p>

                  <p className="text-xs text-slate-450 italic bg-slate-900/60 p-2.5 rounded-lg border border-slate-850">
                    "{app.reason}"
                  </p>

                  {app.manager_comment && (
                    <p className="text-[11px] text-slate-400 pl-4 border-l border-slate-700">
                      👔 Manager resolution: <span className="text-slate-200">"{app.manager_comment}"</span>
                    </p>
                  )}
                  {app.hr_comment && (
                    <p className="text-[11px] text-slate-400 pl-4 border-l border-slate-700">
                      👩‍💼 HR Audit: <span className="text-slate-200">"{app.hr_comment}"</span>
                    </p>
                  )}

                  {['pending', 'approved_by_manager'].includes(app.status) && (
                    <button
                      onClick={() => handleCancel(app.id)}
                      className="btn-danger text-xs py-1.5 px-3 flex items-center gap-1.5"
                    >
                      <Trash2 size={12} /> Cancel Request
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TEAM CALENDAR TAB */}
        {tab === 'calendar' && (
          <div className="card p-6 border-slate-800 space-y-6">
            <div className="flex justify-between items-center bg-slate-950 p-3 rounded-xl border border-slate-850">
              <button
                onClick={() => setCalMonth((m) => (m === 1 ? 12 : m - 1))}
                className="p-1 rounded hover:bg-slate-900 text-slate-400 hover:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <h3 className="font-bold text-white text-sm">
                {monthNames[calMonth]} {year}
              </h3>
              <button
                onClick={() => setCalMonth((m) => (m === 12 ? 1 : m + 1))}
                className="p-1 rounded hover:bg-slate-900 text-slate-400 hover:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <span key={d} className="text-xs text-slate-500 font-semibold py-2">
                  {d}
                </span>
              ))}

              {/* Day cells spacing */}
              {Array.from({ length: getFirstDayOfMonth(year, calMonth) }).map((_, idx) => (
                <div key={`empty-${idx}`} className="bg-slate-900/10 min-h-[70px] rounded-lg border border-slate-900/30" />
              ))}

              {Array.from({ length: getDaysInMonth(year, calMonth) }).map((_, idx) => {
                const day = idx + 1;
                const dateStr = `${year}-${String(calMonth).padStart(2, '0')}-${String(day).padStart(
                  2,
                  '0'
                )}`;
                const dow = new Date(dateStr).getDay();
                const isWeekend = dow === 0 || dow === 6;
                const isHoliday = calHolidaySet.has(dateStr);
                const dayLeaves = getLeaveOnDay(dateStr);
                const isToday = dateStr === new Date().toISOString().split('T')[0];

                return (
                  <div
                    key={day}
                    className={`min-h-[75px] p-1 border rounded-lg text-left flex flex-col justify-between ${
                      isToday
                        ? 'border-indigo-500 bg-indigo-500/5'
                        : isHoliday
                        ? 'border-amber-500/20 bg-amber-500/5'
                        : isWeekend
                        ? 'border-slate-850/80 bg-slate-900/20'
                        : 'border-slate-850 bg-slate-900/40'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className={`text-[10px] font-semibold ${isToday ? 'text-indigo-400 font-bold' : 'text-slate-500'}`}>
                        {day}
                      </span>
                      {isHoliday && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-amber-400"
                          title={holidays.find((h) => h.holiday_date?.split('T')[0] === dateStr)?.name}
                        />
                      )}
                    </div>

                    <div className="space-y-0.5 mt-1">
                      {dayLeaves.slice(0, 2).map((lv, li) => (
                        <div
                          key={li}
                          style={{ background: leaveColors[li % leaveColors.length] }}
                          className="text-[9px] text-white px-1 py-0.2 rounded truncate leading-none"
                          title={`${lv.full_name} (${lv.code})`}
                        >
                          {lv.full_name?.split(' ')[0]}
                        </div>
                      ))}
                      {dayLeaves.length > 2 && (
                        <span className="text-[8px] text-slate-500 font-semibold block">
                          +{dayLeaves.length - 2} more
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legend info */}
            <div className="flex flex-wrap gap-4 text-xs justify-center text-slate-500 border-t border-slate-850 pt-4">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-slate-900 border border-slate-700" />
                Weekend
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-500/20" />
                Holiday
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-indigo-500" />
                On Leave
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
