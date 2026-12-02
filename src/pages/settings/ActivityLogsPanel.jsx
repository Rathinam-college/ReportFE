import React, { useState, useEffect, useCallback } from 'react';
import { Activity, RefreshCw, Search, ChevronLeft, ChevronRight } from 'lucide-react';

const ACTION_BADGES = {
  VIEW: { label: 'View', bg: '#EAF0FF', color: '#2F4BB8', border: '#bfdbfe' },
  ENTRY: { label: 'Entry / Save', bg: '#E4F6EC', color: '#0F6B3A', border: '#bbf7d0' },
  UPDATE: { label: 'Update', bg: '#FFF1DD', color: '#8A4A00', border: '#fde68a' },
  DELETE: { label: 'Delete', bg: '#FBE3E3', color: '#A32626', border: '#fecaca' },
  LOGIN: { label: 'Login', bg: '#EFE9FB', color: '#5B34B5', border: '#ddd6fe' }
};

export default function ActivityLogsPanel({ users = [] }) {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(10); // Min 10, Max 50
  const [offset, setOffset] = useState(0);
  const [actionFilter, setActionFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        action: actionFilter,
        module: moduleFilter,
        user_id: userFilter,
        search: searchTerm.trim()
      });
      const res = await fetch(`/api/logs?${qs.toString()}`);
      const data = await res.json();
      if (data?.status === 'success') {
        setLogs(data.logs || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      console.warn('[ActivityLogsPanel] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [limit, offset, actionFilter, moduleFilter, userFilter, searchTerm]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const formatDateTime = (iso) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const startIdx = total === 0 ? 0 : offset + 1;
  const endIdx = Math.min(total, offset + logs.length);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header & Filters */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '20px 24px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: '#EAF0FF',
              color: '#14245C',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Activity size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                System Activity Logs (All Pages — View, Entry &amp; Update)
              </h3>
              <p style={{ fontSize: '12.5px', color: '#64748b', margin: '2px 0 0 0' }}>
                Tracks who viewed, entered/saved, updated, or deleted records across all portal modules.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '9999px',
              backgroundColor: '#14245C',
              color: '#ffffff',
              border: 'none',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh Logs</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#f8fafc',
            padding: '7px 12px',
            borderRadius: '9999px',
            border: '1px solid #cbd5e1',
            minWidth: '220px',
            flex: 1
          }}>
            <Search size={14} color="#64748b" />
            <input
              type="text"
              placeholder="Search user, page, or details..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setOffset(0);
              }}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12.5px', width: '100%', color: '#0f172a', fontWeight: '600' }}
            />
          </div>

          <select
            aria-label="Filter by user"
            value={userFilter}
            onChange={(e) => {
              setUserFilter(e.target.value);
              setOffset(0);
            }}
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              color: '#14245C',
              cursor: 'pointer'
            }}
          >
            <option value="all">All Users</option>
            {users.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.full_name || u.username} (@{u.username})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setOffset(0);
            }}
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              color: '#14245C',
              cursor: 'pointer'
            }}
          >
            <option value="all">All Actions</option>
            <option value="VIEW">View</option>
            <option value="ENTRY">Entry / Save</option>
            <option value="UPDATE">Update</option>
            <option value="DELETE">Delete</option>
            <option value="LOGIN">Login</option>
          </select>

          <select
            aria-label="Filter by module"
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setOffset(0);
            }}
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              color: '#14245C',
              cursor: 'pointer'
            }}
          >
            <option value="all">All Pages / Modules</option>
            <option value="food">Food</option>
            <option value="hostel">Hostel</option>
            <option value="transport">Transport</option>
            <option value="audit">Audit</option>
            <option value="cctv">CCTV</option>
            <option value="purchase">Purchase</option>
            <option value="store">Store</option>
            <option value="asset_audit">Asset Audit</option>
            <option value="master_data">Master Data</option>
            <option value="admin">Admin / Settings</option>
          </select>

          {/* Min 10 to Max 50 Logs Per Page Selector */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>Show logs:</span>
            <select
              aria-label="Logs per page"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setOffset(0);
              }}
              style={{
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1.5px solid #14245C',
                backgroundColor: '#f8fafc',
                fontSize: '12.5px',
                fontWeight: '800',
                color: '#14245C',
                cursor: 'pointer'
              }}
            >
              <option value={10}>10 (Min)</option>
              <option value={20}>20</option>
              <option value={30}>30</option>
              <option value={40}>40</option>
              <option value={50}>50 (Max)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '900px' }}>
            <thead>
              <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                <th style={{ padding: '12px 14px', textAlign: 'left', width: '185px' }}>Time</th>
                <th style={{ padding: '12px 14px', textAlign: 'left', width: '140px' }}>Username</th>
                <th style={{ padding: '12px 14px', textAlign: 'left', width: '180px' }}>User</th>
                <th style={{ padding: '12px 14px', textAlign: 'center', width: '120px' }}>Action</th>
                <th style={{ padding: '12px 14px', textAlign: 'left', width: '210px' }}>Page / Module</th>
                <th style={{ padding: '12px 14px', textAlign: 'left' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                    Loading activity logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                    No activity logs recorded yet matching these filters.
                  </td>
                </tr>
              ) : logs.map((row, idx) => {
                const badge = ACTION_BADGES[row.action] || { label: row.action, bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
                return (
                  <tr key={row.id || idx} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    <td style={{ padding: '10px 14px', color: '#475569', fontSize: '11.5px', fontWeight: '600', whiteSpace: 'nowrap' }}>
                      {formatDateTime(row.created_at)}
                    </td>
                    <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                      {row.username ? (
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          backgroundColor: '#eff6ff',
                          border: '1px solid #bfdbfe',
                          color: '#1d4ed8',
                          fontSize: '11.5px',
                          fontWeight: '800',
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        }}>
                          @{row.username}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '11.5px', fontWeight: '600' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ fontWeight: '800', color: '#0f172a' }}>{row.full_name || row.username || 'System'}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {row.role ? row.role : 'auto'}
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 10px',
                        borderRadius: '9999px',
                        fontSize: '11px',
                        fontWeight: '800',
                        backgroundColor: badge.bg,
                        color: badge.color,
                        border: `1px solid ${badge.border}`
                      }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: '700', color: '#14245C' }}>
                      {row.page}
                    </td>
                    <td style={{ padding: '10px 14px', color: '#334155', fontFamily: 'monospace', fontSize: '11.5px' }}>
                      {row.details || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div style={{
          padding: '12px 18px',
          backgroundColor: '#f8fafc',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          fontSize: '12px',
          color: '#475569',
          fontWeight: '700'
        }}>
          <span>Showing {startIdx}–{endIdx} of {total} logs (Min 10 / Max 50 per page)</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset((prev) => Math.max(0, prev - limit))}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1',
                backgroundColor: offset === 0 ? '#f1f5f9' : '#ffffff',
                color: offset === 0 ? '#94a3b8' : '#14245C',
                fontWeight: '700', cursor: offset === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={offset + limit >= total}
              onClick={() => setOffset((prev) => prev + limit)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1',
                backgroundColor: offset + limit >= total ? '#f1f5f9' : '#ffffff',
                color: offset + limit >= total ? '#94a3b8' : '#14245C',
                fontWeight: '700', cursor: offset + limit >= total ? 'not-allowed' : 'pointer'
              }}
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
