import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  UserPlus,
  ArrowUpDown,
  Eye,
  Edit2,
  Trash2,
  X,
  Users,
  Loader2,
  CheckCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import Badge from '../components/ui/Badge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import EmployeeForm from '../components/employees/EmployeeForm';

const DEBOUNCE_MS = 400;

export default function EmployeesPage() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [departments, setDepartments] = useState([]);
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [sortBy, setSortBy] = useState('full_name');
  const [sortOrder, setSortOrder] = useState('asc');

  // Debounced search
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page,
        limit: 10,
        sortBy,
        sortOrder,
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(filterStatus && { status: filterStatus }),
        ...(filterDept && { department: filterDept }), // Match backend parameter
      });
      const res = await api.get(`/employees?${params}`);
      const data = res.data.data || res.data;
      setEmployees(data || []);
      setPagination(res.data.pagination || null);
    } catch (err) {
      console.error('Failed to fetch employees:', err);
      toast.error('Could not load employee directory.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, filterStatus, filterDept, sortBy, sortOrder]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    api
      .get('/employees/lookup-data')
      .then((res) => setDepartments((res.data.data || res.data)?.departments || []))
      .catch(() => {});
  }, []);

  const handleSort = (col) => {
    if (sortBy === col) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/employees/${deleteTarget.id}`);
      toast.success(`${deleteTarget.full_name} archived successfully.`);
      setDeleteTarget(null);
      fetchEmployees();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to archive employee');
    } finally {
      setDeleting(false);
    }
  };

  const getInitials = (name = '') => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Employee Directory</h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your organization's workforce, status, and job profiles.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary shadow-lg shadow-indigo-600/20"
        >
          <UserPlus size={16} /> Add Employee
        </button>
      </div>

      {/* ── Filters Card ────────────────────────────────────────── */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by name, email, designation..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="input pl-11"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
            className="input bg-slate-800 text-sm sm:w-40"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="terminated">Terminated</option>
          </select>

          <select
            value={filterDept}
            onChange={(e) => {
              setFilterDept(e.target.value);
              setPage(1);
            }}
            className="input bg-slate-800 text-sm sm:w-48"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          {(search || filterStatus || filterDept) && (
            <button
              onClick={() => {
                setSearch('');
                setFilterStatus('');
                setFilterDept('');
                setPage(1);
              }}
              className="btn-secondary px-3"
            >
              <X size={16} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Employee Table / Skeletons ──────────────────────────── */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-800">
            {/* Table Header Placeholder */}
            <div className="bg-slate-900/40 p-4 grid grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton h-5 w-24" />
              ))}
            </div>
            {/* Table Row Placeholders */}
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 grid grid-cols-6 gap-4 items-center">
                <div className="skeleton h-4 w-16" />
                <div className="flex items-center gap-3">
                  <div className="skeleton h-9 w-9 rounded-full" />
                  <div className="space-y-1">
                    <div className="skeleton h-4 w-28" />
                    <div className="skeleton h-3 w-36" />
                  </div>
                </div>
                <div className="skeleton h-4 w-20" />
                <div className="skeleton h-4 w-24" />
                <div className="skeleton h-4 w-20" />
                <div className="skeleton h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-20">
            <Users size={40} className="mx-auto text-slate-600 mb-3" />
            <p className="text-base font-semibold text-slate-300">No employees found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your query or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-850 text-left text-sm">
              <thead className="bg-slate-900/60 text-slate-400 font-medium">
                <tr>
                  <th className="px-6 py-4 cursor-pointer hover:text-white" onClick={() => handleSort('employee_id')}>
                    <div className="flex items-center gap-1.5">
                      EMP ID <ArrowUpDown size={14} />
                    </div>
                  </th>
                  <th className="px-6 py-4 cursor-pointer hover:text-white" onClick={() => handleSort('full_name')}>
                    <div className="flex items-center gap-1.5">
                      Employee <ArrowUpDown size={14} />
                    </div>
                  </th>
                  <th className="px-6 py-4">Department</th>
                  <th className="px-6 py-4">Designation</th>
                  <th className="px-6 py-4 cursor-pointer hover:text-white" onClick={() => handleSort('date_of_joining')}>
                    <div className="flex items-center gap-1.5">
                      Joined <ArrowUpDown size={14} />
                    </div>
                  </th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-300">
                {employees.map((emp) => (
                  <tr key={emp.id} className="table-row-hover">
                    <td className="px-6 py-4.5 font-mono text-xs text-indigo-400">
                      {emp.employee_id}
                    </td>
                    <td className="px-6 py-4.5">
                      <div className="flex items-center gap-3">
                        {emp.profile_photo ? (
                          <img
                            src={`/uploads/photos/${emp.profile_photo}`}
                            alt={emp.full_name}
                            className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-800"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-400 uppercase ring-1 ring-slate-800">
                            {getInitials(emp.full_name)}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-white leading-tight">{emp.full_name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{emp.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4.5 text-slate-300">{emp.department_name || '—'}</td>
                    <td className="px-6 py-4.5 text-slate-400">{emp.designation || '—'}</td>
                    <td className="px-6 py-4.5 text-xs text-slate-400">
                      {emp.date_of_joining
                        ? new Date(emp.date_of_joining).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="px-6 py-4.5">
                      <Badge type={emp.status} />
                    </td>
                    <td className="px-6 py-4.5 text-right space-x-1.5">
                      <button
                        onClick={() => navigate(`/employees/${emp.id}`)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex"
                        title="View details"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        onClick={() => navigate(`/employees/${emp.id}?edit=1`)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex"
                        title="Edit employee"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(emp)}
                        className="p-1.5 rounded-lg bg-rose-950/20 border border-rose-900/30 text-rose-400 hover:bg-rose-900/30 transition-colors inline-flex"
                        title="Archive employee"
                      >
                        <Trash2 size={14} />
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
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Add Employee Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Register New Employee"
        size="lg"
      >
        <EmployeeForm
          onSuccess={() => {
            setShowAddModal(false);
            fetchEmployees();
          }}
          onCancel={() => setShowAddModal(false)}
        />
      </Modal>

      {/* Delete/Archive Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <Modal
            isOpen={!!deleteTarget}
            onClose={() => setDeleteTarget(null)}
            title="Archive Employee Record"
            size="sm"
            footer={
              <div className="flex justify-end gap-2 w-full">
                <button
                  className="btn-secondary py-1.5"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  className="btn-danger py-1.5"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? <Loader2 size={14} className="animate-spin" /> : null}
                  Archive Employee
                </button>
              </div>
            }
          >
            <p className="text-sm text-slate-400 leading-relaxed">
              Are you sure you want to archive{' '}
              <strong className="text-white font-semibold">{deleteTarget.full_name}</strong>?
              <br />
              This soft-deletes the employee. Active users associated with this employee will be
              suspended. You can restore this employee record from the audit log at any time.
            </p>
          </Modal>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
