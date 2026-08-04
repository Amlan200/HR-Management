import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileCheck,
  Palmtree,
  Settings,
  Scale,
  TrendingUp,
  Search,
  Plus,
  Trash2,
  Edit,
  Check,
  X,
  Loader2,
  Calendar,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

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
  approved_by_manager: '✓ Mgr Approved',
  rejected_by_manager: '✗ Mgr Rejected',
  approved: '✅ Approved',
  rejected: '❌ Rejected',
  cancelled: '🚫 Cancelled',
};

export default function LeaveAdminPage() {
  const [tab, setTab] = useState('approvals');

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Leave Administration</h1>
        <p className="text-sm text-slate-400 mt-1">
          Review approvals queue, configure global holiday calendars, edit parameters, and process year-end encashments.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'approvals', label: 'Approvals Queue', icon: FileCheck },
          { key: 'balances', label: 'Employee Balances', icon: Palmtree },
          { key: 'holidays', label: 'Holiday Calendars', icon: Calendar },
          { key: 'types', label: 'Leave Rules', icon: Settings },
          { key: 'reports', label: 'Year-End & Encashment', icon: Scale },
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
        {tab === 'approvals' && <ApprovalsTab />}
        {tab === 'balances' && <BalancesTab />}
        {tab === 'holidays' && <HolidaysTab />}
        {tab === 'types' && <LeaveTypesTab />}
        {tab === 'reports' && <ReportsTab />}
      </div>
    </motion.div>
  );
}

