import React from 'react';

const BADGE_MAP = {
  active: { label: 'Active', className: 'badge-active' },
  inactive: { label: 'Inactive', className: 'badge-inactive' },
  terminated: { label: 'Terminated', className: 'badge-terminated' },
  admin: { label: 'Admin', className: 'badge-admin' },
  hr_manager: { label: 'HR Manager', className: 'badge-hr_manager' },
  employee: { label: 'Employee', className: 'badge-employee' },
};

export default function Badge({ type, label }) {
  const config = BADGE_MAP[type] || { label: type || label || 'Unknown', className: 'badge-inactive' };
  return (
    <span className={`badge ${config.className}`}>
      <span className="badge-dot"></span>
      {label || config.label}
    </span>
  );
}
