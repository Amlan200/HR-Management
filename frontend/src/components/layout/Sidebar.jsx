import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useCompany } from '../../context/CompanyContext';
import {
  LayoutDashboard,
  Users,
  User,
  MapPin,
  FileText,
  BarChart3,
  Calendar,
  ClipboardList,
  DollarSign,
  Upload,
  PieChart,
  Shield,
  ChevronDown,
  ChevronRight,
  LogOut,
  Building2,
  X,
  Settings,
} from 'lucide-react';
import { cn } from '../../lib/utils';

/* ── Nav Item ─────────────────────────────────────────────────────────────── */
function NavItem({ to, icon: Icon, label, end = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors duration-100 border-l-2',
          isActive
            ? 'bg-[#d0e2ff] text-[#0f62fe] border-[#0f62fe]'
            : 'text-[#525252] border-transparent hover:bg-[#f4f4f4] hover:text-[#161616] hover:border-[#8c8c8c]'
        )
      }
    >
      <Icon size={16} className="shrink-0" />
      <span>{label}</span>
    </NavLink>
  );
}

/* ── Section Header ───────────────────────────────────────────────────────── */
function SectionHeader({ label, isOpen, onToggle }) {
  return (
    <button
      onClick={onToggle}
      className="flex items-center justify-between w-full px-3 py-1.5 text-xs font-semibold text-[#8c8c8c] uppercase tracking-widest hover:text-[#161616] transition-colors"
    >
      <span>{label}</span>
      {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
    </button>
  );
}

/* ── Sidebar ──────────────────────────────────────────────────────────────── */
export default function Sidebar({ mobileOpen, onMobileClose }) {
  const { user, logout, isAdmin, isHR } = useAuth();
  const { company } = useCompany();
  const navigate = useNavigate();
  const [attendanceOpen, setAttendanceOpen] = useState(true);
  const [leaveOpen, setLeaveOpen] = useState(true);
  const [payrollOpen, setPayrollOpen] = useState(true);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U';
  const companyName = company?.company_name || 'HR Payroll';

  const sidebarContent = (
    <div className="flex flex-col h-full" style={{ backgroundColor: '#ffffff' }}>

      {/* ── Header — Company Brand ───────────────────────────────────────── */}
      <div
        className="flex items-center gap-3 px-4 py-4"
        style={{ borderBottom: '1px solid #e0e0e0' }}
      >
        <div
          className="w-9 h-9 flex items-center justify-center shrink-0"
          style={{ backgroundColor: '#0f62fe' }}
        >
          {company?.company_logo ? (
            <img
              src={`/uploads/${company.company_logo}`}
              alt="logo"
              className="w-full h-full object-cover"
            />
          ) : (
            <Building2 size={18} color="#ffffff" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: '#161616' }}>
            {companyName}
          </p>
          <p className="text-xs" style={{ color: '#8c8c8c' }}>
            Management System
          </p>
        </div>
        {mobileOpen !== undefined && (
          <button
            onClick={onMobileClose}
            className="lg:hidden"
            style={{ color: '#525252' }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* ── Navigation ──────────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto py-4 space-y-1">
        {/* Main */}
        <div className="mb-3">
          <p className="px-3 mb-1.5 text-xs font-semibold uppercase tracking-widest" style={{ color: '#8c8c8c' }}>
            Main
          </p>
          <NavItem to="/" icon={LayoutDashboard} label="Dashboard" end />
          {isHR() && <NavItem to="/employees" icon={Users} label="Employees" />}
          {user?.role === 'employee' && (
            <NavItem to="/self-service" icon={User} label="My Profile" />
          )}
        </div>

        {/* Attendance */}
        <div className="mb-1">
          <SectionHeader
            label="Attendance"
            isOpen={attendanceOpen}
            onToggle={() => setAttendanceOpen((o) => !o)}
          />
          <AnimatePresence initial={false}>
            {attendanceOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden space-y-0.5 mt-1"
              >
                <NavItem to="/attendance" icon={MapPin} label="Mark Attendance" end />
                <NavItem to="/attendance/correction" icon={FileText} label="Correction" />
                {isHR() && (
                  <>
                    <NavItem to="/attendance/admin" icon={ClipboardList} label="Attendance Logs" />
                    <NavItem to="/attendance/reports" icon={BarChart3} label="Reports" />
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Leave */}
        <div className="mb-1">
          <SectionHeader
            label="Leave"
            isOpen={leaveOpen}
            onToggle={() => setLeaveOpen((o) => !o)}
          />
          <AnimatePresence initial={false}>
            {leaveOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden space-y-0.5 mt-1"
              >
                <NavItem to="/leave" icon={Calendar} label="My Leave" end />
                {isHR() && (
                  <NavItem to="/leave/admin" icon={ClipboardList} label="Leave Admin" />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Payroll */}
        {isHR() && (
          <div className="mb-1">
            <SectionHeader
              label="Payroll"
              isOpen={payrollOpen}
              onToggle={() => setPayrollOpen((o) => !o)}
            />
            <AnimatePresence initial={false}>
              {payrollOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden space-y-0.5 mt-1"
                >
                  <NavItem to="/payroll" icon={DollarSign} label="Payroll Engine" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Tools */}
        {isHR() && (
          <div className="mb-1">
            <p className="px-3 mb-1.5 mt-3 text-xs font-semibold uppercase tracking-widest" style={{ color: '#8c8c8c' }}>
              Tools
            </p>
            <NavItem to="/import" icon={Upload} label="Import / Export" />
            <NavItem to="/reports" icon={PieChart} label="Reports" />
          </div>
        )}

        {/* Admin */}
        {isAdmin() && (
          <div className="mb-1">
            <p className="px-3 mb-1.5 mt-3 text-xs font-semibold uppercase tracking-widest" style={{ color: '#8c8c8c' }}>
              Administration
            </p>
            <NavItem to="/audit" icon={Shield} label="Audit Logs" />
            <NavItem to="/setup" icon={Settings} label="Company Setup" />
          </div>
        )}
      </nav>

      {/* ── Footer — User Info ───────────────────────────────────────────── */}
      <div style={{ borderTop: '1px solid #e0e0e0' }} className="px-4 py-4">
        <div className="flex items-center gap-3 mb-3">
          <div
            className="w-8 h-8 flex items-center justify-center text-xs font-bold shrink-0"
            style={{ backgroundColor: '#0f62fe', color: '#ffffff', borderRadius: '50%' }}
          >
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" style={{ color: '#161616' }}>
              {user?.username}
            </p>
            <p className="text-xs capitalize" style={{ color: '#8c8c8c' }}>
              {user?.role?.replace('_', ' ')}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm transition-colors duration-100"
          style={{ color: '#525252' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#fff1f1';
            e.currentTarget.style.color = '#da1e28';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = '#525252';
          }}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0"
        style={{ backgroundColor: '#ffffff', borderRight: '1px solid #e0e0e0' }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-40 lg:hidden"
              onClick={onMobileClose}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}
              className="fixed left-0 top-0 h-full w-72 z-50 lg:hidden flex flex-col"
              style={{ backgroundColor: '#ffffff', borderRight: '1px solid #e0e0e0' }}
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
