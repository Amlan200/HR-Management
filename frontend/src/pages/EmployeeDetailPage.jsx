import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Edit,
  User,
  Briefcase,
  CreditCard,
  AlertTriangle,
  History,
  Mail,
  Phone,
  Calendar,
  Lock,
  Plus,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import EmployeeForm from '../components/employees/EmployeeForm';

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [showEditModal, setShowEditModal] = useState(searchParams.get('edit') === '1');
  const [auditHistory, setAuditHistory] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const fetchEmployee = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/employees/${id}`);
      setEmployee(res.data.data || res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load employee.');
      toast.error('Could not fetch employee profiles.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAudit = async () => {
    setAuditLoading(true);
    try {
      const res = await api.get(`/audit?employee_id=${id}&limit=20`);
      setAuditHistory(res.data.data?.logs || res.data.logs || res.data || []);
    } catch {
      setAuditHistory([]);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployee();
  }, [id]);

  useEffect(() => {
    if (activeTab === 'audit') fetchAudit();
  }, [activeTab]);

  const getInitials = (name = '') => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const maskString = (str) => {
    if (!str || str.length < 4) return '••••';
    return '•••• ' + str.slice(-4);
  };

  const maskPAN = (pan) => {
    if (!pan || pan.length < 5) return '•••••';
    return pan.substring(0, 2) + '•••' + pan.slice(-2);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="skeleton h-10 w-32" />
        <div className="skeleton h-32 w-full rounded-2xl" />
        <div className="skeleton h-12 w-full rounded-xl" />
        <div className="skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card text-center py-20 max-w-lg mx-auto space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
          <AlertTriangle size={28} />
        </div>
        <h3 className="text-lg font-bold text-white">Error Loading Employee</h3>
        <p className="text-sm text-slate-400">{error}</p>
        <button className="btn-secondary mx-auto" onClick={() => navigate('/employees')}>
          <ArrowLeft size={16} /> Back to Directory
        </button>
      </div>
    );
  }

  if (!employee) return null;

  const displayPhoto = employee.profile_photo ? `/uploads/photos/${employee.profile_photo}` : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Back to list */}
      <button onClick={() => navigate('/employees')} className="btn-secondary text-xs py-1.5 px-3">
        <ArrowLeft size={14} /> Back to Directory
      </button>

      {/* Header Profile card */}
      <div className="card p-6 md:p-8 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 border-slate-800 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
        <div className="flex flex-col md:flex-row items-center gap-6">
          {/* Avatar Profile */}
          <div className="relative">
            {displayPhoto ? (
              <img
                src={displayPhoto}
                alt={employee.full_name}
                className="w-24 h-24 rounded-full object-cover ring-4 ring-indigo-500/30"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center font-black text-2xl text-slate-400 ring-4 ring-indigo-500/30">
                {getInitials(employee.full_name)}
              </div>
            )}
            <div
              className={`absolute bottom-1 right-1 w-5 h-5 rounded-full border-4 border-slate-900 ${
                employee.status === 'active'
                  ? 'bg-emerald-500'
                  : employee.status === 'terminated'
                  ? 'bg-rose-500'
                  : 'bg-amber-500'
              }`}
            />
          </div>

          {/* Details */}
          <div className="text-center md:text-left space-y-2">
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <h2 className="text-2xl font-black text-white">{employee.full_name}</h2>
              <Badge type={employee.status} />
            </div>
            <p className="text-slate-400 text-sm font-medium">
              {employee.designation || 'Specialist'}
              {employee.department_name && (
                <span className="text-slate-600"> • {employee.department_name}</span>
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-slate-500 font-mono mt-3">
              <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded">
                {employee.employee_id}
              </span>
              {employee.email && <span className="flex items-center gap-1.5"><Mail size={12} /> {employee.email}</span>}
              {employee.phone && <span className="flex items-center gap-1.5"><Phone size={12} /> {employee.phone}</span>}
            </div>
          </div>
        </div>

        <button onClick={() => setShowEditModal(true)} className="btn-primary">
          <Edit size={16} /> Edit Profile
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 overflow-x-auto no-scrollbar gap-2">
        {[
          { key: 'overview', label: 'Overview', icon: User },
          { key: 'employment', label: 'Employment', icon: Briefcase },
          { key: 'financial', label: 'Financials', icon: CreditCard },
          { key: 'emergency', label: 'Emergency Contact', icon: AlertTriangle },
          { key: 'audit', label: 'Change History', icon: History },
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
      <div className="card p-6 md:p-8 border-slate-850">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white mb-1">Personal Details</h3>
                  <p className="text-xs text-slate-500">General background information of the employee.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                  <DetailRow label="Full Name" value={employee.full_name} />
                  <DetailRow label="Email Address" value={employee.email} />
                  <DetailRow label="Phone Number" value={employee.phone} />
                  <DetailRow label="Residential Address" value={employee.address} />
                  <DetailRow label="Employee Status" value={<Badge type={employee.status} />} />
                  <DetailRow
                    label="Onboarded On"
                    value={
                      employee.created_at
                        ? new Date(employee.created_at).toLocaleDateString('en-US', {
                            dateStyle: 'long',
                          })
                        : '—'
                    }
                  />
                </div>
              </div>
            )}

            {/* EMPLOYMENT TAB */}
            {activeTab === 'employment' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white mb-1">Employment Information</h3>
                  <p className="text-xs text-slate-500">Workspace alignment, role details, and salary grades.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                  <DetailRow label="Employee Identifier" value={<span className="font-mono text-indigo-400">{employee.employee_id}</span>} />
                  <DetailRow label="Designation" value={employee.designation} />
                  <DetailRow label="Department" value={employee.department_name} />
                  <DetailRow
                    label="Date of Joining"
                    value={
                      employee.date_of_joining
                        ? new Date(employee.date_of_joining).toLocaleDateString('en-US', {
                            dateStyle: 'long',
                          })
                        : '—'
                    }
                  />
                  <DetailRow
                    label="Salary Band Grade"
                    value={
                      employee.salary_grade_name
                        ? `${employee.salary_grade_name} (₹${Number(
                            employee.min_salary || 0
                          ).toLocaleString()} – ₹${Number(
                            employee.max_salary || 0
                          ).toLocaleString()})`
                        : '—'
                    }
                  />
                </div>
              </div>
            )}

            {/* FINANCIALS TAB */}
            {activeTab === 'financial' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white mb-1">Financial & Tax Records</h3>
                  <p className="text-xs text-slate-500">Bank accounts and government identifiers for payroll processing.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                  <DetailRow label="Bank Account" value={employee.bank_account_number ? maskString(employee.bank_account_number) : '—'} />
                  <DetailRow label="PAN Card Number" value={employee.pan_number ? maskPAN(employee.pan_number) : '—'} />
                </div>
              </div>
            )}

            {/* EMERGENCY TAB */}
            {activeTab === 'emergency' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white mb-1">Emergency Contacts</h3>
                  <p className="text-xs text-slate-500">Primary emergency escalation contact details.</p>
                </div>
                {employee.emergency_contact_name ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                    <DetailRow label="Emergency Contact Name" value={employee.emergency_contact_name} />
                    <DetailRow label="Contact Phone" value={employee.emergency_contact_phone} />
                    <DetailRow label="Relationship" value={employee.emergency_contact_relationship} />
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <AlertTriangle size={24} className="mx-auto text-slate-500 mb-2" />
                    <p className="text-sm text-slate-400">No emergency details registered.</p>
                    <button className="btn-secondary mt-3 mx-auto py-1 px-3 text-xs" onClick={() => setShowEditModal(true)}>
                      Register Contact
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* AUDIT TIMELINE TAB */}
            {activeTab === 'audit' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-base font-bold text-white mb-1">Revision History</h3>
                    <p className="text-xs text-slate-500">Security audit trail tracking all state changes.</p>
                  </div>
                  <button onClick={fetchAudit} className="btn-secondary py-1 px-3 text-xs">
                    <RefreshCw size={12} className={auditLoading ? 'animate-spin' : ''} /> Refresh
                  </button>
                </div>

                {auditLoading ? (
                  <div className="py-20 flex justify-center">
                    <Loader2 className="animate-spin text-indigo-500" />
                  </div>
                ) : auditHistory.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 italic">
                    No change records found.
                  </div>
                ) : (
                  <div className="relative border-l border-slate-800 ml-4 space-y-6 pl-6 py-2">
                    {auditHistory.map((log) => (
                      <div key={log.id} className="relative">
                        {/* Timeline dot */}
                        <span className={`absolute -left-[31px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-slate-950 ${
                          log.action === 'CREATE'
                            ? 'bg-emerald-500'
                            : log.action === 'DELETE'
                            ? 'bg-rose-500'
                            : 'bg-indigo-500'
                        }`} />
                        <div className="bg-slate-900/60 p-4 border border-slate-800/80 rounded-xl space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span className={`badge ${
                                log.action === 'CREATE'
                                  ? 'badge-active'
                                  : log.action === 'DELETE'
                                  ? 'badge-danger'
                                  : 'badge-pending'
                              }`}>
                                {log.action}
                              </span>
                              <span className="text-slate-400">
                                by <strong className="text-slate-200">{log.performed_by_username || 'admin'}</strong>
                              </span>
                            </div>
                            <span className="text-slate-500 font-mono">
                              {new Date(log.created_at).toLocaleString()}
                            </span>
                          </div>

                          {log.new_values && (
                            <div className="bg-slate-950 p-3 rounded-lg border border-slate-850 text-xs font-mono max-h-40 overflow-y-auto space-y-1.5">
                              {Object.entries(log.new_values).map(([field, newVal]) => {
                                const oldVal = log.old_values ? log.old_values[field] : null;
                                if (oldVal === newVal) return null;
                                return (
                                  <div key={field} className="flex flex-wrap items-center gap-1">
                                    <span className="text-indigo-400">{field}:</span>
                                    {oldVal !== null && oldVal !== undefined && (
                                      <span className="text-rose-400 line-through">"{String(oldVal)}"</span>
                                    )}
                                    <span className="text-slate-600">→</span>
                                    <span className="text-emerald-400">"{String(newVal)}"</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Edit Form Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Modify Employee Profile" size="lg">
        <EmployeeForm
          employee={employee}
          onSuccess={() => {
            setShowEditModal(false);
            fetchEmployee();
          }}
          onCancel={() => setShowEditModal(false)}
        />
      </Modal>
    </motion.div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="py-3.5 border-b border-slate-900 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1">
      <span className="text-slate-500 text-sm font-medium">{label}</span>
      <span className="text-white text-sm font-semibold">{value || <span className="text-slate-700 italic">—</span>}</span>
    </div>
  );
}