/* ─── APPROVALS TAB ─── */
function ApprovalsTab() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [reviewModal, setReviewModal] = useState(null);
  const [comment, setComment] = useState('');
  const [actionType, setActionType] = useState('hr'); // 'manager' or 'hr'
  const [submitting, setSubmitting] = useState(false);

  const fetchApps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/leave/approvals?status=${statusFilter}`);
      setApps(res.data.data || []);
    } catch (e) {
      console.error(e);
      toast.error('Could not load approvals queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchApps();
  }, [fetchApps]);

  const handleActionSubmit = async (action) => {
    setSubmitting(true);
    try {
      const endpoint = actionType === 'manager' ? 'manager' : 'hr';
      await api.put(`/leave/approvals/${reviewModal.id}/${endpoint}`, { action, comment });
      toast.success(`Leave request ${action}d successfully.`);
      setReviewModal(null);
      setComment('');
      fetchApps();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error processing request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter tabs */}
      <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit overflow-x-auto no-scrollbar max-w-full">
        {[
          { key: 'pending', label: 'Pending' },
          { key: 'approved_by_manager', label: 'Mgr Approved' },
          { key: 'approved', label: 'Approved' },
          { key: 'rejected', label: 'Rejected' },
          { key: 'all', label: 'All' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setStatusFilter(f.key)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              statusFilter === f.key ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Applications list table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
          </div>
        ) : apps.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            No leave requests in this queue.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-850 text-left text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Leave Type</th>
                  <th className="px-6 py-4">Period Dates</th>
                  <th className="px-6 py-4 text-center">Days</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Applied Date</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-300">
                {apps.map((app) => (
                  <tr key={app.id} className="table-row-hover">
                    <td className="px-6 py-4.5">
                      <p className="font-bold text-white leading-tight">{app.full_name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {app.emp_code} • {app.department_name}
                      </p>
                    </td>
                    <td className="px-6 py-4.5">
                      <Badge type={app.is_lop ? 'danger' : 'active'} label={app.leave_type_name} />
                    </td>
                    <td className="px-6 py-4.5 text-xs font-mono text-slate-400">
                      {new Date(app.from_date).toLocaleDateString()} - {new Date(app.to_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4.5 font-bold text-center text-white font-mono">{app.total_days}</td>
                    <td className="px-6 py-4.5">
                      <Badge type={STATUS_COLORS[app.status]} label={STATUS_LABELS[app.status] || app.status} />
                    </td>
                    <td className="px-6 py-4.5 text-xs text-slate-500">
                      {new Date(app.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4.5 text-right space-x-1.5 whitespace-nowrap">
                      {['pending'].includes(app.status) && (
                        <button
                          onClick={() => {
                            setReviewModal(app);
                            setComment('');
                            setActionType('manager');
                          }}
                          className="btn-primary text-xs py-1.5 px-3 inline-flex"
                        >
                          Manager
                        </button>
                      )}
                      {['pending', 'approved_by_manager'].includes(app.status) && (
                        <button
                          onClick={() => {
                            setReviewModal(app);
                            setComment('');
                            setActionType('hr');
                          }}
                          className="btn-secondary text-xs py-1.5 px-3 border border-slate-700 hover:border-slate-500 inline-flex"
                        >
                          HR Approval
                        </button>
                      )}
                      {!['pending', 'approved_by_manager'].includes(app.status) && (
                        <span className="text-xs text-slate-500 italic">—</span>
                      )}
                      {(app.manager_comment || app.hr_comment) && (
                        <p className="text-[10px] text-slate-500 mt-1 max-w-[120px] truncate block text-left">
                          Comments logged
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Dialog */}
      <AnimatePresence>
        {reviewModal && (
          <Modal title={`Review Leave: ${reviewModal.full_name}`} onClose={() => setReviewModal(null)} size="md">
            <div className="p-5 space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-2 text-xs">
                <p className="text-slate-400">Leave category: <strong className="text-white">{reviewModal.leave_type_name}</strong></p>
                <p className="text-slate-400">
                  Requested dates: <span className="font-mono text-indigo-400">{new Date(reviewModal.from_date).toLocaleDateString()} - {new Date(reviewModal.to_date).toLocaleDateString()}</span> ({reviewModal.total_days} days)
                </p>
                <p className="text-slate-400">Reason: <span className="text-slate-200 block bg-slate-900 p-2 rounded mt-1">"{reviewModal.reason}"</span></p>
              </div>

              <div>
                <label className="label text-xs">Approval Comment (optional)</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Enter remarks or approval reason..."
                  className="input h-20 resize-none text-xs"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2 border-t border-slate-800">
                <button
                  onClick={() => handleActionSubmit('approve')}
                  disabled={submitting}
                  className="btn-success text-xs py-2"
                >
                  <Check size={14} /> Approve Leave
                </button>
                <button
                  onClick={() => handleActionSubmit('reject')}
                  disabled={submitting}
                  className="btn-danger text-xs py-2"
                >
                  <X size={14} /> Reject Request
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── BALANCES TAB ─── */
function BalancesTab() {
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [year] = useState(new Date().getFullYear());

  const fetchBalances = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/leave/balances?year=${year}&search=${search}`);
      setBalances(res.data.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [year, search]);

  useEffect(() => {
    fetchBalances();
  }, [fetchBalances]);

  // Group by employee
  const grouped = balances.reduce((acc, b) => {
    if (!acc[b.employee_id]) {
      acc[b.employee_id] = { name: b.full_name, code: b.emp_code, dept: b.department_name, leaves: [] };
    }
    acc[b.employee_id].leaves.push(b);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Filter by employee name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input text-xs py-2 w-64 bg-slate-800"
          onKeyDown={(e) => e.key === 'Enter' && fetchBalances()}
        />
        <button onClick={fetchBalances} className="btn-secondary text-xs py-2">
          Search
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="animate-spin text-indigo-500" />
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-20 text-slate-500 card border-slate-850">No leave balance records.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(grouped).map(([empId, emp]) => (
            <div key={empId} className="card p-5 border-slate-800 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center font-bold text-sm text-indigo-400 uppercase">
                  {emp.name[0]}
                </div>
                <div>
                  <h4 className="font-bold text-white leading-tight">{emp.name}</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">{emp.code} • {emp.dept}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {emp.leaves.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center bg-slate-900 border border-slate-800 rounded-lg text-xs"
                  >
                    <span className="px-2 py-1 bg-slate-950 font-bold border-r border-slate-800 text-[10px] text-indigo-400 font-mono">
                      {l.code}
                    </span>
                    <span className="px-2.5 py-1 font-semibold text-white font-mono">
                      {l.is_unlimited ? '∞' : Math.max(0, l.available_days).toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── HOLIDAYS TAB ─── */
function HolidaysTab() {
  const [holidays, setHolidays] = useState([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [form, setForm] = useState({ holiday_date: '', name: '', holiday_type: 'national' });
  const [saving, setSaving] = useState(false);

  const fetchHolidays = useCallback(async () => {
    try {
      const r = await api.get(`/leave/holidays?year=${year}`);
      setHolidays(r.data.data || []);
    } catch (e) {
      console.error(e);
    }
  }, [year]);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.holiday_date || !form.name) {
      toast.error('Date and Name are required.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/leave/holidays', form);
      toast.success('Holiday added to calendar!');
      fetchHolidays();
      setForm({ holiday_date: '', name: '', holiday_type: 'national' });
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error adding holiday');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this holiday?')) return;
    try {
      await api.delete(`/leave/holidays/${id}`);
      toast.success('Holiday removed.');
      fetchHolidays();
    } catch (e) {
      toast.error('Failed to delete holiday.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Create form */}
      <form onSubmit={handleAdd} className="card p-6 border-slate-800 space-y-4 lg:col-span-1">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Calendar size={18} className="text-indigo-400" />
          Add Calendar Holiday
        </h3>

        <div className="space-y-4">
          <div>
            <label className="label text-xs">Holiday Date *</label>
            <input
              type="date"
              value={form.holiday_date}
              onChange={(e) => setForm({ ...form, holiday_date: e.target.value })}
              className="input text-xs"
              required
            />
          </div>
          <div>
            <label className="label text-xs">Holiday Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Independence Day"
              className="input text-xs"
              required
            />
          </div>
          <div>
            <label className="label text-xs">Holiday Type</label>
            <select
              value={form.holiday_type}
              onChange={(e) => setForm({ ...form, holiday_type: e.target.value })}
              className="input text-xs bg-slate-800"
            >
              <option value="national">National Holiday</option>
              <option value="regional">Regional Holiday</option>
              <option value="optional">Optional Holiday</option>
            </select>
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary text-xs py-2 w-full justify-center">
          {saving ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
          Add Holiday
        </button>
      </form>

      {/* List */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex justify-between items-center bg-slate-900 p-3 rounded-xl border border-slate-800">
          <h3 className="text-sm font-bold text-white">Calendar for Year: {year}</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setYear((y) => y - 1)}
              className="btn-secondary py-1 px-3 text-[10px]"
            >
              ‹ {year - 1}
            </button>
            <button
              onClick={() => setYear((y) => y + 1)}
              className="btn-secondary py-1 px-3 text-[10px]"
            >
              {year + 1} ›
            </button>
          </div>
        </div>

        <div className="card overflow-hidden">
          <table className="min-w-full divide-y divide-slate-850 text-left text-xs">
            <thead className="bg-slate-900/60 text-slate-400 font-semibold uppercase">
              <tr>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Holiday Name</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Weekday</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850 text-slate-350">
              {holidays.map((h) => (
                <tr key={h.id} className="hover:bg-slate-900/20">
                  <td className="px-5 py-3.5 font-bold text-white font-mono">
                    {new Date(h.holiday_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-200">{h.name}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`badge capitalize ${
                        h.holiday_type === 'national'
                          ? 'badge-active'
                          : h.holiday_type === 'regional'
                          ? 'badge-pending'
                          : 'badge-inactive'
                      }`}
                    >
                      {h.holiday_type}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">
                    {new Date(h.holiday_date).toLocaleDateString('en-IN', { weekday: 'long' })}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => handleDelete(h.id)}
                      className="p-1 rounded bg-rose-950/20 border border-rose-900/30 text-rose-450 hover:bg-rose-900/30 transition-colors inline-flex"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              {holidays.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-slate-500 italic">
                    No holidays registered for {year}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─── LEAVE TYPES TAB ─── */
function LeaveTypesTab() {
  const [types, setTypes] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchTypes = async () => {
    try {
      const r = await api.get('/leave/types');
      setTypes(r.data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchTypes();
  }, []);

  const startEdit = (t) => {
    setEditing(t.id);
    setForm({ ...t });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/leave/types/${editing}`, form);
      toast.success('Rules updated successfully!');
      setEditing(null);
      fetchTypes();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error updating leaves type config.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-850 text-left text-xs text-slate-350">
          <thead className="bg-slate-900/60 text-slate-400 font-semibold uppercase">
            <tr>
              <th className="px-5 py-4">Code</th>
              <th className="px-5 py-4">Name</th>
              <th className="px-5 py-4">Days/Year</th>
              <th className="px-5 py-4">Accrual/Month</th>
              <th className="px-5 py-4">Carry Fwd</th>
              <th className="px-5 py-4 text-center">Encashable</th>
              <th className="px-5 py-4 text-center">Sandwich</th>
              <th className="px-5 py-4 text-center">Doc Req.</th>
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850">
            {types.map((t) => (
              <tr key={t.id} className="hover:bg-slate-900/10">
                {editing === t.id ? (
                  <>
                    <td className="px-5 py-3">
                      <span className="font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 text-indigo-400 font-bold">
                        {t.code}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <input
                        className="input text-xs py-1.5 w-32"
                        value={form.name || ''}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      />
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        className="input text-xs py-1.5 w-16"
                        value={form.days_per_year || ''}
                        onChange={(e) => setForm((f) => ({ ...f, days_per_year: e.target.value }))}
                      />
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        className="input text-xs py-1.5 w-16"
                        value={form.accrual_per_month || ''}
                        onChange={(e) => setForm((f) => ({ ...f, accrual_per_month: e.target.value }))}
                      />
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        className="input text-xs py-1.5 w-16"
                        value={form.max_carry_forward || 0}
                        onChange={(e) => setForm((f) => ({ ...f, max_carry_forward: e.target.value }))}
                      />
                    </td>
                    <td className="px-5 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={!!form.is_encashable}
                        onChange={(e) => setForm((f) => ({ ...f, is_encashable: e.target.checked }))}
                        className="w-4 h-4 rounded text-indigo-600 bg-slate-800 border-slate-700"
                      />
                    </td>
                    <td className="px-5 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={!!form.sandwich_rule}
                        onChange={(e) => setForm((f) => ({ ...f, sandwich_rule: e.target.checked }))}
                        className="w-4 h-4 rounded text-indigo-600 bg-slate-800 border-slate-700"
                      />
                    </td>
                    <td className="px-5 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={!!form.requires_document}
                        onChange={(e) => setForm((f) => ({ ...f, requires_document: e.target.checked }))}
                        className="w-4 h-4 rounded text-indigo-600 bg-slate-800 border-slate-700"
                      />
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap space-x-1">
                      <button onClick={handleSave} disabled={saving} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400">
                        {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                      </button>
                      <button onClick={() => setEditing(null)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-450">
                        <X size={12} />
                      </button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-5 py-3.5">
                      <span className="font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 text-indigo-400 font-bold">
                        {t.code}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-white">{t.name}</td>
                    <td className="px-5 py-3.5 font-mono">{t.days_per_year || (t.is_unlimited ? '∞' : '—')}</td>
                    <td className="px-5 py-3.5 font-mono">{t.accrual_per_month || '—'}</td>
                    <td className="px-5 py-3.5 font-mono">{t.max_carry_forward || 0}</td>
                    <td className="px-5 py-3.5 text-center">{t.is_encashable ? '✓' : '—'}</td>
                    <td className="px-5 py-3.5 text-center">{t.sandwich_rule ? '✓' : '—'}</td>
                    <td className="px-5 py-3.5 text-center">{t.requires_document ? '📎' : '—'}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => startEdit(t)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex"
                      >
                        <Edit size={12} />
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ─── REPORTS TAB ─── */
function ReportsTab() {
  const [encashment, setEncashment] = useState([]);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [processing, setProcessing] = useState(false);

  const fetchEncashment = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get(`/leave/encashment?year=${year}`);
      setEncashment(r.data.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [year]);

  useEffect(() => {
    fetchEncashment();
  }, [fetchEncashment]);

  const runYearEnd = async () => {
    if (
      !window.confirm(
        `Execute year-end processing for ${year}? This resets CL/SL to zero and carries forward Earned Leave balances.`
      )
    )
      return;
    setProcessing(true);
    try {
      const r = await api.post('/leave/year-end', { year });
      toast.success(
        `Year-end processing for ${year} complete! ${r.data.data?.length || 0} employee records updated.`
      );
    } catch (e) {
      toast.error(e.response?.data?.message || 'Year-end process aborted.');
    } finally {
      setProcessing(false);
    }
  };

  const exportExcel = () => {
    window.open(`http://localhost:5000/api/leave/encashment/excel?year=${year}`, '_blank');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Year end setup */}
      <div className="card p-6 border-slate-800 space-y-4 lg:col-span-1">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <RefreshCw size={18} className="text-indigo-400" />
          Year-End Cycle Roll
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Roll leave balances to the next calendar year. CL/SL are reset, and Earned Leaves are carried
          forward (capped at 30 days maximum).
        </p>

        <div className="space-y-4 pt-1">
          <div>
            <label className="label text-xs">Processing Year</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value) || new Date().getFullYear())}
              className="input text-xs"
            />
          </div>
          <button
            onClick={runYearEnd}
            disabled={processing}
            className="btn-primary text-xs py-2 w-full justify-center"
          >
            {processing ? <Loader2 size={12} className="animate-spin" /> : null}
            Execute Year-End Roll
          </button>
        </div>
      </div>

      {/* Encashment report */}
      <div className="lg:col-span-2 space-y-4">
        <div className="flex justify-between items-center bg-slate-900 p-3 rounded-xl border border-slate-800">
          <h3 className="text-sm font-bold text-white">Earned Leave Encashment ({year})</h3>
          <button onClick={exportExcel} className="btn-secondary py-1 px-3 text-xs flex items-center gap-1.5">
            <FileSpreadsheet size={12} className="text-indigo-400" /> Export Excel
          </button>
        </div>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="animate-spin text-indigo-500" />
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-850 text-left text-xs text-slate-350">
              <thead className="bg-slate-900/60 text-slate-400 font-semibold uppercase">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-5 py-3.5">EL Balance</th>
                  <th className="px-5 py-3.5">Carried Fwd Limit</th>
                  <th className="px-5 py-3.5">Encashable Days</th>
                  <th className="px-5 py-3.5">Per-Day Rate</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Total Encashment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {encashment.map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-900/20">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-white leading-tight">{r.full_name}</p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{r.emp_code}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono">{parseFloat(r.available_days || 0).toFixed(1)}</td>
                    <td className="px-5 py-3.5 font-mono">30d</td>
                    <td
                      className={`px-5 py-3.5 font-bold font-mono ${
                        r.encashable_days > 0 ? 'text-indigo-400' : 'text-slate-500'
                      }`}
                    >
                      {r.encashable_days}
                    </td>
                    <td className="px-5 py-3.5 font-mono">₹{parseFloat(r.per_day_salary || 0).toLocaleString()}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-emerald-400 font-mono">
                      ₹{parseFloat(r.encash_amount || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {encashment.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-500 italic">
                      No encashment balances calculated.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
