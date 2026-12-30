import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Building2, RefreshCw, Download, FileSpreadsheet, Copy, Check, ExternalLink,
  Search, Trash2, AlertTriangle, CheckCircle2, X, Save, Calendar, Filter, Lock, Mail
} from 'lucide-react';
import { APP_BASE } from '../../../utils/api';

const STATUS_BADGE = {
  New: { bg: '#EAF0FF', color: '#1E3A8A', border: '#BFDBFE' },
  Reviewed: { bg: '#FEF3C7', color: '#92400E', border: '#FCD34D' },
  Completed: { bg: '#E4F6EC', color: '#0F6B3A', border: '#86EFAC' },
  Resolved: { bg: '#E4F6EC', color: '#0F6B3A', border: '#86EFAC' }
};

const fmtDateDot = (iso) => {
  if (!iso) return '—';
  const s = String(iso);
  return s.length >= 16 ? `${s.slice(0, 10)} · ${s.slice(11, 16)}` : s;
};

const fmtMonthLabel = (ym) => {
  if (!ym || !/^\d{4}-\d{2}$/.test(String(ym))) return ym || '';
  const [yr, mo] = String(ym).split('-').map(Number);
  const dt = new Date(yr, mo - 1, 1);
  return Number.isNaN(dt.getTime()) ? ym : dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const getTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getThisMonthIso = () => getTodayIso().slice(0, 7);

const scoreColor = (n) => {
  if (n === null || n === undefined || n === '') return { bg: '#F1F5F9', color: '#64748B', bar: '#CBD5E1' };
  const v = Number(n);
  if (v <= 4) return { bg: '#FDE8E8', color: '#991B1B', bar: '#DC2626' };
  if (v <= 7) return { bg: '#FEF3C7', color: '#92400E', bar: '#F59E0B' };
  return { bg: '#E4F6EC', color: '#0F6B3A', bar: '#16A34A' };
};

export default function HostelFeedbackDashboard({ currentUser = null }) {
  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';
  const [rows, setRows] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    total_all: 0,
    filtered_count: 0,
    avg_overall: 0,
    boys_count: 0,
    boys_avg: 0,
    girls_count: 0,
    girls_avg: 0,
    new_count: 0,
    reviewed_count: 0,
    resolved_count: 0,
    low_count: 0,
    question_stats: [],
    by_hostel: [],
    available_months: []
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const [monthFilter, setMonthFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [blockFilter, setBlockFilter] = useState('all');
  const [subTypeFilter, setSubTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedRow, setSelectedRow] = useState(null);
  const [editStatus, setEditStatus] = useState('New');
  const [editNote, setEditNote] = useState('');
  const [closeNoteError, setCloseNoteError] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const inFlightRef = useRef(false);

  const baseFormUrl = useMemo(() => {
    if (typeof window === 'undefined') return `${APP_BASE}/#hostel-feedback`;
    return `${window.location.origin}${APP_BASE}/#hostel-feedback`;
  }, []);
  const boysFormUrl = `${baseFormUrl}?category=Boys`;
  const girlsFormUrl = `${baseFormUrl}?category=Girls`;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const buildQueryParams = useCallback(() => {
    const qs = new URLSearchParams();
    if (monthFilter !== 'all') qs.set('month', monthFilter);
    if (dateFrom) qs.set('date_from', dateFrom);
    if (dateTo) qs.set('date_to', dateTo);
    if (catFilter !== 'all') qs.set('category', catFilter);
    if (blockFilter !== 'all') qs.set('hostel_name', blockFilter);
    if (subTypeFilter !== 'all') qs.set('submission_type', subTypeFilter);
    if (statusFilter !== 'all') qs.set('status', statusFilter);
    if (ratingFilter !== 'all') qs.set('rating_bucket', ratingFilter);
    if (searchTerm.trim()) qs.set('search', searchTerm.trim());
    return qs.toString();
  }, [monthFilter, dateFrom, dateTo, catFilter, blockFilter, subTypeFilter, statusFilter, ratingFilter, searchTerm]);

  const loadResponses = useCallback(async (opts = {}) => {
    const silent = Boolean(opts?.silent);
    if (silent && inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }
    try {
      const qs = buildQueryParams();
      const res = await fetch(`/api/hostel/feedback/responses${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Failed to load hostel feedback');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.questions)) setQuestions(data.questions);
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (silent) setErrorMsg('');
    } catch (err) {
      if (!silent) setErrorMsg(err.message || 'Could not load hostel feedback.');
    } finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    loadResponses({ silent: false });
  }, [loadResponses]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      loadResponses({ silent: true });
    }, 5000);
    return () => clearInterval(id);
  }, [autoRefresh, loadResponses]);

  const copyLink = async (key, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      showToast(`${key} Hostel form link copied!`);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      window.prompt('Copy this hostel feedback link:', url);
    }
  };

  const handleOpenDetail = (r) => {
    setSelectedRow(r);
    setEditStatus(r.status || 'New');
    setEditNote(r.admin_note || '');
    setCloseNoteError('');
  };

  const handleSaveReview = async () => {
    if (!selectedRow) return;
    const wasClosed = selectedRow.status === 'Completed' || selectedRow.status === 'Resolved';
    if (wasClosed && !isAdmin) {
      setCloseNoteError('This feedback is already completed. Only an Admin can edit or reopen it.');
      return;
    }
    const trimmed = String(editNote || '').trim();
    if ((editStatus === 'Completed' || editStatus === 'Resolved') && !trimmed) {
      setCloseNoteError('Please enter a closing / resolution remark before marking as Completed.');
      return;
    }
    setSavingId(selectedRow.id);
    setCloseNoteError('');
    try {
      const res = await fetch(`/api/hostel/feedback/responses/${selectedRow.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editStatus, admin_note: trimmed })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Update failed');
      if (data.resolution_email_status === 'sent') {
        showToast(`Marked ${editStatus} · Closure email sent ✓ to ${selectedRow.email}`);
      } else if (data.resolution_email_status) {
        showToast(`Marked ${editStatus} · Mail ${data.resolution_email_status}: ${data.resolution_email_error || 'Check Admin → Email Settings'}`);
      } else {
        showToast(`Updated ${selectedRow.ticket_ref} to ${editStatus}`);
      }
      setSelectedRow(null);
      await loadResponses();
    } catch (err) {
      setCloseNoteError(err.message || 'Could not update response');
    } finally {
      setSavingId(null);
    }
  };

  const handleResendCompletionMail = async (row) => {
    setSavingId(row.id);
    setCloseNoteError('');
    try {
      const res = await fetch(`/api/hostel/feedback/responses/${row.id}/resend-completion-email`, {
        method: 'POST'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not resend completion email');
      if (data.resolution_email_status === 'sent') {
        showToast(`Closure email resent ✓ to ${row.email}`);
      } else {
        setCloseNoteError(`Mail ${data.resolution_email_status || 'failed'}: ${data.resolution_email_error || 'Check Admin → Email Settings'}`);
      }
      await loadResponses();
      setSelectedRow((prev) => prev && prev.id === row.id
        ? { ...prev, resolution_email_status: data.resolution_email_status || prev.resolution_email_status, resolution_email_error: data.resolution_email_error || '' }
        : prev);
    } catch (err) {
      setCloseNoteError(err.message || 'Could not resend completion email');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (r) => {
    if (!window.confirm(`Delete hostel feedback ${r.ticket_ref}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/hostel/feedback/responses/${r.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Delete failed');
      showToast(`Deleted ${r.ticket_ref}`);
      if (selectedRow?.id === r.id) setSelectedRow(null);
      await loadResponses();
    } catch (err) {
      alert(err.message || 'Could not delete response');
    }
  };

  const availableMonths = useMemo(() => {
    const list = Array.isArray(summary.available_months) ? [...summary.available_months] : [];
    const thisMo = getThisMonthIso();
    if (!list.includes(thisMo)) list.unshift(thisMo);
    return Array.from(new Set(list)).sort().reverse();
  }, [summary.available_months]);

  const hostelBlockChoices = useMemo(() => {
    const set = new Set((summary.by_hostel || []).map((b) => b.hostel_name));
    ['Kings 1', 'Kings 2', 'Kings 3', 'Kings 4', 'Westend', 'Divas 1', 'Divas 2', 'Divas 2 Extension'].forEach((b) => set.add(b));
    return Array.from(set).sort();
  }, [summary.by_hostel]);

  const periodActive = monthFilter !== 'all' || Boolean(dateFrom) || Boolean(dateTo);
  const filtersActive = periodActive || catFilter !== 'all' || blockFilter !== 'all' || subTypeFilter !== 'all' || statusFilter !== 'all' || ratingFilter !== 'all' || Boolean(searchTerm.trim());

  const clearAllFilters = () => {
    setMonthFilter('all');
    setDateFrom('');
    setDateTo('');
    setCatFilter('all');
    setBlockFilter('all');
    setSubTypeFilter('all');
    setStatusFilter('all');
    setRatingFilter('all');
    setSearchTerm('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {toast && (
        <div style={{
          position: 'fixed', bottom: '20px', right: '20px', zIndex: 1200,
          backgroundColor: '#14245C', color: '#ffffff', padding: '10px 18px',
          borderRadius: '12px', fontSize: '13px', fontWeight: '700',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)', display: 'inline-flex', alignItems: 'center', gap: '8px'
        }}>
          <CheckCircle2 size={16} color="#86EFAC" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Student Links */}
      <div className="sticky-dashboard-master-header" style={{
        backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2',
        padding: '18px 22px', boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)',
        display: 'flex', flexDirection: 'column', gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '13px',
              background: 'linear-gradient(135deg, #14245C 0%, #74236C 100%)',
              color: '#F5A524', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <Building2 size={21} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#14245C', letterSpacing: '-0.02em' }}>
                  Hostel Feedback Responses
                </h1>
                <span style={{ fontSize: '11.5px', fontWeight: '800', padding: '3px 10px', borderRadius: '9999px', backgroundColor: '#FFF8EA', color: '#8A4A00', border: '1px solid #F5A524' }}>
                  {summary.total} Total
                </span>
                <button
                  type="button"
                  onClick={() => setAutoRefresh((v) => !v)}
                  style={{
                    fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '9999px',
                    backgroundColor: autoRefresh ? '#E4F6EC' : '#F1F5F9',
                    color: autoRefresh ? '#0F6B3A' : '#64748B',
                    border: autoRefresh ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                    display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer'
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: autoRefresh ? '#16A34A' : '#94A3B8', display: 'inline-block' }} />
                  <span>{autoRefresh ? `Live · 5s${lastUpdated ? ` (${lastUpdated})` : ''}` : 'Live Paused'}</span>
                </button>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: '500' }}>
                Boys &amp; Girls Hostel welfare ratings (1–10 scale), cleaning, water, safety &amp; maintenance tracking
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => loadResponses({ silent: false })} style={{ minHeight: '38px', padding: '7px 13px', borderRadius: '10px', border: '1px solid #D5DCEE', backgroundColor: '#ffffff', color: '#14245C', fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button type="button" onClick={() => window.open(`${APP_BASE}/api/hostel/feedback/export-excel?${buildQueryParams()}`, '_blank', 'noopener,noreferrer')} style={{ minHeight: '38px', padding: '7px 14px', borderRadius: '10px', border: '1.5px solid #0F6B3A', backgroundColor: '#0F6B3A', color: '#ffffff', fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <FileSpreadsheet size={15} /> Export Excel (.xlsx)
            </button>
            <button type="button" onClick={() => window.open(`${APP_BASE}/api/hostel/feedback/export?${buildQueryParams()}`, '_blank', 'noopener,noreferrer')} style={{ minHeight: '38px', padding: '7px 12px', borderRadius: '10px', border: '1px solid #D5DCEE', backgroundColor: '#ffffff', color: '#14245C', fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
              <Download size={14} /> CSV
            </button>
            <a href={baseFormUrl} target="_blank" rel="noopener noreferrer" style={{ minHeight: '38px', padding: '7px 16px', borderRadius: '10px', backgroundColor: '#F5A524', color: '#14245C', textDecoration: 'none', fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ExternalLink size={14} /> Open Student Form
            </a>
          </div>
        </div>

        {/* Shareable links bar: All / Boys / Girls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE', borderRadius: '12px', padding: '10px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 260px' }}>
            <span style={{ fontSize: '10.5px', fontWeight: '800', textTransform: 'uppercase', backgroundColor: '#14245C', color: '#F5A524', padding: '3px 8px', borderRadius: '6px', flexShrink: 0 }}>
              Student Form Link
            </span>
            <code style={{ fontSize: '12.5px', color: '#1E293B', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {baseFormUrl}
            </code>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => copyLink('All', baseFormUrl)} style={{ minHeight: '32px', padding: '4px 11px', borderRadius: '8px', border: '1px solid #14245C', backgroundColor: copiedKey === 'All' ? '#18A058' : '#14245C', color: '#fff', fontSize: '11.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              {copiedKey === 'All' ? <Check size={12} /> : <Copy size={12} />} All
            </button>
            <button type="button" onClick={() => copyLink('Boys', boysFormUrl)} style={{ minHeight: '32px', padding: '4px 11px', borderRadius: '8px', border: '1px solid #BFDBFE', backgroundColor: copiedKey === 'Boys' ? '#18A058' : '#EFF6FF', color: copiedKey === 'Boys' ? '#fff' : '#1E3A8A', fontSize: '11.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              {copiedKey === 'Boys' ? <Check size={12} /> : <Copy size={12} />} Boys Link
            </button>
            <button type="button" onClick={() => copyLink('Girls', girlsFormUrl)} style={{ minHeight: '32px', padding: '4px 11px', borderRadius: '8px', border: '1px solid #FBCFE8', backgroundColor: copiedKey === 'Girls' ? '#18A058' : '#FDF2F8', color: copiedKey === 'Girls' ? '#fff' : '#831843', fontSize: '11.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              {copiedKey === 'Girls' ? <Check size={12} /> : <Copy size={12} />} Girls Link
            </button>
          </div>
        </div>
      </div>

      {/* Period Filter Bar */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #DCE3F2', padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase' }}>
            <Calendar size={14} color="#2F4BB8" /> Report Period
          </span>
          <select value={monthFilter} onChange={(e) => { setMonthFilter(e.target.value); setDateFrom(''); setDateTo(''); }} style={{ minHeight: '35px', padding: '4px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C' }}>
            <option value="all">All Months</option>
            {availableMonths.map((ym) => <option key={ym} value={ym}>{fmtMonthLabel(ym)}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setMonthFilter('all'); }} style={{ minHeight: '35px', padding: '4px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C' }} />
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setMonthFilter('all'); }} style={{ minHeight: '35px', padding: '4px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => { const t = getTodayIso(); setMonthFilter('all'); setDateFrom(t); setDateTo(t); }} style={{ minHeight: '31px', padding: '4px 11px', borderRadius: '9999px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}>Today</button>
          <button type="button" onClick={() => { setMonthFilter(getThisMonthIso()); setDateFrom(''); setDateTo(''); }} style={{ minHeight: '31px', padding: '4px 11px', borderRadius: '9999px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}>This Month</button>
          {periodActive && (
            <button type="button" onClick={() => { setMonthFilter('all'); setDateFrom(''); setDateTo(''); }} style={{ minHeight: '31px', padding: '4px 11px', borderRadius: '9999px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}>Clear Dates</button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#14245C', color: '#ffffff', borderRadius: '16px', padding: '18px 20px' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#CBD5E1', textTransform: 'uppercase' }}>Overall Satisfaction</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '6px' }}>
            <span style={{ fontSize: '32px', fontWeight: '900', color: '#F5A524' }}>{summary.total > 0 ? summary.avg_overall.toFixed(2) : '—'}</span>
            <span style={{ fontSize: '13px', color: '#E2E8F0', fontWeight: '700' }}>/ 10</span>
          </div>
          <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '4px' }}>Across {summary.total} submission{summary.total === 1 ? '' : 's'}</div>
        </div>

        <div style={{ backgroundColor: '#EFF6FF', borderRadius: '16px', padding: '18px 20px', border: '1px solid #BFDBFE' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#1E3A8A', textTransform: 'uppercase' }}>Boys Hostel</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#1E3A8A', marginTop: '6px' }}>{summary.boys_count}</div>
          <div style={{ fontSize: '12px', color: '#1E40AF', marginTop: '4px', fontWeight: '600' }}>Avg: {summary.boys_count > 0 ? `${summary.boys_avg.toFixed(2)} / 10` : '—'}</div>
        </div>

        <div style={{ backgroundColor: '#FDF2F8', borderRadius: '16px', padding: '18px 20px', border: '1px solid #FBCFE8' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#831843', textTransform: 'uppercase' }}>Girls Hostel</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#831843', marginTop: '6px' }}>{summary.girls_count}</div>
          <div style={{ fontSize: '12px', color: '#9D174D', marginTop: '4px', fontWeight: '600' }}>Avg: {summary.girls_count > 0 ? `${summary.girls_avg.toFixed(2)} / 10` : '—'}</div>
        </div>

        <div style={{ backgroundColor: '#E4F6EC', borderRadius: '16px', padding: '18px 20px', border: '1px solid #BBF7D0' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#0F6B3A', textTransform: 'uppercase' }}>Completed / Closed</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#0F6B3A', marginTop: '6px' }}>{summary.resolved_count}</div>
          <div style={{ fontSize: '12px', color: '#0F6B3A', marginTop: '4px', fontWeight: '600' }}>{summary.new_count} New · {summary.reviewed_count} Reviewed</div>
        </div>
      </div>

      {/* Analytics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>10 Service Questions Avg (/10)</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {(summary.question_stats || []).map((qs) => {
              const t = scoreColor(qs.answered ? qs.avg : null);
              return (
                <div key={qs.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', color: '#1E293B', marginBottom: '3px' }}>
                    <span>{qs.short}</span>
                    <span style={{ color: t.color }}>{qs.answered ? `${qs.avg.toFixed(1)} / 10` : '—'}</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', backgroundColor: '#EEF2FA', borderRadius: '9999px', overflow: 'hidden' }}>
                    {qs.answered > 0 && <div style={{ width: `${Math.min(100, qs.avg * 10)}%`, height: '100%', backgroundColor: t.bar }} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>Feedback by Hostel Block</h3>
          {(summary.by_hostel || []).length === 0 ? (
            <div style={{ fontSize: '12.5px', color: '#64748B', padding: '16px 0' }}>No submissions yet for this period.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.by_hostel.map((bh) => {
                const active = catFilter === bh.category && blockFilter === bh.hostel_name;
                return (
                  <button
                    key={`${bh.category}_${bh.hostel_name}`}
                    type="button"
                    onClick={() => {
                      if (active) {
                        setCatFilter('all');
                        setBlockFilter('all');
                      } else {
                        setCatFilter(bh.category);
                        setBlockFilter(bh.hostel_name);
                      }
                    }}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '10px 12px', borderRadius: '10px',
                      border: active ? '1.5px solid #14245C' : '1px solid #E2E8F0',
                      backgroundColor: active ? '#EAF0FF' : '#F8FAFC', cursor: 'pointer', textAlign: 'left'
                    }}
                  >
                    <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
                      {bh.hostel_name} <span style={{ fontSize: '11px', fontWeight: '700', color: bh.category === 'Girls' ? '#9D174D' : '#1E40AF' }}>({bh.category})</span>
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>
                      {bh.count} resp · <strong>{bh.avg_rating.toFixed(1)}/10</strong>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Filters & Responses Table */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E5E7EB', overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #EDF0F5', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: '180px' }}>
            <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search name, room, hostel, suggestions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', minHeight: '38px', padding: '7px 12px 7px 32px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12.5px', boxSizing: 'border-box' }}
            />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600' }}>
            <option value="all">Boys &amp; Girls</option>
            <option value="Boys">Boys Hostel</option>
            <option value="Girls">Girls Hostel</option>
          </select>
          <select value={blockFilter} onChange={(e) => setBlockFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600' }}>
            <option value="all">All Blocks</option>
            {hostelBlockChoices.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={subTypeFilter} onChange={(e) => setSubTypeFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600' }}>
            <option value="all">New &amp; Repeated</option>
            <option value="New Feedback">New Feedback</option>
            <option value="Repeated">Repeated</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600' }}>
            <option value="all">All Status</option>
            <option value="New">New</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Completed">Completed / Closed</option>
          </select>
          <select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600' }}>
            <option value="all">All Scores</option>
            <option value="low">Low (1–4 / 10)</option>
            <option value="mid">Average (5–7 / 10)</option>
            <option value="high">Satisfied (8–10 / 10)</option>
          </select>
          {filtersActive && (
            <button type="button" onClick={clearAllFilters} style={{ minHeight: '36px', padding: '5px 11px', borderRadius: '9px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '12px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              <Filter size={12} /> Clear
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ padding: '12px 18px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={15} /> {errorMsg}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: '#64748B', fontSize: '13.5px' }}>Loading hostel feedback responses...</div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '52px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '54px', height: '54px', borderRadius: '16px', backgroundColor: '#EAF0FF', color: '#14245C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={26} />
            </div>
            <div style={{ fontSize: '16px', fontWeight: '800', color: '#14245C' }}>
              {filtersActive ? 'No matching hostel feedback responses' : 'No hostel student feedback submissions yet'}
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B', maxWidth: '420px' }}>
              Share the Boys or Girls Hostel link above or open the Student Form to submit your first response.
            </p>
            {!filtersActive && (
              <a href={baseFormUrl} target="_blank" rel="noopener noreferrer" style={{ minHeight: '40px', padding: '8px 18px', borderRadius: '10px', backgroundColor: '#14245C', color: '#F5A524', textDecoration: 'none', fontSize: '13px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <ExternalLink size={14} /> Open Hostel Form
              </a>
            )}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '1020px', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ backgroundColor: '#FAFBFD', color: '#64748B', textAlign: 'left', fontSize: '12px', borderBottom: '1px solid #E5E7EB' }}>
                  <th style={{ padding: '12px 16px', fontWeight: '600' }}>Feedback</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600' }}>Student</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600' }}>Hostel &amp; Room</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600' }}>Scores (/10)</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600' }}>Suggestions</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600' }}>Overall &amp; Status</th>
                  <th style={{ padding: '12px 16px', fontWeight: '600', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const sb = STATUS_BADGE[r.status] || STATUS_BADGE.New;
                  const ov = scoreColor(r.rating_overall);
                  const quickScores = [
                    ['Clean', r.q_cleaning],
                    ['Water', r.q_water_supply],
                    ['Drink', r.q_drinking_water],
                    ['Safe', r.q_safety],
                    ['Maint', r.q_maintenance]
                  ];
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #EDF0F5', verticalAlign: 'middle' }}>
                      <td style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A' }}>{r.ticket_ref}</div>
                        <div style={{ fontSize: '11.5px', fontWeight: '600', color: r.submission_type === 'Repeated' ? '#B45309' : '#2F55C9' }}>{r.submission_type}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{fmtDateDot(r.created_at)}</div>
                      </td>
                      <td style={{ padding: '14px 14px', maxWidth: '200px' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A' }}>{r.student_name}{r.roll_no ? <span style={{ color: '#64748B', fontWeight: '500' }}> · {r.roll_no}</span> : null}</div>
                        <div title={r.email} style={{ fontSize: '11.5px', color: '#64748B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.email}</div>
                        {r.mobile_no && <div style={{ fontSize: '11px', color: '#475569' }}>{r.mobile_no}</div>}
                      </td>
                      <td style={{ padding: '14px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A' }}>{r.hostel_name}</div>
                        <span style={{
                          display: 'inline-block', marginTop: '2px', padding: '1px 8px', borderRadius: '9999px',
                          fontSize: '10.5px', fontWeight: '700',
                          backgroundColor: r.hostel_category === 'Girls' ? '#FDF2F8' : '#EFF6FF',
                          color: r.hostel_category === 'Girls' ? '#831843' : '#1E3A8A'
                        }}>
                          {r.hostel_category} Hostel
                        </span>
                        {r.room_no && <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>Room: {r.room_no}</div>}
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {quickScores.map(([lbl, val]) => {
                            const t = scoreColor(val);
                            return (
                              <div key={lbl} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '38px' }}>
                                <span style={{
                                  width: '30px', height: '30px', borderRadius: '50%',
                                  backgroundColor: t.bg, color: t.color, border: `1.5px solid ${t.bar}`,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  fontSize: '11.5px', fontWeight: '800'
                                }}>
                                  {val ?? '—'}
                                </span>
                                <span style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>{lbl}</span>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td style={{ padding: '14px 14px', maxWidth: '220px' }}>
                        <div title={r.comments || ''} style={{ fontSize: '12px', color: r.comments ? '#1E293B' : '#94A3B8', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {r.comments || 'No suggestions typed'}
                        </div>
                        {(r.status === 'Completed' || r.status === 'Resolved') && r.admin_note && (
                          <div style={{ fontSize: '11px', color: '#065F46', marginTop: '3px' }}><strong>Closed:</strong> {r.admin_note}</div>
                        )}
                      </td>
                      <td style={{ padding: '14px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '5px' }}>
                          <span style={{ fontSize: '13px', fontWeight: '900', color: ov.color }}>{r.rating_overall}/10</span>
                          <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: '9999px', fontSize: '11px', fontWeight: '700', backgroundColor: sb.bg, color: sb.color, border: `1px solid ${sb.border}` }}>
                            {r.status}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <button type="button" onClick={() => handleOpenDetail(r)} style={{ padding: '7px 15px', borderRadius: '9px', border: 'none', backgroundColor: '#102057', color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                            View
                          </button>
                          {isAdmin && (
                            <button type="button" onClick={() => handleDelete(r)} title="Delete response" style={{ width: '34px', height: '34px', borderRadius: '9px', border: '1px solid #FECACA', backgroundColor: '#FFF5F5', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Details & Closure Modal */}
      {selectedRow && (() => {
        const wasClosed = selectedRow.status === 'Completed' || selectedRow.status === 'Resolved';
        const isLocked = wasClosed && !isAdmin;
        const isClosing = editStatus === 'Completed' || editStatus === 'Resolved';
        const remMap = selectedRow.low_score_remarks || {};
        return (
          <div onClick={() => setSelectedRow(null)} style={{ position: 'fixed', inset: 0, zIndex: 1150, backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px' }}>
            <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '1040px', maxHeight: '92vh', backgroundColor: '#F4F6FB', borderRadius: '20px', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 28px 70px rgba(15, 23, 42, 0.42)' }}>
              <div style={{ background: 'linear-gradient(135deg, #0F1C47 0%, #14245C 60%, #74236C 100%)', color: '#ffffff', padding: '15px 22px', borderBottom: '3px solid #F5A524', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '18px', fontWeight: '900' }}>{selectedRow.ticket_ref}</span>
                    <span style={{ fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px', backgroundColor: selectedRow.hostel_category === 'Girls' ? '#FDF2F8' : '#EFF6FF', color: selectedRow.hostel_category === 'Girls' ? '#831843' : '#1E3A8A' }}>
                      {selectedRow.hostel_category} · {selectedRow.hostel_name}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px', backgroundColor: '#FEF3C7', color: '#92400E' }}>
                      Overall {selectedRow.rating_overall}/10
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '3px' }}>
                    Submitted {fmtDateDot(selectedRow.created_at)}{selectedRow.room_no ? ` · Room ${selectedRow.room_no}` : ''}{selectedRow.resolved_at ? ` · Closed ${fmtDateDot(selectedRow.resolved_at)}` : ''}
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedRow(null)} aria-label="Close" style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px', alignItems: 'start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: '#14245C', textTransform: 'uppercase', marginBottom: '8px' }}>Student &amp; Hostel Details</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontSize: '12.5px' }}>
                      <div><div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>NAME</div><div style={{ fontWeight: '800' }}>{selectedRow.student_name}</div></div>
                      <div><div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>ROLL NO</div><div style={{ fontWeight: '700' }}>{selectedRow.roll_no || '—'}</div></div>
                      <div style={{ gridColumn: '1 / -1' }}><div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>EMAIL</div><div style={{ fontWeight: '600', wordBreak: 'break-word' }}>{selectedRow.email}</div></div>
                      <div><div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>HOSTEL</div><div style={{ fontWeight: '800' }}>{selectedRow.hostel_category} · {selectedRow.hostel_name}</div></div>
                      <div><div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '700' }}>ROOM / MOBILE</div><div style={{ fontWeight: '600' }}>{selectedRow.room_no || '—'} / {selectedRow.mobile_no || '—'}</div></div>
                    </div>
                  </div>

                  <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px 16px' }}>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: '#14245C', textTransform: 'uppercase', marginBottom: '6px' }}>Suggestions ({selectedRow.submission_type})</div>
                    <div style={{ fontSize: '13px', color: selectedRow.comments ? '#0F172A' : '#94A3B8', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                      {selectedRow.comments || 'No suggestions provided.'}
                    </div>
                  </div>

                  <div style={{ backgroundColor: isLocked ? '#F8FAFC' : (isClosing ? '#F0FDF4' : '#FFFFFF'), borderRadius: '14px', border: isLocked ? '1.5px solid #CBD5E1' : (isClosing ? '1.5px solid #86EFAC' : '1px solid #E2E8F0'), padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: '900', color: isLocked ? '#475569' : (isClosing ? '#0F6B3A' : '#14245C'), textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isLocked && <Lock size={13} />}
                      <span>{isLocked ? 'Completed & Locked (Admin Only)' : 'Review & Closure Action'}</span>
                    </div>
                    {isLocked && (
                      <div style={{ padding: '8px 11px', borderRadius: '9px', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', color: '#92400E', fontSize: '11.5px', fontWeight: '600' }}>
                        Already marked as <strong>{selectedRow.status}</strong>. Only an Admin can edit or reopen it.
                      </div>
                    )}
                    {wasClosed && (
                      <div style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap',
                        padding: '8px 11px', borderRadius: '9px',
                        backgroundColor: selectedRow.resolution_email_status === 'sent' ? '#E4F6EC' : '#FEF2F2',
                        border: `1px solid ${selectedRow.resolution_email_status === 'sent' ? '#86EFAC' : '#FCA5A5'}`,
                        color: selectedRow.resolution_email_status === 'sent' ? '#0F6B3A' : '#991B1B',
                        fontSize: '11.5px', fontWeight: '700'
                      }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <Mail size={13} />
                          {selectedRow.resolution_email_status === 'sent'
                            ? 'Closure Email: Sent ✓'
                            : `Closure Email: ${selectedRow.resolution_email_status || 'Not sent'}${selectedRow.resolution_email_error ? ` — ${selectedRow.resolution_email_error}` : ''}`}
                        </span>
                        {selectedRow.email && selectedRow.resolution_email_status !== 'sent' && (
                          <button
                            type="button"
                            disabled={savingId === selectedRow.id}
                            onClick={() => handleResendCompletionMail(selectedRow)}
                            style={{ padding: '4px 10px', borderRadius: '7px', border: 'none', backgroundColor: '#991B1B', color: '#FFFFFF', fontSize: '11px', fontWeight: '800', cursor: 'pointer' }}
                          >
                            {savingId === selectedRow.id ? 'Sending...' : 'Resend Mail'}
                          </button>
                        )}
                      </div>
                    )}
                    <select value={editStatus} disabled={isLocked} onChange={(e) => { setEditStatus(e.target.value); setCloseNoteError(''); }} style={{ width: '100%', minHeight: '38px', padding: '7px 10px', borderRadius: '9px', border: '1.5px solid #CBD5E1', fontSize: '13px', fontWeight: '700', backgroundColor: isLocked ? '#F1F5F9' : '#FFFFFF' }}>
                      <option value="New">New</option>
                      <option value="Reviewed">Reviewed</option>
                      <option value="Completed">Completed (Close &amp; Email Student)</option>
                    </select>
                    <textarea
                      rows={3}
                      value={editNote}
                      disabled={isLocked}
                      readOnly={isLocked}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder={isClosing ? 'Enter closing / resolution remark (required)...' : 'Add follow-up note...'}
                      style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: closeNoteError ? '1.5px solid #DC2626' : '1.5px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box', backgroundColor: isLocked ? '#F1F5F9' : '#FFFFFF' }}
                    />
                    {closeNoteError && <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#DC2626' }}>{closeNoteError}</div>}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button type="button" onClick={() => setSelectedRow(null)} style={{ minHeight: '36px', padding: '6px 14px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#fff', fontWeight: '700', cursor: 'pointer' }}>Close</button>
                      {!isLocked && (
                        <button type="button" disabled={savingId === selectedRow.id} onClick={handleSaveReview} style={{ minHeight: '36px', padding: '6px 16px', borderRadius: '9px', border: 'none', backgroundColor: isClosing ? '#0F6B3A' : '#14245C', color: '#fff', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                          {isClosing ? <Mail size={14} /> : <Save size={14} />} {savingId === selectedRow.id ? 'Saving...' : (isClosing ? 'Mark Completed & Send Mail' : 'Save Update')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <div style={{ fontSize: '11px', fontWeight: '900', color: '#14245C', textTransform: 'uppercase', marginBottom: '2px' }}>All 10 Hostel Scores (/10)</div>
                  {questions.map((q, idx) => {
                    const v = selectedRow[q.key];
                    const t = scoreColor(v);
                    const rem = remMap[q.key];
                    return (
                      <div key={q.key} style={{ padding: '9px 11px', borderRadius: '10px', border: `1px solid ${v <= 4 ? '#FCA5A5' : '#E2E8F0'}`, backgroundColor: v <= 4 ? '#FFF5F5' : '#F8FAFC' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                          <span style={{ fontWeight: '600', color: '#1E293B', lineHeight: 1.35 }}><strong>{idx + 1}.</strong> {q.short}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '9999px', backgroundColor: t.bg, color: t.color, fontWeight: '800', whiteSpace: 'nowrap' }}>{v ?? '—'} / 10</span>
                        </div>
                        <div style={{ width: '100%', height: '5px', backgroundColor: '#E2E8F0', borderRadius: '9999px', overflow: 'hidden', marginTop: '5px' }}>
                          {v !== null && v !== undefined && <div style={{ width: `${v * 10}%`, height: '100%', backgroundColor: t.bar }} />}
                        </div>
                        {rem && <div style={{ fontSize: '11.5px', color: '#991B1B', marginTop: '5px', fontWeight: '600' }}>Reason: {rem}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
