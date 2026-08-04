import React from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, Menu, Calendar } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { format } from 'date-fns';

const BREADCRUMB_MAP = {
  '/': 'Dashboard',
  '/employees': 'Employees',
  '/attendance': 'Attendance',
  '/attendance/admin': 'Attendance Logs',
  '/attendance/reports': 'Attendance Reports',
  '/attendance/correction': 'Correction Request',
  '/payroll': 'Payroll Engine',
  '/leave': 'My Leave',
  '/leave/admin': 'Leave Admin',
  '/reports': 'Reports',
  '/audit': 'Audit Logs',
  '/import': 'Import / Export',
  '/self-service': 'My Profile',
  '/setup': 'Company Setup',
};

export default function Navbar({ onMenuToggle }) {
  const location = useLocation();
  const { company } = useCompany();
  const pageName = BREADCRUMB_MAP[location.pathname] || 'Page';
  const today = format(new Date(), 'EEEE, d MMM yyyy');

  return (
    <header
      className="sticky top-0 z-30 flex items-center justify-between px-6 py-0"
      style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e0e0e0',
        minHeight: '48px',
      }}
    >
      {/* Left: Hamburger + Breadcrumb */}
      <div className="flex items-center gap-4 h-12">
        <button
          onClick={onMenuToggle}
          className="lg:hidden transition-colors duration-100"
          style={{ color: '#525252' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#161616')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#525252')}
        >
          <Menu size={20} />
        </button>
        <div>
          <p className="text-xs" style={{ color: '#8c8c8c', letterSpacing: '0.32px' }}>
            {company?.company_name || 'HR Payroll'}
          </p>
          <h1 className="text-sm font-semibold leading-tight" style={{ color: '#161616' }}>
            {pageName}
          </h1>
        </div>
      </div>

      {/* Right: Date + Notification */}
      <div className="flex items-center gap-2">
        <div
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs"
          style={{
            color: '#525252',
            backgroundColor: '#f4f4f4',
            border: '1px solid #e0e0e0',
            letterSpacing: '0.16px',
          }}
        >
          <Calendar size={13} />
          <span>{today}</span>
        </div>

        <button
          className="relative w-8 h-8 flex items-center justify-center transition-colors duration-100"
          style={{
            color: '#525252',
            backgroundColor: '#f4f4f4',
            border: '1px solid #e0e0e0',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#e0e0e0';
            e.currentTarget.style.color = '#161616';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#f4f4f4';
            e.currentTarget.style.color = '#525252';
          }}
        >
          <Bell size={16} />
          {/* Unread indicator */}
          <span
            className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: '#0f62fe' }}
          />
        </button>
      </div>
    </header>
  );
}
