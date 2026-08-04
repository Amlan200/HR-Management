import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Map,
  MapPin,
  Calendar,
  CheckCircle,
  FileText,
  Search,
  Filter,
  Plus,
  Trash2,
  Edit,
  Clock,
  Navigation,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import AttendanceMap from '../components/attendance/AttendanceMap';
import Badge from '../components/ui/Badge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';

export default function AdminAttendancePage() {
  const [activeTab, setActiveTab] = useState('logs');

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Attendance Management</h1>
        <p className="text-sm text-slate-400 mt-1">
          Monitor employee log locations, branch geofencing parameters, and correction audits.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'logs', label: 'Logs Review', icon: MapPin },
          { key: 'branches', label: 'Office Branches', icon: Navigation },
          { key: 'corrections', label: 'Corrections Queue', icon: FileText },
        ].map((tab) => {
          const TabIcon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <TabIcon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {activeTab === 'logs' && <AttendanceLogs />}
        {activeTab === 'branches' && <BranchManager />}
        {activeTab === 'corrections' && <CorrectionsManager />}
      </div>
    </motion.div>
  );
}

// ── WorkMode Helper ──────────────────────────────────────────────────────────
function WorkModeBadge({ mode }) {
  if (!mode) return null;
  const config = {
    office: { label: '🏢 Office', variant: 'active' },
    wfh: { label: '🏠 WFH', variant: 'pending' },
    field: { label: '🚗 Field', variant: 'inactive' },
  };
  const c = config[mode] || { label: mode, className: 'badge-inactive' };
  return <Badge type={mode === 'office' ? 'active' : mode === 'wfh' ? 'admin' : 'inactive'} label={c.label} />;
}

