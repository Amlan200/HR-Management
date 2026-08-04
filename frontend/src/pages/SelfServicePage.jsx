import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Briefcase,
  AlertTriangle,
  Lock,
  Phone,
  MapPin,
  Mail,
  Loader2,
  Edit2,
  CheckCircle,
  HelpCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosInstance';

export default function SelfServicePage() {
  const { user } = useAuth();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const emp = res.data.user?.employee || res.data.employee;
      if (emp) {
        setEmployee(emp);
        reset({
          phone: emp.phone || '',
          address: emp.address || '',
          emergency_contact_name: emp.emergency_contact_name || '',
          emergency_contact_phone: emp.emergency_contact_phone || '',
          emergency_contact_relationship: emp.emergency_contact_relationship || '',
        });
      }
    } catch {
      toast.error('Failed to load profile details.');
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const onSubmit = async (data) => {
    setSaving(true);
    try {
      // Corrected API mapping: PATCH /api/employees/:id/self with JSON payload
      const response = await api.patch(`/employees/${employee.id}/self`, data);
      if (response.data.success) {
        setEmployee(response.data.data || response.data);
        setEditing(false);
        toast.success('Profile updated successfully!');
        fetchProfile();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="skeleton h-32 w-full rounded-2xl" />
        <div className="skeleton h-12 w-full rounded-xl" />
        <div className="skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="card text-center py-20 max-w-lg mx-auto space-y-4 border-slate-800">
        <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-500">
          <HelpCircle size={28} />
        </div>
        <h3 className="text-lg font-bold text-white">No Profile Found</h3>
        <p className="text-sm text-slate-400">
          We couldn't locate an employee record linked to your user account. Please request HR allocation.
        </p>
      </div>
    );
  }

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
      {/* Profile Header */}
      <div className="card p-6 md:p-8 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/20 border-slate-800 flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center font-black text-xl text-slate-400 ring-4 ring-indigo-500/20">
            {getInitials(employee.full_name)}
          </div>

          <div className="text-center md:text-left space-y-1.5">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white">{employee.full_name}</h2>
              <span className="badge badge-active py-0.5 px-2 text-[10px]">active</span>
            </div>
            <p className="text-xs text-slate-400">
              {employee.designation || 'Specialist'} • {employee.department_name || 'Workforce'}
            </p>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-500 mt-2">
              <span className="bg-indigo-500/10 px-2 py-0.5 rounded text-indigo-400 border border-indigo-500/20">
                {employee.employee_id}
              </span>
              <span className="flex items-center gap-1"><Mail size={12} /> {employee.email}</span>
            </div>
          </div>
        </div>

        <div>
          {editing ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-secondary text-xs"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="self-edit-form"
                className="btn-primary text-xs"
                disabled={saving}
              >
                {saving ? <Loader2 size={12} className="animate-spin text-white" /> : null}
                Save Profile
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditing(true)}
              className="btn-primary text-xs"
            >
              <Edit2 size={12} /> Edit Details
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'overview', label: 'My Details', icon: User },
          { key: 'employment', label: 'Employment Info', icon: Briefcase },
          { key: 'emergency', label: 'Emergency Contact', icon: AlertTriangle },
        ].map((t) => {
          const TabIcon = t.icon;
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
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

      {/* Tab Panel */}
      <div className="card p-6 md:p-8 border-slate-850">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {!editing ? (
              <div className="space-y-4">
                {activeTab === 'overview' && (
                  <div className="divide-y divide-slate-900">
                    <DetailRow label="Full Name" value={employee.full_name} />
                    <DetailRow label="Work Email" value={employee.email} />
                    <DetailRow label="Phone Number" value={employee.phone} />
                    <DetailRow label="Residential Address" value={employee.address} />
                  </div>
                )}

                {activeTab === 'employment' && (
                  <div className="divide-y divide-slate-900">
                    <DetailRow label="Employee ID" value={<span className="font-mono text-indigo-400">{employee.employee_id}</span>} />
                    <DetailRow label="Department" value={employee.department_name} />
                    <DetailRow label="Designation" value={employee.designation} />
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
                    <DetailRow label="Salary Grade" value={employee.salary_grade_name || '—'} />
                  </div>
                )}

                {activeTab === 'emergency' && (
                  <div className="divide-y divide-slate-900">
                    {employee.emergency_contact_name ? (
                      <>
                        <DetailRow label="Contact Person" value={employee.emergency_contact_name} />
                        <DetailRow label="Contact Phone" value={employee.emergency_contact_phone} />
                        <DetailRow label="Relationship" value={employee.emergency_contact_relationship} />
                      </>
                    ) : (
                      <div className="text-center py-6 text-slate-500 italic">
                        No emergency details configured. Edit profile to register.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <form id="self-edit-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-xl">
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="label text-xs text-slate-500">Full Name (Read-Only)</label>
                        <input className="input text-xs bg-slate-950 border-slate-900 text-slate-500" value={employee.full_name} disabled />
                      </div>
                      <div>
                        <label className="label text-xs text-slate-500">Email Address (Read-Only)</label>
                        <input className="input text-xs bg-slate-950 border-slate-900 text-slate-500" value={employee.email} disabled />
                      </div>
                    </div>

                    <div>
                      <label className="label text-xs">Phone Number</label>
                      <div className="relative">
                        <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                          type="tel"
                          placeholder="+91 98765-43210"
                          {...register('phone')}
                          className="input text-xs pl-9"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="label text-xs">Residential Address</label>
                      <div className="relative">
                        <MapPin size={14} className="absolute left-3 top-3 text-slate-500" />
                        <textarea
                          rows={3}
                          placeholder="Street, City, State, Pin Code"
                          {...register('address')}
                          className="input text-xs pl-9 h-20 resize-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'employment' && (
                  <div className="p-8 text-center border border-dashed border-slate-800 rounded-xl space-y-2">
                    <Lock size={20} className="mx-auto text-slate-500" />
                    <p className="text-xs text-slate-400 font-semibold">Locked Parameters</p>
                    <p className="text-[11px] text-slate-500">Employment parameters are configured strictly by HR officers.</p>
                  </div>
                )}

                {activeTab === 'emergency' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-1">
                      <label className="label text-xs">Contact Person</label>
                      <input
                        type="text"
                        placeholder="Name"
                        {...register('emergency_contact_name')}
                        className="input text-xs"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="label text-xs">Contact Phone</label>
                      <input
                        type="tel"
                        placeholder="Phone"
                        {...register('emergency_contact_phone')}
                        className="input text-xs"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="label text-xs">Relationship</label>
                      <select
                        {...register('emergency_contact_relationship')}
                        className="input text-xs bg-slate-800"
                      >
                        <option value="">Select Relation</option>
                        {['Spouse', 'Parent', 'Sibling', 'Child', 'Friend', 'Other'].map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </form>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="py-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1">
      <span className="text-slate-500 text-sm font-medium">{label}</span>
      <span className="text-white text-sm font-semibold">{value || <span className="text-slate-700 italic">—</span>}</span>
    </div>
  );
}
