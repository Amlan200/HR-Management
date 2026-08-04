import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/axiosInstance';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Pagination from '../components/ui/Pagination';

const ACTIONS = ['', 'CREATE', 'UPDATE', 'DELETE', 'RESTORE'];

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filterAction, setFilterAction] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expanded, setExpanded] = useState(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page,
        limit: 20,
        ...(filterAction && { action: filterAction }),
        ...(filterUser && { user: filterUser }),
        ...(dateFrom && { date_from: dateFrom }),
        ...(dateTo && { date_to: dateTo }),
      });
      const res = await api.get(`/audit?${params}`);
      const data = res.data.data || res.data;
      setLogs(data.logs || []);
      setPagination(data.pagination || null);
    } catch (err) {
      console.error('Audit fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [page, filterAction, filterUser, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const clearFilters = () => {
    setFilterAction('');
    setFilterUser('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-primary)' }}>Audit Log</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>
          Complete record of all system changes and actions
        </p>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="form-control"
            style={{ width: 'auto', minWidth: '140px' }}
            value={filterAction}
            onChange={(e) => { setFilterAction(e.target.value); setPage(1); }}
            id="audit-filter-action"
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>{a || 'All Actions'}</option>
            ))}
          </select>

          <input
            className="form-control"
            style={{ width: 'auto', minWidth: '160px' }}
            placeholder="Filter by user..."
            value={filterUser}
            onChange={(e) => { setFilterUser(e.target.value); setPage(1); }}
            id="audit-filter-user"
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>From:</label>
            <input
              type="date"
              className="form-control"
              style={{ width: 'auto' }}
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              id="audit-date-from"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>To:</label>
            <input
              type="date"
              className="form-control"
              style={{ width: 'auto' }}
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              id="audit-date-to"
            />
          </div>

          {(filterAction || filterUser || dateFrom || dateTo) && (
            <button className="btn btn-ghost btn-sm" onClick={clearFilters}>
              ✕ Clear Filters
            </button>
          )}

          <button className="btn btn-ghost btn-sm" onClick={fetchLogs} style={{ marginLeft: 'auto' }}>
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Logs */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center' }}>
            <LoadingSpinner size="lg" text="Loading audit logs..." />
          </div>
        ) : logs.length === 0 ? (
          <div className="empty-state" style={{ padding: '60px' }}>
            <div className="empty-state-icon">📋</div>
            <div className="empty-state-title">No audit logs found</div>
            <div className="empty-state-text">Try adjusting the filters or date range.</div>
          </div>
        ) : (
          <>
            <div className="table-wrapper" style={{ border: 'none', borderRadius: 'var(--radius-lg)' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Employee</th>
                    <th>Changed By</th>
                    <th>Changes</th>
                    <th style={{ textAlign: 'center' }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <React.Fragment key={log.id}>
                      <tr>
                        <td className="muted" style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                          {new Date(log.created_at).toLocaleString('en-US', {
                            month: 'short', day: 'numeric', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </td>
                        <td>
                          <span className={`audit-action audit-${log.action}`}>{log.action}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, fontSize: '13px' }}>{log.employee_name || '—'}</div>
                          {log.employee_id_code && (
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                              {log.employee_id_code}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '13px', fontWeight: 500 }}>{log.changed_by_username}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.changed_by_role}</div>
                        </td>
                        <td>
                          {log.changes && Object.keys(log.changes).length > 0 ? (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              {Object.keys(log.changes).join(', ')}
                            </span>
                          ) : (
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {log.changes && Object.keys(log.changes).length > 0 && (
                            <button
                              className="btn btn-ghost btn-sm btn-icon"
                              onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                              title="View changes"
                            >
                              {expanded === log.id ? '▲' : '▼'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {expanded === log.id && log.changes && (
                        <tr>
                          <td colSpan={6} style={{ padding: '0 16px 16px', background: 'rgba(15,23,42,0.3)' }}>
                            <div className="diff-viewer">
                              {Object.entries(log.changes).map(([field, change]) => (
                                <div key={field} style={{ marginBottom: '6px', paddingBottom: '6px', borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                                  <div style={{ color: 'var(--color-info)', fontSize: '11px', fontWeight: 700, marginBottom: '2px' }}>
                                    {field.toUpperCase()}
                                  </div>
                                  {change.old !== undefined && (
                                    <div className="diff-old">- {String(change.old || '(empty)')}</div>
                                  )}
                                  {change.new !== undefined && (
                                    <div className="diff-new">+ {String(change.new || '(empty)')}</div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '0 20px' }}>
              <Pagination pagination={pagination} onPageChange={setPage} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