// ── Logs Tab Component ───────────────────────────────────────────────────────
function AttendanceLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ date: '', employee: '', type: '', flag: '', work_mode: '' });
  const [selectedLog, setSelectedLog] = useState(null);
  const [offices, setOffices] = useState([]);

  const fetchOffices = useCallback(async () => {
    try {
      const res = await api.get('/offices');
      setOffices(res.data.data || []);
    } catch {}
  }, []);

  const fetchLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams({
          page,
          ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
        });
        const res = await api.get(`/attendance?${queryParams}`);
        setLogs(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, totalPages: 1 });
      } catch (e) {
        console.error(e);
        toast.error('Failed to load logs.');
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    fetchLogs(1);
    fetchOffices();
  }, [fetchOffices, fetchLogs]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
  };

  const handleSearch = () => {
    fetchLogs(1);
  };

  const activeOffice = offices[0];

  return (
    <div className="space-y-6">
      {/* Filter card */}
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="label text-xs">Date</label>
          <input
            type="date"
            name="date"
            value={filters.date}
            onChange={handleFilterChange}
            className="input text-xs py-2"
          />
        </div>
        <div>
          <label className="label text-xs">Employee Search</label>
          <input
            type="text"
            name="employee"
            value={filters.employee}
            onChange={handleFilterChange}
            placeholder="Search name/ID..."
            className="input text-xs py-2"
          />
        </div>
        <div>
          <label className="label text-xs">Type</label>
          <select
            name="type"
            value={filters.type}
            onChange={handleFilterChange}
            className="input text-xs py-2 bg-slate-800"
          >
            <option value="">All Types</option>
            <option value="check_in">Check In</option>
            <option value="check_out">Check Out</option>
          </select>
        </div>
        <div>
          <label className="label text-xs">Work Mode</label>
          <select
            name="work_mode"
            value={filters.work_mode}
            onChange={handleFilterChange}
            className="input text-xs py-2 bg-slate-800"
          >
            <option value="">All Modes</option>
            <option value="office">Office</option>
            <option value="wfh">WFH</option>
            <option value="field">Field</option>
          </select>
        </div>
        <button onClick={handleSearch} className="btn-primary justify-center text-xs py-2 w-full">
          <Search size={14} /> Search Logs
        </button>
      </div>

      {/* Logs Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
          </div>
        ) : logs.length === 0 ? (
          <div className="py-20 text-center text-slate-500">
            No attendance logs found matching filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-850 text-left text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Selfie</th>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Mode</th>
                  <th className="px-6 py-4">Time</th>
                  <th className="px-6 py-4">Location</th>
                  <th className="px-6 py-4">Exceptions</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-350">
                {logs.map((log) => (
                  <tr key={log.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      {log.selfie_path ? (
                        <img
                          src={`/uploads/selfies/${log.selfie_path}`}
                          alt="selfie"
                          className="w-10 h-10 rounded-lg object-cover ring-1 ring-slate-800"
                          onError={(e) => {
                            // fallback if absolute server url needed
                            e.target.src = `http://localhost:5000/uploads/selfies/${log.selfie_path}`;
                          }}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-500">
                          Empty
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-white leading-tight">{log.full_name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{log.emp_code}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`badge ${
                          log.type === 'check_in' ? 'badge-active' : 'badge-pending'
                        }`}
                      >
                        {log.type === 'check_in' ? 'Check In' : 'Check Out'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <WorkModeBadge mode={log.work_mode} />
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {new Date(log.marked_at).toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs font-mono">
                        {log.latitude?.toFixed(4)}, {log.longitude?.toFixed(4)}
                      </p>
                      {log.distance_from_office !== null && (
                        <span className="text-[10px] text-slate-500 block">
                          {Math.round(log.distance_from_office)}m from office
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 space-x-1 space-y-1">
                      {log.is_late && <Badge type="pending" label="Late" />}
                      {log.is_early_departure && <Badge type="pending" label="Early" />}
                      {!log.is_within_geofence && log.work_mode === 'office' && (
                        <Badge type="danger" label="Outside" />
                      )}
                      {!log.is_late && !log.is_early_departure && log.is_within_geofence && (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedLog({ ...log, office: activeOffice })}
                        className="btn-secondary py-1 px-3 text-xs flex items-center gap-1.5"
                      >
                        <Map size={12} /> Map
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-850">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={fetchLogs}
            />
          </div>
        )}
      </div>

      {/* Map modal dialog */}
      <AnimatePresence>
        {selectedLog && (
          <Modal title="Check-In Location Details" onClose={() => setSelectedLog(null)} size="lg">
            <div className="p-4 space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-1">
                <p className="text-sm font-semibold text-white">{selectedLog.full_name}</p>
                <p className="text-xs text-slate-400">
                  Recorded at:{' '}
                  <span className="font-mono text-indigo-400">
                    {new Date(selectedLog.marked_at).toLocaleString()}
                  </span>
                </p>
              </div>
              <div className="h-96 rounded-xl overflow-hidden border border-slate-800">
                <AttendanceMap
                  employeeLat={parseFloat(selectedLog.latitude)}
                  employeeLng={parseFloat(selectedLog.longitude)}
                  officeLat={selectedLog.office ? parseFloat(selectedLog.office.latitude) : 12.9716}
                  officeLng={selectedLog.office ? parseFloat(selectedLog.office.longitude) : 77.5946}
                  radius={selectedLog.office?.radius_meters || 500}
                />
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Office Locations Tab Component ──────────────────────────────────────────
function BranchManager() {
  const [offices, setOffices] = useState([]);
  const [form, setForm] = useState({
    branch_name: '',
    latitude: '',
    longitude: '',
    radius_meters: 500,
    check_in_cutoff: '09:30',
    check_out_cutoff: '18:00',
  });
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchOffices = useCallback(async () => {
    try {
      const res = await api.get('/offices');
      setOffices(res.data.data || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetchOffices();
  }, [fetchOffices]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.branch_name || !form.latitude || !form.longitude) {
      toast.error('Branch Name, Latitude, and Longitude are required.');
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/offices/${editId}`, form);
        toast.success('Office location details updated.');
      } else {
        await api.post('/offices', form);
        toast.success('New branch registered.');
      }
      setForm({
        branch_name: '',
        latitude: '',
        longitude: '',
        radius_meters: 500,
        check_in_cutoff: '09:30',
        check_out_cutoff: '18:00',
      });
      setEditId(null);
      fetchOffices();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to register office branch.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (o) => {
    setEditId(o.id);
    setForm({
      branch_name: o.branch_name,
      latitude: o.latitude,
      longitude: o.longitude,
      radius_meters: o.radius_meters,
      check_in_cutoff: o.check_in_cutoff?.slice(0, 5) || '09:30',
      check_out_cutoff: o.check_out_cutoff?.slice(0, 5) || '18:00',
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to deactivate this branch location?')) return;
    try {
      await api.delete(`/offices/${id}`);
      toast.success('Branch deactivated.');
      fetchOffices();
    } catch {
      toast.error('Failed to deactivate branch.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* CRUD Form */}
      <form onSubmit={handleSave} className="card p-6 border-slate-800 space-y-4 lg:col-span-1">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <MapPin size={18} className="text-indigo-400" />
          {editId ? 'Edit Branch' : 'Add New Branch'}
        </h3>

        <div className="space-y-4">
          <div>
            <label className="label text-xs">Branch Name</label>
            <input
              type="text"
              value={form.branch_name}
              onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
              placeholder="e.g. Bangalore Headquarters"
              className="input text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label text-xs">Latitude</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                placeholder="12.9716"
                className="input text-xs font-mono"
                required
              />
            </div>
            <div>
              <label className="label text-xs">Longitude</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                placeholder="77.5946"
                className="input text-xs font-mono"
                required
              />
            </div>
          </div>
          <div>
            <label className="label text-xs">Radius Limit: {form.radius_meters}m</label>
            <input
              type="range"
              min="50"
              max="2000"
              step="50"
              value={form.radius_meters}
              onChange={(e) => setForm({ ...form, radius_meters: parseInt(e.target.value) })}
              className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label text-xs">Late Threshold</label>
              <input
                type="time"
                value={form.check_in_cutoff}
                onChange={(e) => setForm({ ...form, check_in_cutoff: e.target.value })}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="label text-xs">Early Threshold</label>
              <input
                type="time"
                value={form.check_out_cutoff}
                onChange={(e) => setForm({ ...form, check_out_cutoff: e.target.value })}
                className="input text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center text-xs py-2">
            {saving ? <Loader2 size={12} className="animate-spin" /> : null}
            {editId ? 'Update' : 'Add Branch'}
          </button>
          {editId && (
            <button
              type="button"
              onClick={() => {
                setEditId(null);
                setForm({
                  branch_name: '',
                  latitude: '',
                  longitude: '',
                  radius_meters: 500,
                  check_in_cutoff: '09:30',
                  check_out_cutoff: '18:00',
                });
              }}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Branch Cards list */}
      <div className="lg:col-span-2 space-y-3">
        {offices.map((o) => (
          <div
            key={o.id}
            className={`card p-5 border-slate-800 flex items-start justify-between gap-4 ${
              !o.is_active ? 'opacity-50' : ''
            }`}
          >
            <div className="space-y-1.5">
              <h4 className="font-bold text-white text-base flex items-center gap-2">
                {o.branch_name}
                {!o.is_active && <span className="badge badge-danger">Inactive</span>}
              </h4>
              <p className="text-xs text-slate-500 font-mono">
                📍 Coordinates: {parseFloat(o.latitude).toFixed(5)}, {parseFloat(o.longitude).toFixed(5)}
              </p>
              <div className="flex gap-3 text-xs text-slate-400 mt-2 font-medium">
                <span>📏 Geofence: <strong className="text-slate-200">{o.radius_meters}m</strong></span>
                <span>⏰ Limits: <strong className="text-slate-200">{o.check_in_cutoff?.slice(0, 5)} - {o.check_out_cutoff?.slice(0, 5)}</strong></span>
              </div>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button
                onClick={() => startEdit(o)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex"
                title="Edit Branch"
              >
                <Edit size={14} />
              </button>
              {o.is_active && (
                <button
                  onClick={() => handleDelete(o.id)}
                  className="p-1.5 rounded-lg bg-rose-950/20 border border-rose-900/30 text-rose-400 hover:bg-rose-900/30 transition-colors inline-flex"
                  title="Deactivate Branch"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Corrections Tab Component ──────────────────────────────────────────────
function CorrectionsManager() {
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [reviewModal, setReviewModal] = useState(null);
  const [note, setNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const fetchCorrections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/corrections?status=${statusFilter}`);
      setCorrections(res.data.data || []);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load correction queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchCorrections();
  }, [fetchCorrections]);

  const handleReviewSubmit = async (status) => {
    setReviewing(true);
    try {
      await api.put(`/corrections/${reviewModal.id}/review`, { status, review_note: note });
      toast.success(`Request ${status} successfully!`);
      setReviewModal(null);
      setNote('');
      fetchCorrections();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Error processing request');
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter tab row */}
      <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
        {['pending', 'approved', 'rejected'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
              statusFilter === s ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Queue Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
          </div>
        ) : corrections.length === 0 ? (
          <div className="py-20 text-center text-slate-500">
            No correction requests in this queue.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-850 text-left text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Attendance Date</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Reason Description</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-350">
                {corrections.map((c) => (
                  <tr key={c.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <p className="font-bold text-white">{c.full_name}</p>
                      <p className="text-[11px] text-slate-500">{c.emp_code}</p>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-slate-400">
                      {new Date(c.attendance_date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        type={c.attendance_type === 'check_in' ? 'active' : 'inactive'}
                        label={c.attendance_type.replace('_', ' ')}
                      />
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400 max-w-xs truncate">
                      {c.reason}
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        type={c.status === 'approved' ? 'active' : c.status === 'rejected' ? 'inactive' : 'admin'}
                        label={c.status}
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      {c.status === 'pending' ? (
                        <button
                          onClick={() => {
                            setReviewModal(c);
                            setNote('');
                          }}
                          className="btn-primary text-xs py-1.5 px-3.5 inline-flex"
                        >
                          Review Request
                        </button>
                      ) : c.review_note ? (
                        <span className="text-xs text-slate-500 font-medium">{c.review_note}</span>
                      ) : (
                        <span className="text-xs text-slate-500 font-medium">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal Dialog */}
      <AnimatePresence>
        {reviewModal && (
          <Modal
            title={`Review Request: ${reviewModal.full_name}`}
            onClose={() => setReviewModal(null)}
            size="md"
          >
            <div className="p-5 space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-2 text-xs">
                <p className="text-slate-400">
                  Attendance Date:{' '}
                  <strong className="text-white font-mono">
                    {new Date(reviewModal.attendance_date).toLocaleDateString()}
                  </strong>
                </p>
                <p className="text-slate-400">
                  Type:{' '}
                  <strong className="text-white capitalize">
                    {reviewModal.attendance_type.replace('_', ' ')}
                  </strong>
                </p>
                <p className="text-slate-400">
                  Reason:{' '}
                  <span className="text-slate-200 bg-slate-900 px-2 py-1 rounded block mt-1 leading-relaxed">
                    {reviewModal.reason}
                  </span>
                </p>
              </div>

              <div>
                <label className="label text-xs">Review Resolution Note (optional)</label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Enter feedback or explanation..."
                  className="input h-20 resize-none text-xs"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2 border-t border-slate-800">
                <button
                  onClick={() => handleReviewSubmit('approved')}
                  disabled={reviewing}
                  className="btn-success text-xs py-2"
                >
                  <Check size={14} /> Approve Correction
                </button>
                <button
                  onClick={() => handleReviewSubmit('rejected')}
                  disabled={reviewing}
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
