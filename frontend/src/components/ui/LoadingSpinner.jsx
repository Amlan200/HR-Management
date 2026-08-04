import React from 'react';

export default function LoadingSpinner({ size = 'md', text }) {
  const sizeClass = size === 'sm' ? 'spinner-sm' : size === 'lg' ? 'spinner-lg' : '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <div className={`spinner ${sizeClass}`}></div>
      {text && <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>{text}</span>}
    </div>
  );
}
