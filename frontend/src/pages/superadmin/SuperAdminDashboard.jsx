import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Users,
  Search,
  Filter,
  LogOut,
  ShieldAlert,
  Loader2,
  Lock,
  Eye,
  CheckCircle,
  AlertOctagon,
  KeyRound,
  Plus,
  TrendingUp,
  Database,
  Calculator,
  Mail,
  User,
  MapPin,
  Globe,
  Settings,
  CreditCard,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [stats, setStats] = useState({
    total_companies: 0,
    active: 0,
    trial: 0,
    suspended: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modals state
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [usageData, setUsageData] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [showUsageModal, setShowUsageModal] = useState(false);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createForm, setCreateForm] = useState({
    company_name: '',
    company_address: '',
    subdomain: '',
    admin_username: '',
    admin_email: '',
    admin_password: '',
    subscription_plan: 'Basic',
  });

  const getAuthHeader = useCallback(() => {
    const token = localStorage.getItem('super_token');
    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('super_token');
    localStorage.removeItem('super_user');
    toast.success('Logged out successfully');
    navigate('/superadmin/login');
  }, [navigate]);

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(
        `/superadmin/companies?page=${page}&search=${search}`,
        getAuthHeader()
      );
      if (res.data.success) {
        setCompanies(res.data.data);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
        if (res.data.pagination) {
          setTotalPages(res.data.pagination.totalPages);
        }
      }
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        toast.error('Session expired. Please log in again.');
        handleLogout();
      } else {
        toast.error('Failed to fetch companies');
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, getAuthHeader, handleLogout]);

  useEffect(() => {
    const token = localStorage.getItem('super_token');
    if (!token) {
      navigate('/superadmin/login');
      return;
    }
    fetchCompanies();
  }, [page, search, navigate, fetchCompanies]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  // ── Suspend / Activate Tenant ─────────────────────────────────────────────
  const toggleCompanyStatus = async (company) => {
    const isSuspended = company.subscription_status === 'Suspended';
    const action = isSuspended ? 'activate' : 'suspend';
    const toastId = toast.loading(`Performing ${action} action...`);
    try {
      const res = await axios.patch(
        `/superadmin/companies/${company.company_id}/${action}`,
        {},
        getAuthHeader()
      );
      if (res.data.success) {
        toast.success(`Company ${company.company_name} is now ${isSuspended ? 'Active' : 'Suspended'}`, { id: toastId });
        fetchCompanies();
      }
    } catch (err) {
      toast.error('Failed to update company status', { id: toastId });
    }
  };

  // ── View Usage Stats ──────────────────────────────────────────────────────
  const viewUsage = async (company) => {
    setSelectedCompany(company);
    setShowUsageModal(true);
    setUsageLoading(true);
    setUsageData(null);
    try {
      const res = await axios.get(
        `/superadmin/companies/${company.company_id}/usage`,
        getAuthHeader()
      );
      if (res.data.success) {
        setUsageData(res.data.data);
      }
    } catch (err) {
      toast.error('Failed to load company usage statistics');
      setShowUsageModal(false);
    } finally {
      setUsageLoading(false);
    }
  };

  // ── Reset Admin Password ──────────────────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setPasswordLoading(true);
    try {
      const res = await axios.post(
        `/superadmin/companies/${selectedCompany.company_id}/reset-password`,
        { new_password: newPassword },
        getAuthHeader()
      );
      if (res.data.success) {
        toast.success(`Admin password reset successfully for ${selectedCompany.company_name}!`);
        setShowPasswordModal(false);
        setNewPassword('');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to reset admin password');
    } finally {
      setPasswordLoading(false);
    }
  };

  // ── Create Company ────────────────────────────────────────────────────────
  const handleCreateCompany = async (e) => {
    e.preventDefault();
    const { company_name, admin_username, admin_email, admin_password } = createForm;
    if (!company_name || !admin_username || !admin_email || !admin_password) {
      toast.error('Required fields are missing');
      return;
    }
    setCreateLoading(true);
    try {
      const res = await axios.post(
        '/superadmin/companies',
        createForm,
        getAuthHeader()
      );
      if (res.data.success) {
        toast.success(`Company ${company_name} created successfully!`);
        setShowCreateModal(false);
        setCreateForm({
          company_name: '',
          company_address: '',
          subdomain: '',
          admin_username: '',
          admin_email: '',
          admin_password: '',
          subscription_plan: 'Basic',
        });
        fetchCompanies();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create company');
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* ── Top Bar ─────────────────────────────────────────────── */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight leading-none">Super Administrator</h1>
            <span className="text-xs text-slate-500 font-mono">Control Center</span>
          </div>
        </div>

        <button onClick={handleLogout} className="btn-secondary text-slate-400 hover:text-white px-3 py-2 text-sm">
          <LogOut size={16} /> Logout
        </button>
      </header>

      {/* ── Dashboard Content ──────────────────────────────────── */}
      <main className="flex-1 p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Metric Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Companies', value: stats.total_companies || 0, color: 'text-indigo-400', icon: Building2 },
            { label: 'Active Subscriptions', value: stats.active || 0, color: 'text-emerald-400', icon: CheckCircle },
            { label: 'Trial Onboardings', value: stats.trial || 0, color: 'text-amber-400', icon: TrendingUp },
            { label: 'Suspended Tenants', value: stats.suspended || 0, color: 'text-rose-400', icon: AlertOctagon },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={idx} className="card p-5 flex items-center justify-between border-slate-800">
                <div>
                  <p className="text-sm text-slate-400 font-medium">{item.label}</p>
                  <p className={`text-3xl font-black mt-1 ${item.color}`}>{item.value}</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-slate-800/50 flex items-center justify-center text-slate-500 border border-slate-800">
                  <Icon size={22} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Directory Card */}
        <div className="card p-6 border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">Tenants Directory</h2>
              <p className="text-xs text-slate-500 mt-1">
                Directory of registered companies, active subscription status, and billing plans.
              </p>
            </div>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary shrink-0">
              <Plus size={16} /> Add New Tenant
            </button>
          </div>

          {/* Search + Filter */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder="Search by company name or subdomain..."
                className="input pl-11"
              />
            </div>
          </div>

          {/* Table */}
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-900/30">
            {loading ? (
              <div className="py-20 flex flex-col justify-center items-center gap-3">
                <Loader2 className="animate-spin text-indigo-500" size={32} />
                <span className="text-sm text-slate-500">Querying database...</span>
              </div>
            ) : companies.length === 0 ? (
              <div className="py-20 text-center text-slate-500">
                No company tenants found matching your search.
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                <thead className="bg-slate-900/80 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Company</th>
                    <th className="px-6 py-4">Subdomain</th>
                    <th className="px-6 py-4">Plan / Limit</th>
                    <th className="px-6 py-4">Active Staff</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Created On</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  {companies.map((company) => {
                    const status = company.subscription_status;
                    return (
                      <tr key={company.company_id} className="table-row-hover text-slate-300">
                        <td className="px-6 py-4 font-bold text-white">
                          {company.company_name}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-indigo-400">
                          {company.subdomain || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-semibold text-slate-200">{company.subscription_plan}</span>
                          <span className="text-xs text-slate-500 block">Max {company.max_employees}</span>
                        </td>
                        <td className="px-6 py-4 font-semibold text-white">
                          {company.employee_count}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={
                              status === 'Active'
                                ? 'badge-active'
                                : status === 'Trial'
                                ? 'badge-pending'
                                : 'badge-danger'
                            }
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          {new Date(company.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-right space-x-2">
                          <button
                            onClick={() => viewUsage(company)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex items-center"
                            title="Usage Stats"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedCompany(company);
                              setShowPasswordModal(true);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex items-center"
                            title="Reset Admin Password"
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            onClick={() => toggleCompanyStatus(company)}
                            className={`px-2.5 py-1 text-xs rounded-lg font-medium border transition-colors inline-flex items-center gap-1 ${
                              status === 'Suspended'
                                ? 'bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border-emerald-500/20'
                                : 'bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {status === 'Suspended' ? 'Activate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center pt-2">
              <span className="text-xs text-slate-500 font-mono">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-50"
                >
                  Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                  className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Modal: View Usage ───────────────────────────────────────── */}
      {showUsageModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 relative overflow-hidden">
            <h3 className="text-lg font-bold text-white mb-4">
              Tenant Resource Usage
            </h3>
            {usageLoading ? (
              <div className="py-12 flex justify-center items-center">
                <Loader2 className="animate-spin text-indigo-500" />
              </div>
            ) : usageData ? (
              <div className="space-y-4">
                <div className="p-4 bg-slate-950 rounded-xl space-y-3">
                  <p className="text-sm font-semibold text-white">{usageData.company_name}</p>
                  <p className="text-xs text-slate-400">Subscription plan: <span className="text-indigo-400 font-bold">{usageData.subscription_plan}</span></p>
                  <p className="text-xs text-slate-400">Status: <span className="text-slate-200">{usageData.subscription_status}</span></p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-800/40 border border-slate-800 p-3.5 rounded-xl text-center">
                    <Users size={18} className="mx-auto text-indigo-400 mb-1" />
                    <span className="text-xs text-slate-500 block">Employees</span>
                    <span className="text-lg font-bold text-white font-mono">{usageData.employee_count} / {usageData.max_employees}</span>
                  </div>
                  <div className="bg-slate-800/40 border border-slate-800 p-3.5 rounded-xl text-center">
                    <Database size={18} className="mx-auto text-emerald-400 mb-1" />
                    <span className="text-xs text-slate-500 block">Attendance</span>
                    <span className="text-lg font-bold text-white font-mono">{usageData.attendance_records}</span>
                  </div>
                  <div className="bg-slate-800/40 border border-slate-800 p-3.5 rounded-xl text-center">
                    <Calculator size={18} className="mx-auto text-amber-400 mb-1" />
                    <span className="text-xs text-slate-500 block">Payroll runs</span>
                    <span className="text-lg font-bold text-white font-mono">{usageData.payroll_runs}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Failed to load details.</p>
            )}
            <div className="mt-6 flex justify-end">
              <button onClick={() => setShowUsageModal(false)} className="btn-secondary py-2">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Reset Admin Password ─────────────────────────────── */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleResetPassword}
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 relative overflow-hidden"
          >
            <h3 className="text-lg font-bold text-white mb-2">
              Reset Tenant Admin Password
            </h3>
            <p className="text-xs text-slate-400 mb-5">
              Resetting credentials for administrative accounts in {selectedCompany?.company_name}.
            </p>
            <div className="space-y-4">
              <div>
                <label className="label">New Administrative Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    className="input pl-10"
                    required
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordModal(false);
                  setNewPassword('');
                }}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={passwordLoading} className="btn-primary">
                {passwordLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                Reset Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Modal: Create Tenant ─────────────────────────────────────── */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form
            onSubmit={handleCreateCompany}
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 md:p-8 my-8 relative overflow-hidden space-y-5"
          >
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Plus size={20} className="text-indigo-400" />
                Register New Enterprise Tenant
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Creates a new tenant workspace and associates an administrative root account.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">Company Name *</label>
                <div className="relative">
                  <Building2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={createForm.company_name}
                    onChange={(e) => setCreateForm({ ...createForm, company_name: e.target.value })}
                    placeholder="Acme Inc"
                    className="input pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Subdomain</label>
                <div className="relative">
                  <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={createForm.subdomain}
                    onChange={(e) => setCreateForm({ ...createForm, subdomain: e.target.value })}
                    placeholder="acme"
                    className="input pl-10"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="label">Physical Address</label>
                <div className="relative">
                  <MapPin size={16} className="absolute left-3 top-3 text-slate-500" />
                  <textarea
                    value={createForm.company_address}
                    onChange={(e) => setCreateForm({ ...createForm, company_address: e.target.value })}
                    placeholder="123 Corporate Way, Silicon Valley"
                    className="input pl-10 h-16 resize-none"
                  />
                </div>
              </div>

              <div>
                <label className="label">Subscription Tier</label>
                <div className="relative">
                  <CreditCard size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <select
                    value={createForm.subscription_plan}
                    onChange={(e) => setCreateForm({ ...createForm, subscription_plan: e.target.value })}
                    className="input pl-10 appearance-none bg-slate-800"
                  >
                    <option value="Basic">Basic (50 employee limit)</option>
                    <option value="Pro">Pro (200 employee limit)</option>
                    <option value="Enterprise">Enterprise (Unlimited limit)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-4">
              <h4 className="text-sm font-semibold text-white">Administrator Credentials</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Admin Username *</label>
                  <div className="relative">
                    <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={createForm.admin_username}
                      onChange={(e) => setCreateForm({ ...createForm, admin_username: e.target.value })}
                      placeholder="admin_acme"
                      className="input pl-10"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Admin Email *</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      value={createForm.admin_email}
                      onChange={(e) => setCreateForm({ ...createForm, admin_email: e.target.value })}
                      placeholder="admin@acme.com"
                      className="input pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="label">Password *</label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      value={createForm.admin_password}
                      onChange={(e) => setCreateForm({ ...createForm, admin_password: e.target.value })}
                      placeholder="••••••••••••"
                      className="input pl-10"
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={createLoading} className="btn-primary">
                {createLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                Provision Tenant
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
