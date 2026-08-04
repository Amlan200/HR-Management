import React from 'react';

export default function GeofenceStatus({ distance, radius, loading, workMode = 'office' }) {
  if (loading) {
    return (
      <div className="geofence-status loading">
        <div className="geofence-ring pulse"></div>
        <span>Getting your location...</span>
      </div>
    );
  }
  if (distance === null) return null;

  // For WFH / Field: show informational GPS badge, no enforcement
  if (workMode !== 'office') {
    return (
      <div className="geofence-status wfh">
        <div className="geofence-ring-wrap">
          <svg viewBox="0 0 80 80" className="geofence-svg">
            <circle cx="40" cy="40" r="35" fill="none" stroke="#1e293b" strokeWidth="6" />
            <circle
              cx="40" cy="40" r="35"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="6"
              strokeDasharray={`${2 * Math.PI * 35}`}
              strokeDashoffset={`${2 * Math.PI * 35 * 0.25}`}
              strokeLinecap="round"
              style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
            />
            <text x="40" y="44" textAnchor="middle" fontSize="12" fill="#3b82f6" fontWeight="bold">
              📍
            </text>
          </svg>
        </div>
        <div className="geofence-info">
          <span className="geofence-label blue">📍 GPS Recorded</span>
          <span className="geofence-distance">
            {distance !== null ? `${Math.round(distance)}m from office` : 'Getting location...'}
          </span>
          <span className="badge badge-info" style={{marginTop:'0.25rem',display:'inline-block',fontSize:'0.7rem'}}>
            {workMode === 'wfh' ? 'WFH' : 'Field Work'} — No geofence required
          </span>
        </div>
      </div>
    );
  }

  // Office mode: enforce geofence
  const isInside = distance <= radius;
  const pct = Math.min(100, (distance / radius) * 100);

  return (
    <div className={`geofence-status ${isInside ? 'inside' : 'outside'}`}>
      <div className="geofence-ring-wrap">
        <svg viewBox="0 0 80 80" className="geofence-svg">
          <circle cx="40" cy="40" r="35" fill="none" stroke="#1e293b" strokeWidth="6" />
          <circle
            cx="40" cy="40" r="35"
            fill="none"
            stroke={isInside ? '#22c55e' : '#ef4444'}
            strokeWidth="6"
            strokeDasharray={`${2 * Math.PI * 35}`}
            strokeDashoffset={`${2 * Math.PI * 35 * (1 - pct / 100)}`}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.5s ease', transform: 'rotate(-90deg)', transformOrigin: 'center' }}
          />
          <text x="40" y="44" textAnchor="middle" fontSize="12" fill={isInside ? '#22c55e' : '#ef4444'} fontWeight="bold">
            {isInside ? '✓' : '✗'}
          </text>
        </svg>
      </div>
      <div className="geofence-info">
        <span className={`geofence-label ${isInside ? 'green' : 'red'}`}>
          {isInside ? '📍 Within office zone' : '🚫 Outside office zone'}
        </span>
        <span className="geofence-distance">
          {Math.round(distance)}m from office (limit: {radius}m)
        </span>
      </div>
    </div>
  );
}
