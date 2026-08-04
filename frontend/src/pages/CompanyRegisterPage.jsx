import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  User,
  Mail,
  Lock,
  MapPin,
  Globe,
  Loader2,
  ArrowRight,
  Shield,
  CreditCard,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';

export default function CompanyRegisterPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    company_name: '',
    company_address: '',
    subdomain: '',
    admin_username: '',
    admin_email: '',
    admin_password: '',
    subscription_plan: 'Trial',
  });

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    // Validation
    const { company_name, admin_username, admin_email, admin_password } = formData;
    if (!company_name || !admin_username || !admin_email || !admin_password) {
      toast.error('Company Name, Admin Username, Email, and Password are required');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/company/register', formData);
      if (response.data.success) {
        toast.success(response.data.message || 'Company registered successfully!');
        navigate('/login');
      } else {
        toast.error(response.data.message || 'Registration failed');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to register company. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="sm:mx-auto sm:w-full sm:max-w-2xl z-10"
      >
        <div className="flex justify-center items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Building2 size={24} className="text-white" />
          </div>
          <span className="text-2xl font-extrabold text-white tracking-tight">HR Payroll SaaS</span>
        </div>
        <h2 className="text-center text-3xl font-extrabold text-white">
          Register Your Company
        </h2>
        <p className="mt-2 text-center text-sm text-slate-400">
          Get started with our enterprise-ready HR and Payroll management suite.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="mt-8 sm:mx-auto sm:w-full sm:max-w-2xl z-10"
      >
        <div className="bg-slate-900 border border-slate-800 py-8 px-4 shadow-2xl rounded-2xl sm:px-10">
          <form onSubmit={handleRegister} className="space-y-6">
            <div className="border-b border-slate-800 pb-5 mb-5">
              <h3 className="text-lg font-medium leading-6 text-white flex items-center gap-2">
                <Building2 size={18} className="text-indigo-400" />
                Company Details
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Provide general information about your organization.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="label">Company Name *</label>
                <div className="relative">
                  <Building2
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="text"
                    name="company_name"
                    value={formData.company_name}
                    onChange={handleChange}
                    placeholder="Acme Corp"
                    className="input pl-11"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Subdomain</label>
                <div className="relative font-mono">
                  <Globe
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="text"
                    name="subdomain"
                    value={formData.subdomain}
                    onChange={handleChange}
                    placeholder="acme"
                    className="input pl-11"
                  />
                </div>
                <p className="text-slate-500 text-[10px] mt-1">
                  Optional. E.g. acme.hrpayroll.com
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="label">Company Address</label>
                <div className="relative">
                  <MapPin
                    size={18}
                    className="absolute left-3.5 top-3 text-slate-500"
                  />
                  <textarea
                    name="company_address"
                    value={formData.company_address}
                    onChange={handleChange}
                    placeholder="123 Corporate Blvd, Suite 100, Bengaluru"
                    className="input pl-11 h-20 resize-none"
                  />
                </div>
              </div>

              <div>
                <label className="label">Subscription Plan</label>
                <div className="relative">
                  <CreditCard
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <select
                    name="subscription_plan"
                    value={formData.subscription_plan}
                    onChange={handleChange}
                    className="input pl-11 appearance-none bg-slate-800"
                  >
                    <option value="Trial">Trial (30 days - 10 employees)</option>
                    <option value="Basic">Basic (Max 50 employees)</option>
                    <option value="Pro">Pro (Max 200 employees)</option>
                    <option value="Enterprise">Enterprise (Unlimited)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-b border-slate-800 pb-5 pt-3 mb-5">
              <h3 className="text-lg font-medium leading-6 text-white flex items-center gap-2">
                <Shield size={18} className="text-indigo-400" />
                Admin Credentials
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                You will use these details to manage the company account.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="label">Admin Username *</label>
                <div className="relative">
                  <User
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="text"
                    name="admin_username"
                    value={formData.admin_username}
                    onChange={handleChange}
                    placeholder="admin_acme"
                    className="input pl-11"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Admin Email *</label>
                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="email"
                    name="admin_email"
                    value={formData.admin_email}
                    onChange={handleChange}
                    placeholder="admin@acme.com"
                    className="input pl-11"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="label">Admin Password *</label>
                <div className="relative">
                  <Lock
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="password"
                    name="admin_password"
                    value={formData.admin_password}
                    onChange={handleChange}
                    placeholder="••••••••••••"
                    className="input pl-11"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full justify-center py-3 text-base mt-2 shadow-lg shadow-indigo-600/30"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin text-white" />
                    Registering Company...
                  </>
                ) : (
                  <>
                    <ArrowRight size={18} className="text-white" />
                    Register and Get Started
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-800" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-slate-900 text-slate-500">
                  Already have an account?
                </span>
              </div>
            </div>

            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                Sign in to your account
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
