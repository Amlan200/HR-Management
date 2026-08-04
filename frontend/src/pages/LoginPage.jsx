import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  Shield,
  Zap,
  Users,
  ArrowRight,
  CheckCircle,
  Building2,
  KeyRound,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [userId, setUserId] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const { login, verify2FA } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Please enter username and password');
      return;
    }
    setLoading(true);
    try {
      const result = await login(username, password);
      if (result?.requires2FA) {
        setRequires2FA(true);
        setUserId(result.userId);
        toast.success('OTP sent to your email');
      } else {
        toast.success('Welcome back!');
        navigate('/');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error('Enter the 6-digit OTP');
      return;
    }
    setOtpLoading(true);
    try {
      await verify2FA(userId, otp);
      toast.success('Verified! Welcome back.');
      navigate('/');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Invalid OTP. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left Gradient Panel ─────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="hidden lg:flex flex-col justify-between w-1/2 bg-gradient-to-br from-indigo-900 via-indigo-800 to-violet-900 p-12 relative overflow-hidden"
      >
        {/* Background orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-violet-500/20 rounded-full blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white/5 rounded-full blur-2xl" />
        </div>

        <div className="relative z-10">
          {/* Brand */}
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <Building2 size={20} className="text-white" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">HR Payroll SaaS</span>
          </div>

          {/* SVG Illustration */}
          <div className="mb-10">
            <svg
              viewBox="0 0 400 280"
              className="w-full max-w-md mx-auto"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Desk surface */}
              <rect x="30" y="195" width="340" height="10" rx="5" fill="rgba(255,255,255,0.12)" />
              {/* Monitor body */}
              <rect x="135" y="95" width="130" height="92" rx="10" fill="rgba(255,255,255,0.12)" />
              <rect x="145" y="105" width="110" height="72" rx="5" fill="rgba(99,102,241,0.45)" />
              {/* Monitor screen glow */}
              <rect
                x="145"
                y="105"
                width="110"
                height="72"
                rx="5"
                fill="url(#screenGlow)"
                opacity="0.4"
              />
              {/* Monitor stand */}
              <rect x="194" y="187" width="12" height="10" fill="rgba(255,255,255,0.12)" />
              <rect x="180" y="195" width="40" height="4" rx="2" fill="rgba(255,255,255,0.15)" />
              {/* Chart lines on monitor */}
              <polyline
                points="157,166 170,150 184,158 198,140 212,146 226,132 240,138"
                stroke="rgba(167,139,250,0.9)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Dots on chart */}
              <circle cx="170" cy="150" r="2.5" fill="rgba(167,139,250,1)" />
              <circle cx="198" cy="140" r="2.5" fill="rgba(167,139,250,1)" />
              <circle cx="226" cy="132" r="2.5" fill="rgba(167,139,250,1)" />
              {/* Bar chart row on monitor bottom */}
              <rect x="158" y="168" width="10" height="8" rx="1" fill="rgba(99,102,241,0.6)" />
              <rect x="172" y="165" width="10" height="11" rx="1" fill="rgba(99,102,241,0.6)" />
              <rect x="186" y="170" width="10" height="6" rx="1" fill="rgba(99,102,241,0.6)" />
              <rect x="200" y="163" width="10" height="13" rx="1" fill="rgba(167,139,250,0.8)" />
              <rect x="214" y="167" width="10" height="9" rx="1" fill="rgba(99,102,241,0.6)" />
              {/* Person 1 — left */}
              <circle cx="88" cy="128" r="22" fill="rgba(255,255,255,0.12)" />
              <circle cx="88" cy="120" r="11" fill="rgba(255,255,255,0.22)" />
              <path d="M66 198 Q66 166 88 166 Q110 166 110 198" fill="rgba(255,255,255,0.12)" />
              {/* Person 1 arm reaching toward keyboard */}
              <path
                d="M104 148 Q120 155 130 165"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              {/* Person 2 — right */}
              <circle cx="314" cy="132" r="20" fill="rgba(255,255,255,0.10)" />
              <circle cx="314" cy="124" r="10" fill="rgba(255,255,255,0.18)" />
              <path d="M294 198 Q294 168 314 168 Q334 168 334 198" fill="rgba(255,255,255,0.10)" />
              {/* Person 2 arm */}
              <path
                d="M298 150 Q285 158 278 168"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Floating card — top left */}
              <rect x="36" y="48" width="80" height="46" rx="10" fill="rgba(255,255,255,0.08)" />
              <rect
                x="36"
                y="48"
                width="80"
                height="46"
                rx="10"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="1"
              />
              <circle cx="52" cy="66" r="6" fill="rgba(16,185,129,0.5)" />
              <rect x="63" y="62" width="42" height="4" rx="2" fill="rgba(255,255,255,0.4)" />
              <rect x="63" y="70" width="30" height="3" rx="1.5" fill="rgba(255,255,255,0.2)" />
              <rect x="44" y="80" width="60" height="3" rx="1.5" fill="rgba(255,255,255,0.15)" />
              {/* Floating card — top right */}
              <rect x="286" y="42" width="78" height="44" rx="10" fill="rgba(255,255,255,0.08)" />
              <rect
                x="286"
                y="42"
                width="78"
                height="44"
                rx="10"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="1"
              />
              <circle cx="302" cy="60" r="6" fill="rgba(245,158,11,0.5)" />
              <rect x="313" y="56" width="38" height="4" rx="2" fill="rgba(167,139,250,0.7)" />
              <rect x="313" y="64" width="26" height="3" rx="1.5" fill="rgba(255,255,255,0.2)" />
              <rect x="294" y="74" width="58" height="3" rx="1.5" fill="rgba(255,255,255,0.12)" />
              {/* Keyboard */}
              <rect x="150" y="190" width="100" height="8" rx="3" fill="rgba(255,255,255,0.08)" />
              {/* Gradient def */}
              <defs>
                <linearGradient id="screenGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(99,102,241,0.8)" />
                  <stop offset="100%" stopColor="rgba(139,92,246,0.2)" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <h2 className="text-3xl font-bold text-white mb-3 leading-tight">
            Manage Your Workforce,{' '}
            <span className="text-indigo-300">Smarter</span>
          </h2>
          <p className="text-indigo-200 mb-8 leading-relaxed">
            The all-in-one HR platform for modern businesses — payroll, attendance, leave & more.
          </p>

          <div className="space-y-4">
            {[
              { icon: Users, text: 'Complete employee lifecycle management' },
              { icon: Shield, text: 'Enterprise-grade security & two-factor auth' },
              { icon: Zap, text: 'Real-time payroll & attendance tracking' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon size={16} className="text-indigo-300" />
                </div>
                <span className="text-indigo-100 text-sm">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-indigo-300/50 text-xs">
          © {new Date().getFullYear()} HR Payroll SaaS. All rights reserved.
        </p>
      </motion.div>

      {/* ── Right Form Panel ─────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="flex-1 flex items-center justify-center p-8 bg-slate-950"
      >
        <div className="w-full max-w-md">
          {/* Logo on mobile */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
              <Building2 size={18} className="text-white" />
            </div>
            <span className="text-white font-bold text-lg">HR Payroll SaaS</span>
          </div>

          <AnimatePresence mode="wait">
            {!requires2FA ? (
              <motion.div
                key="login-form"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.3 }}
              >
                <h1 className="text-3xl font-bold text-white mb-2">Welcome back</h1>
                <p className="text-slate-400 mb-8">Sign in to your account to continue</p>

                <form onSubmit={handleLogin} className="space-y-5">
                  <div>
                    <label className="label">Username or Email</label>
                    <div className="relative">
                      <User
                        size={18}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Enter your username"
                        className="input pl-11"
                        autoFocus
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">Password</label>
                    <div className="relative">
                      <Lock
                        size={18}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="input pl-11 pr-11"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary w-full justify-center py-3 text-base"
                  >
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <ArrowRight size={18} />
                    )}
                    {loading ? 'Signing in…' : 'Sign In'}
                  </button>

                  <p className="text-center text-sm text-slate-500">
                    Don't have an account?{' '}
                    <Link
                      to="/register"
                      className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                    >
                      Register Company
                    </Link>
                  </p>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="otp-form"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.3 }}
              >
                <h1 className="text-3xl font-bold text-white mb-2">Verify Identity</h1>
                <p className="text-slate-400 mb-8">Enter the OTP sent to your registered email</p>

                <div className="flex items-center gap-3 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30 mb-6">
                  <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center shrink-0">
                    <Shield size={20} className="text-indigo-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Two-Factor Authentication</p>
                    <p className="text-xs text-slate-400">A 6-digit code was sent to your email</p>
                  </div>
                </div>

                <form onSubmit={handleVerifyOTP} className="space-y-5">
                  <div>
                    <label className="label">OTP Code</label>
                    <div className="relative">
                      <KeyRound
                        size={18}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="• • • • • •"
                        className="input pl-11 text-center tracking-[0.6em] text-2xl font-bold"
                        maxLength={6}
                        autoFocus
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={otpLoading || otp.length !== 6}
                    className="btn-primary w-full justify-center py-3 text-base"
                  >
                    {otpLoading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <CheckCircle size={18} />
                    )}
                    {otpLoading ? 'Verifying…' : 'Verify OTP'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRequires2FA(false);
                      setOtp('');
                    }}
                    className="w-full text-center text-sm text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    ← Back to login
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
