import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquareText, Star, RefreshCw, Download, Copy, Check, ExternalLink,
  Search, Trash2, AlertTriangle, CheckCircle2, Eye, X, Save, Bus, Filter, Settings2, QrCode, Camera
} from 'lucide-react';
import { APP_BASE } from '../../../utils/api';
import TransportFeedbackQrModal from '../../../components/transport/TransportFeedbackQrModal';

function DamageImagePreview({ imageUrl, compact = false }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [loading, setLoading] = useState(Boolean(imageUrl));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!imageUrl) {
      setBlobUrl('');
      setLoading(false);
      setFailed(false);
      return undefined;
    }
    const controller = new AbortController();
    let created = '';
    setBlobUrl('');
    setLoading(true);
    setFailed(false);
    const fullUrl = imageUrl.startsWith('/api/') ? `${APP_BASE}${imageUrl}` : imageUrl;
    fetch(fullUrl, { signal: controller.signal, credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        created = URL.createObjectURL(blob);
        setBlobUrl(created);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      controller.abort();
      if (created) URL.revokeObjectURL(created);
    };
  }, [imageUrl]);

  if (!imageUrl) return null;
  if (loading) {
    return compact ? null : <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '600', padding: '10px 0' }}>Loading damage photo...</div>;
  }
  if (failed || !blobUrl) {
    return compact ? null : <div style={{ fontSize: '12px', color: '#991B1B', fontWeight: '600' }}>Could not load damage photo preview.</div>;
  }
  return (
    <a
      href={blobUrl}
      target="_blank"
      rel="noopener noreferrer"
      title="Click to open full-size photo"
      onClick={(e) => e.stopPropagation()}
      style={{ display: 'inline-block', marginTop: compact ? '5px' : '6px' }}
    >
      <img
        src={blobUrl}
        alt="Reported vehicle damage"
        style={compact ? {
          width: '62px',
          height: '46px',
          borderRadius: '7px',
          border: '1.5px solid #FDBA74',
          objectFit: 'cover',
          backgroundColor: '#FFFFFF',
          display: 'block'
        } : {
          maxWidth: '100%',
          maxHeight: '260px',
          borderRadius: '10px',
          border: '1.5px solid #FDBA74',
          objectFit: 'contain',
          backgroundColor: '#FFFFFF'
        }}
      />
    </a>
  );
}

const SUB_TYPE_BADGE = {
  'New Feedback': { bg: '#EAF0FF', color: '#1E3A8A', border: '#BFDBFE' },
  Repeated: { bg: '#FEF3C7', color: '#92400E', border: '#FCD34D' }
};

const ANS_BADGE = {
  Yes: { bg: '#E4F6EC', color: '#0F6B3A', border: '#A7F3D0' },
  Sometimes: { bg: '#FEF3C7', color: '#92400E', border: '#FCD34D' },
  No: { bg: '#FDE8E8', color: '#991B1B', border: '#FECACA' },
  'No Changes': { bg: '#EAF0FF', color: '#1E3A8A', border: '#BFDBFE' }
};

const STATUS_BADGE = {
  New: { bg: '#EAF0FF', color: '#1E3A8A', border: '#BFDBFE' },
  Reviewed: { bg: '#FEF3C7', color: '#92400E', border: '#FCD34D' },
  Resolved: { bg: '#E4F6EC', color: '#0F6B3A', border: '#A7F3D0' }
};

const QUESTION_LABELS = [
  ['q_on_time', 'Does the bus arrive and leave on time every day?'],
  ['q_safe_driving', 'Do you feel safe during travel with proper driving and discipline maintained?'],
  ['q_polite_staff', 'Are the driver and attender Polite and professional in their behaviour?'],
  ['q_sufficient_seats', 'Do you get sufficient seating space available for all passengers every day?'],
  ['q_changes_communicated', 'If any route or schedule changes communicated clearly and in advance?']
];

const fmtDate = (iso) => (iso ? String(iso).slice(0, 16).replace('T', ' ') : '—');

function StarDots({ value = 0, size = 13 }) {
  const v = Number(value || 0);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }} aria-label={`${v} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          color={n <= v ? '#F59E0B' : '#CBD5E1'}
          fill={n <= v ? '#F59E0B' : 'none'}
        />
      ))}
    </span>
  );
}

function AnswerPill({ val }) {
  if (!val) return <span style={{ color: '#94A3B8' }}>—</span>;
  const st = ANS_BADGE[val] || { bg: '#F1F5F9', color: '#334155', border: '#CBD5E1' };
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: '9999px',
      fontSize: '11px',
      fontWeight: '800',
      backgroundColor: st.bg,
      color: st.color,
      border: `1px solid ${st.border}`,
      whiteSpace: 'nowrap'
    }}>
      {val}
    </span>
  );
}

export default function TransportFeedbackDashboard({ currentUser = null, onOpenFormMaster = null }) {
  const [rows, setRows] = useState([]);
  const [masterQuestions, setMasterQuestions] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    filtered_count: 0,
    avg_overall: 0,
    new_feedback_count: 0,
    repeated_count: 0,
    new_count: 0,
    reviewed_count: 0,
    resolved_count: 0,
    question_stats: [],
    by_rating: {},
    by_fleet: []
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const [fleetFilter, setFleetFilter] = useState('all');
  const [subTypeFilter, setSubTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedRow, setSelectedRow] = useState(null);
  const [editStatus, setEditStatus] = useState('New');
  const [editNote, setEditNote] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [toast, setToast] = useState('');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const prevTotalRef = useRef(null);
  const inFlightRef = useRef(false);

  const publicFormUrl = useMemo(() => {
    if (typeof window === 'undefined') return `${APP_BASE}/#transport-feedback`;
    return `${window.location.origin}${APP_BASE}/#transport-feedback`;
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const buildQueryParams = useCallback(() => {
    const qs = new URLSearchParams();
    if (fleetFilter !== 'all') qs.set('fleet', fleetFilter);
    if (subTypeFilter !== 'all') qs.set('submission_type', subTypeFilter);
    if (statusFilter !== 'all') qs.set('status', statusFilter);
    if (ratingFilter !== 'all') qs.set('rating_bucket', ratingFilter);
    if (searchTerm.trim()) qs.set('search', searchTerm.trim());
    return qs.toString();
  }, [fleetFilter, subTypeFilter, statusFilter, ratingFilter, searchTerm]);

  const loadResponses = useCallback(async (opts = {}) => {
    const silent = Boolean(opts && opts.silent);
    if (silent && inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }
    try {
      const qs = buildQueryParams();
      const res = await fetch(`/api/transport/feedback/responses${qs ? `?${qs}` : ''}`, {
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Failed to load feedback responses');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      if (data.summary) {
        const nextTotal = Number(data.summary.total || 0);
        if (silent && prevTotalRef.current !== null && nextTotal > prevTotalRef.current) {
          const diff = nextTotal - prevTotalRef.current;
          setToast(`+${diff} new feedback response${diff === 1 ? '' : 's'} received!`);
          setTimeout(() => setToast(''), 3500);
        }
        prevTotalRef.current = nextTotal;
        setSummary(data.summary);
      }
      if (Array.isArray(data.questions)) setMasterQuestions(data.questions);
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (silent) setErrorMsg('');
    } catch (err) {
      if (!silent) setErrorMsg(err.message || 'Could not load feedback responses.');
    } finally {
      inFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    loadResponses({ silent: false });
  }, [loadResponses]);

  // Silent 5-second live polling (pauses automatically when browser tab is hidden)
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      loadResponses({ silent: true });
    };
    const id = setInterval(tick, 5000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [autoRefresh, loadResponses]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicFormUrl);
      setCopied(true);
      showToast('Public student feedback link copied!');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy this public student feedback link:', publicFormUrl);
    }
  };

  const handleOpenDetail = (row) => {
    setSelectedRow(row);
    setEditStatus(row.status || 'New');
    setEditNote(row.admin_note || '');
  };

  const handleSaveReview = async (id, nextStatus, nextNote) => {
    setSavingId(id);
    try {
      const res = await fetch(`/api/transport/feedback/responses/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, admin_note: nextNote })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Failed to update status');
      showToast(`Updated to ${nextStatus}`);
      setSelectedRow(null);
      await loadResponses();
    } catch (err) {
      alert(err.message || 'Could not update response');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete feedback ${row.ticket_ref}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/transport/feedback/responses/${row.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Delete failed');
      showToast(`Deleted ${row.ticket_ref}`);
      if (selectedRow?.id === row.id) setSelectedRow(null);
      await loadResponses();
    } catch (err) {
      alert(err.message || 'Could not delete response');
    }
  };

  const handleExportCsv = () => {
    const qs = buildQueryParams();
    window.open(`${APP_BASE}/api/transport/feedback/export${qs ? `?${qs}` : ''}`, '_blank', 'noopener,noreferrer');
  };

  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';
  const filtersActive =
    fleetFilter !== 'all' ||
    subTypeFilter !== 'all' ||
    statusFilter !== 'all' ||
    ratingFilter !== 'all' ||
    Boolean(searchTerm.trim());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

      {toast && (
        <div style={{
          position: 'fixed', bottom: '20px', right: '20px', zIndex: 1200,
          backgroundColor: '#14245C', color: '#ffffff', padding: '10px 18px',
          borderRadius: '12px', fontSize: '13px', fontWeight: '700',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
          display: 'inline-flex', alignItems: 'center', gap: '8px'
        }}>
          <CheckCircle2 size={16} color="#86EFAC" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Shareable Public Link Bar */}
      <div className="sticky-dashboard-master-header" style={{
        backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2',
        padding: '18px 22px', boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)',
        display: 'flex', flexDirection: 'column', gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '13px',
              background: 'linear-gradient(135deg, #14245C 0%, #2F4BB8 100%)',
              color: '#F5A524', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <MessageSquareText size={21} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#14245C', letterSpacing: '-0.02em' }}>
                  Transport Feedback Responses
                </h1>
                <span style={{
                  fontSize: '11.5px', fontWeight: '800', padding: '3px 10px', borderRadius: '9999px',
                  backgroundColor: '#FFF8EA', color: '#8A4A00', border: '1px solid #F5A524'
                }}>
                  {summary.total} Total
                </span>
                <button
                  type="button"
                  onClick={() => setAutoRefresh((v) => !v)}
                  title={lastUpdated ? `Last synced at ${lastUpdated}. Click to ${autoRefresh ? 'pause' : 'resume'} 5s live refresh.` : 'Click to toggle 5s live refresh.'}
                  style={{
                    fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '9999px',
                    backgroundColor: autoRefresh ? '#E4F6EC' : '#F1F5F9',
                    color: autoRefresh ? '#0F6B3A' : '#64748B',
                    border: autoRefresh ? '1px solid #86EFAC' : '1px solid #CBD5E1',
                    display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer'
                  }}
                >
                  <span style={{
                    width: '7px', height: '7px', borderRadius: '50%',
                    backgroundColor: autoRefresh ? '#16A34A' : '#94A3B8',
                    display: 'inline-block'
                  }} />
                  <span>{autoRefresh ? `Live · 5s${lastUpdated ? ` (${lastUpdated})` : ''}` : 'Live Paused'}</span>
                </button>
              </div>
              <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: '500' }}>
                New &amp; Repeated student bus feedback submissions, question-wise scores &amp; follow-up status
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => loadResponses({ silent: false })} style={{
              minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
              border: '1px solid #D5DCEE', backgroundColor: '#ffffff', color: '#14245C',
              fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
            }}>
              <RefreshCw size={14} /> <span>Refresh</span>
            </button>

            <button type="button" onClick={handleExportCsv} style={{
              minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
              border: '1px solid #D5DCEE', backgroundColor: '#ffffff', color: '#14245C',
              fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
            }}>
              <Download size={14} /> <span>Export CSV</span>
            </button>

            <button type="button" onClick={() => setQrModalOpen(true)} style={{
              minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
              border: '1.5px solid #F5A524', backgroundColor: '#FFF8EA', color: '#8A4A00',
              fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
            }}>
              <QrCode size={15} /> <span>QR Sticker</span>
            </button>

            {onOpenFormMaster && (
              <button type="button" onClick={onOpenFormMaster} style={{
                minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
                border: '1.5px solid #14245C', backgroundColor: '#14245C', color: '#ffffff',
                fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
              }}>
                <Settings2 size={14} /> <span>Form Master</span>
              </button>
            )}

            <a href={publicFormUrl} target="_blank" rel="noopener noreferrer" style={{
              minHeight: '38px', padding: '7px 16px', borderRadius: '10px',
              backgroundColor: '#F5A524', color: '#14245C', textDecoration: 'none',
              fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px',
              boxShadow: '0 2px 10px rgba(245, 165, 36, 0.3)'
            }}>
              <ExternalLink size={14} /> <span>Open Student Form</span>
            </a>
          </div>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px',
          backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE', borderRadius: '12px', padding: '10px 14px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 260px' }}>
            <span style={{
              fontSize: '10.5px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em',
              backgroundColor: '#14245C', color: '#F5A524', padding: '3px 8px', borderRadius: '6px', flexShrink: 0
            }}>
              Public Student Link
            </span>
            <code style={{ fontSize: '12.5px', color: '#1E293B', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {publicFormUrl}
            </code>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: '600' }}>No login required for students</span>
            <button type="button" onClick={handleCopyLink} style={{
              minHeight: '34px', padding: '5px 12px', borderRadius: '8px',
              border: '1px solid #14245C', backgroundColor: copied ? '#18A058' : '#14245C',
              color: '#ffffff', fontSize: '12px', fontWeight: '700',
              display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer'
            }}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#14245C', color: '#ffffff', borderRadius: '16px', padding: '18px 20px' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#CBD5E1', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Overall Satisfaction
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '6px' }}>
            <span className="hero-big-num" style={{ fontSize: '32px', fontWeight: '900', color: '#F5A524' }}>
              {summary.total > 0 ? summary.avg_overall.toFixed(2) : '—'}
            </span>
            <span style={{ fontSize: '13px', color: '#E2E8F0', fontWeight: '700' }}>/ 5.0 ★</span>
          </div>
          <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '4px', fontWeight: '600' }}>
            Across {summary.total} submission{summary.total === 1 ? '' : 's'}
          </div>
        </div>

        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '18px 20px', border: '1px solid #E1E6F2' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748B', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            New Feedback
          </div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#1E3A8A', marginTop: '6px' }}>
            {summary.new_feedback_count}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px', fontWeight: '600' }}>
            First-time submissions
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFBEB', borderRadius: '16px', padding: '18px 20px', border: '1px solid #FDE68A' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#92400E', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Repeated Feedback
          </div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#B45309', marginTop: '6px' }}>
            {summary.repeated_count}
          </div>
          <div style={{ fontSize: '12px', color: '#92400E', marginTop: '4px', fontWeight: '600' }}>
            Follow-up / repeated reports
          </div>
        </div>

        <div style={{ backgroundColor: '#E4F6EC', borderRadius: '16px', padding: '18px 20px', border: '1px solid #BBF7D0' }}>
          <div style={{ fontSize: '11px', fontWeight: '800', color: '#0F6B3A', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            Resolved / Pending
          </div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#0F6B3A', marginTop: '6px' }}>
            {summary.resolved_count}
          </div>
          <div style={{ fontSize: '12px', color: '#0F6B3A', marginTop: '4px', fontWeight: '600' }}>
            {summary.new_count} New · {summary.reviewed_count} Reviewed
          </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
        {/* Question-by-Question Dynamic Breakdown */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', gridColumn: 'span 1' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
            Service Questions Breakdown
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {(summary.question_stats || []).map((qs) => {
              if (qs.type === 'star_rating') {
                const avgVal = Number(qs.avg || 0);
                return (
                  <div key={qs.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#1E293B', marginBottom: '4px' }}>
                      <span>{qs.label}</span>
                      <span style={{ color: '#B45309', whiteSpace: 'nowrap' }}>{qs.answered ? `${avgVal.toFixed(2)} / 5 ★` : '—'}</span>
                    </div>
                    <div style={{ width: '100%', height: '9px', backgroundColor: '#EEF2FA', borderRadius: '9999px', overflow: 'hidden' }}>
                      {avgVal > 0 && <div style={{ width: `${Math.min(100, (avgVal / 5) * 100)}%`, height: '100%', backgroundColor: '#F59E0B' }} />}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '3px', fontWeight: '600' }}>
                      Star rating · {qs.answered} response{qs.answered === 1 ? '' : 's'}
                    </div>
                  </div>
                );
              }
              const opts = Array.isArray(qs.options) && qs.options.length > 0 ? qs.options : Object.keys(qs.counts || {});
              const isStandardYesNo = opts.some((o) => o === 'Yes' || o === 'Sometimes' || o === 'No');
              if (isStandardYesNo) {
                return (
                  <div key={qs.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#1E293B', marginBottom: '4px' }}>
                      <span>{qs.label}</span>
                      <span style={{ color: '#0F6B3A', whiteSpace: 'nowrap' }}>{qs.answered ? `${qs.yes_pct}% Yes` : '—'}</span>
                    </div>
                    <div style={{ width: '100%', height: '9px', backgroundColor: '#EEF2FA', borderRadius: '9999px', overflow: 'hidden', display: 'flex' }}>
                      {qs.yes_pct > 0 && <div style={{ width: `${qs.yes_pct}%`, backgroundColor: '#18A058' }} title={`Yes: ${qs.counts?.Yes || 0}`} />}
                      {qs.sometimes_pct > 0 && <div style={{ width: `${qs.sometimes_pct}%`, backgroundColor: '#F5A524' }} title={`Sometimes: ${qs.counts?.Sometimes || 0}`} />}
                      {qs.no_pct > 0 && <div style={{ width: `${qs.no_pct}%`, backgroundColor: '#DC2626' }} title={`No: ${qs.counts?.No || 0}`} />}
                      {qs.na_pct > 0 && <div style={{ width: `${qs.na_pct}%`, backgroundColor: '#2F4BB8' }} title={`No Changes: ${qs.counts?.['No Changes'] || 0}`} />}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', color: '#64748B', marginTop: '3px', fontWeight: '600' }}>
                      <span>Yes: {qs.counts?.Yes || 0}</span>
                      <span>Sometimes: {qs.counts?.Sometimes || 0}</span>
                      <span>No: {qs.counts?.No || 0}</span>
                      {opts.includes('No Changes') && <span>No Changes: {qs.counts?.['No Changes'] || 0}</span>}
                    </div>
                  </div>
                );
              }
              const CUSTOM_COLORS = ['#18A058', '#2F4BB8', '#F5A524', '#7C3AED', '#DC2626', '#0891B2'];
              const topEntry = opts.reduce((best, opt) => {
                const c = Number(qs.counts?.[opt] || 0);
                return c > best.c ? { opt, c } : best;
              }, { opt: '', c: 0 });
              const topPct = qs.answered ? Math.round((topEntry.c / qs.answered) * 1000) / 10 : 0;
              return (
                <div key={qs.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#1E293B', marginBottom: '4px' }}>
                    <span>{qs.label}</span>
                    <span style={{ color: '#2F4BB8', whiteSpace: 'nowrap' }}>{qs.answered ? `${topPct}% ${topEntry.opt}` : '—'}</span>
                  </div>
                  <div style={{ width: '100%', height: '9px', backgroundColor: '#EEF2FA', borderRadius: '9999px', overflow: 'hidden', display: 'flex' }}>
                    {qs.answered > 0 && opts.map((opt, idx) => {
                      const c = Number(qs.counts?.[opt] || 0);
                      const pct = (c / qs.answered) * 100;
                      return pct > 0 ? (
                        <div key={opt} style={{ width: `${pct}%`, backgroundColor: CUSTOM_COLORS[idx % CUSTOM_COLORS.length] }} title={`${opt}: ${c}`} />
                      ) : null;
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', color: '#64748B', marginTop: '3px', fontWeight: '600' }}>
                    {opts.map((opt, idx) => (
                      <span key={opt} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '9999px', backgroundColor: CUSTOM_COLORS[idx % CUSTOM_COLORS.length], display: 'inline-block' }} />
                        {opt}: {qs.counts?.[opt] || 0}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rating Distribution + Fleet Summary stacked */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
              Overall Satisfaction Distribution
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {[5, 4, 3, 2, 1].map((s) => {
                const cnt = Number(summary.by_rating?.[String(s)] || 0);
                const pct = summary.total > 0 ? (cnt / summary.total) * 100 : 0;
                return (
                  <div key={s} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12.5px', fontWeight: '700' }}>
                    <span style={{ width: '34px', color: '#14245C' }}>{s} ★</span>
                    <div style={{ flex: 1, height: '9px', backgroundColor: '#EEF2FA', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div style={{
                        width: `${pct}%`, height: '100%', borderRadius: '9999px',
                        backgroundColor: s >= 4 ? '#18A058' : s === 3 ? '#F5A524' : '#DC2626'
                      }} />
                    </div>
                    <span style={{ width: '32px', textAlign: 'right', color: '#64748B' }}>{cnt}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
              Feedback by Fleet
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(summary.by_fleet || []).map((fl) => (
                <button
                  key={fl.fleet}
                  type="button"
                  onClick={() => setFleetFilter(fleetFilter === fl.fleet ? 'all' : fl.fleet)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '10px 12px', borderRadius: '10px',
                    border: fleetFilter === fl.fleet ? '1.5px solid #14245C' : '1px solid #E2E8F0',
                    backgroundColor: fleetFilter === fl.fleet ? '#EAF0FF' : '#F8FAFC',
                    cursor: 'pointer', textAlign: 'left'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
                    <Bus size={15} color="#2F4BB8" />
                    {fl.fleet === 'University' ? 'University Fleet' : `${fl.fleet} Branch`}
                  </span>
                  <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#475569' }}>
                    {fl.count} resp · <strong style={{ color: '#B45309' }}>{fl.count > 0 ? `${fl.avg_rating.toFixed(2)}★` : '—'}</strong>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Responses Table */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
        <div style={{
          padding: '14px 18px', borderBottom: '1px solid #E1E6F2',
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', backgroundColor: '#FAFBFD'
        }}>
          <div className="responsive-search-wrap" style={{ position: 'relative', flex: '1 1 220px', minWidth: '180px' }}>
            <Search size={14} color="#64748B" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search name, roll no, email, bus, route, suggestions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%', minHeight: '38px', padding: '7px 12px 7px 32px',
                borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff',
                fontSize: '12.5px', fontWeight: '600', color: '#0F172A', boxSizing: 'border-box'
              }}
            />
          </div>

          <select value={subTypeFilter} onChange={(e) => setSubTypeFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C', backgroundColor: '#ffffff' }}>
            <option value="all">New &amp; Repeated</option>
            <option value="New Feedback">New Feedback</option>
            <option value="Repeated">Repeated</option>
          </select>

          <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C', backgroundColor: '#ffffff' }}>
            <option value="all">All Fleets</option>
            {((summary.by_fleet || []).length > 0
              ? summary.by_fleet.map((fl) => fl.fleet)
              : ['University', 'RPS', 'KPM']
            ).map((fName) => (
              <option key={fName} value={fName}>
                {fName === 'University' ? 'University Fleet' : (fName === 'RPS' || fName === 'KPM' ? `${fName} Branch` : fName)}
              </option>
            ))}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C', backgroundColor: '#ffffff' }}>
            <option value="all">All Status</option>
            <option value="New">New</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} style={{ minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', color: '#14245C', backgroundColor: '#ffffff' }}>
            <option value="all">All Ratings</option>
            <option value="low">Low (1–2 ★)</option>
            <option value="mid">Neutral (3 ★)</option>
            <option value="high">Satisfied (4–5 ★)</option>
          </select>

          {filtersActive && (
            <button type="button" onClick={() => {
              setFleetFilter('all');
              setSubTypeFilter('all');
              setStatusFilter('all');
              setRatingFilter('all');
              setSearchTerm('');
            }} style={{
              minHeight: '36px', padding: '6px 12px', borderRadius: '9px',
              border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B',
              fontSize: '12px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer'
            }}>
              <Filter size={12} /> Clear
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ padding: '14px 18px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} /> <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div style={{ padding: '48px 20px', textAlign: 'center', color: '#64748B', fontSize: '13.5px', fontWeight: '600' }}>
            Loading transport feedback responses...
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '52px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '16px', backgroundColor: '#EAF0FF', color: '#14245C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageSquareText size={26} />
            </div>
            <div style={{ fontSize: '16px', fontWeight: '800', color: '#14245C' }}>
              {filtersActive ? 'No matching feedback responses' : 'No student feedback submissions yet'}
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B', maxWidth: '420px' }}>
              {filtersActive
                ? 'Try clearing your search or filters.'
                : 'Share the public student link above or open the Student Form to submit your first response.'}
            </p>
            {!filtersActive && (
              <a href={publicFormUrl} target="_blank" rel="noopener noreferrer" style={{
                minHeight: '40px', padding: '8px 18px', borderRadius: '10px',
                backgroundColor: '#14245C', color: '#F5A524', textDecoration: 'none',
                fontSize: '13px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px'
              }}>
                <ExternalLink size={14} /> Open Student Form
              </a>
            )}
          </div>
        ) : (
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <table style={{ width: '100%', minWidth: '1280px', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff', textAlign: 'left' }}>
                  <th style={{ padding: '11px 12px' }}>Ref &amp; Type</th>
                  <th style={{ padding: '11px 12px' }}>Fleet / Bus &amp; Route</th>
                  <th style={{ padding: '11px 12px' }}>Student (Name / Roll / Email)</th>
                  <th style={{ padding: '11px 12px' }}>On Time</th>
                  <th style={{ padding: '11px 12px' }}>Safe Driving</th>
                  <th style={{ padding: '11px 12px' }}>Polite Staff</th>
                  <th style={{ padding: '11px 12px' }}>Seats</th>
                  <th style={{ padding: '11px 12px' }}>Route Info</th>
                  <th style={{ padding: '11px 12px', minWidth: '210px' }}>Remarks / Suggestions</th>
                  <th style={{ padding: '11px 12px' }}>Rating</th>
                  <th style={{ padding: '11px 12px' }}>Status</th>
                  <th style={{ padding: '11px 12px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const subSt = SUB_TYPE_BADGE[r.submission_type] || SUB_TYPE_BADGE['New Feedback'];
                  const sb = STATUS_BADGE[r.status] || STATUS_BADGE.New;
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #EEF2F7', verticalAlign: 'top' }}>
                      <td style={{ padding: '11px 12px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: '800', color: '#14245C' }}>{r.ticket_ref}</div>
                        <span style={{
                          display: 'inline-block', marginTop: '3px', padding: '1px 7px', borderRadius: '9999px',
                          fontSize: '10.5px', fontWeight: '800', backgroundColor: subSt.bg, color: subSt.color, border: `1px solid ${subSt.border}`
                        }}>
                          {r.submission_type}
                        </span>
                        <div style={{ fontSize: '10.5px', color: '#64748B', marginTop: '3px' }}>{fmtDate(r.created_at)}</div>
                      </td>
                      <td style={{ padding: '11px 12px', minWidth: '165px' }}>
                        <div style={{ fontWeight: '800', color: '#0F172A' }}>
                          {r.vehicle_no || 'Unspecified'}
                          <span style={{ fontSize: '11px', fontWeight: '700', color: '#2F4BB8', marginLeft: '5px' }}>({r.fleet})</span>
                        </div>
                        {r.route && <div style={{ fontSize: '11.5px', color: '#475569' }}>{r.route}</div>}
                        {r.boarding_point && <div style={{ fontSize: '11px', color: '#64748B' }}>Stop: {r.boarding_point}</div>}
                      </td>
                      <td style={{ padding: '11px 12px', minWidth: '165px' }}>
                        <div style={{ fontWeight: '800', color: '#0F172A' }}>{r.student_name || '—'}</div>
                        {r.roll_no && <div style={{ fontSize: '11.5px', color: '#2F4BB8', fontWeight: '700' }}>Roll: {r.roll_no}</div>}
                        {r.email && <div style={{ fontSize: '11px', color: '#64748B' }}>{r.email}</div>}
                        {masterQuestions
                          .filter((q) => {
                            const k = String(q.question_key || '');
                            return (q.section === 'student' || q.section === 'bus') && !k.startsWith('sys_') && r.custom_answers?.[k];
                          })
                          .map((q) => {
                            const v = r.custom_answers[q.question_key];
                            const txt = Array.isArray(v) ? v.join(', ') : String(v);
                            return (
                              <div key={q.question_key} style={{ fontSize: '11px', color: '#334155', fontWeight: '600', marginTop: '1px' }}>
                                {q.question_text}: <span style={{ color: '#0F172A' }}>{txt}</span>
                              </div>
                            );
                          })}
                      </td>
                      <td style={{ padding: '11px 10px' }}>
                        <AnswerPill val={r.q_on_time} />
                        {r.on_time_issue && (
                          <div style={{
                            marginTop: '4px', padding: '2px 6px', borderRadius: '6px',
                            backgroundColor: '#FFFBEB', border: '1px solid #FCD34D',
                            color: '#92400E', fontSize: '10px', fontWeight: '800', maxWidth: '130px'
                          }}>
                            {r.on_time_issue}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '11px 10px' }}>
                        <AnswerPill val={r.q_safe_driving} />
                        {r.safe_driving_issue && (
                          <div style={{
                            marginTop: '4px', padding: '2px 6px', borderRadius: '6px',
                            backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5',
                            color: '#991B1B', fontSize: '10px', fontWeight: '800', maxWidth: '130px'
                          }}>
                            {r.safe_driving_issue}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '11px 10px' }}><AnswerPill val={r.q_polite_staff} /></td>
                      <td style={{ padding: '11px 10px' }}><AnswerPill val={r.q_sufficient_seats} /></td>
                      <td style={{ padding: '11px 10px' }}><AnswerPill val={r.q_changes_communicated} /></td>
                      <td style={{ padding: '11px 12px', minWidth: '210px', maxWidth: '270px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}>
                          <span style={{
                            display: 'inline-block', padding: '1px 7px', borderRadius: '9999px',
                            fontSize: '10px', fontWeight: '800', backgroundColor: subSt.bg, color: subSt.color, border: `1px solid ${subSt.border}`
                          }}>
                            {r.submission_type}
                          </span>
                          {r.vehicle_damage_type && r.vehicle_damage_type !== 'No' && (
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '1px 7px', borderRadius: '9999px',
                              fontSize: '10px', fontWeight: '800', backgroundColor: '#FFEDD5', color: '#9A3412', border: '1px solid #FDBA74'
                            }}>
                              {r.vehicle_damage_image && <Camera size={10} />}
                              Damage: {r.vehicle_damage_type}
                            </span>
                          )}
                        </div>
                        <div
                          title={r.comments || ''}
                          style={{
                            fontSize: '12px', color: r.comments ? '#1E293B' : '#94A3B8', lineHeight: 1.4,
                            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                          }}
                        >
                          {r.comments || (!r.on_time_remark && !r.safe_driving_remark && !r.vehicle_damage_remark ? 'No remarks typed' : '')}
                        </div>
                        {r.on_time_remark && (
                          <div style={{ fontSize: '11px', color: '#92400E', marginTop: '3px', lineHeight: 1.35 }}>
                            <strong>Delay:</strong> {r.on_time_remark}
                          </div>
                        )}
                        {r.safe_driving_remark && (
                          <div style={{ fontSize: '11px', color: '#991B1B', marginTop: '3px', lineHeight: 1.35 }}>
                            <strong>Safety:</strong> {r.safe_driving_remark}
                          </div>
                        )}
                        {r.vehicle_damage_remark && (
                          <div style={{ fontSize: '11px', color: '#9A3412', marginTop: '3px', lineHeight: 1.35 }}>
                            <strong>Damage:</strong> {r.vehicle_damage_remark}
                          </div>
                        )}
                        {r.vehicle_damage_image && (
                          <DamageImagePreview imageUrl={r.vehicle_damage_image} compact />
                        )}
                      </td>
                      <td style={{ padding: '11px 12px', whiteSpace: 'nowrap' }}>
                        {r.rating_overall ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <StarDots value={r.rating_overall} size={12} />
                            <strong style={{ color: '#14245C' }}>{r.rating_overall}/5</strong>
                          </div>
                        ) : (
                          <span style={{ color: '#94A3B8' }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '11px 12px', whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-block', padding: '3px 9px', borderRadius: '9999px',
                          fontSize: '11px', fontWeight: '800', backgroundColor: sb.bg, color: sb.color, border: `1px solid ${sb.border}`
                        }}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '11px 12px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button type="button" onClick={() => handleOpenDetail(r)} style={{
                            padding: '5px 9px', borderRadius: '8px', border: '1px solid #CBD5E1',
                            backgroundColor: '#ffffff', color: '#14245C', fontSize: '11.5px', fontWeight: '700',
                            display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer'
                          }}>
                            <Eye size={13} /> View
                          </button>
                          {isAdmin && (
                            <button type="button" onClick={() => handleDelete(r)} title="Delete response" style={{
                              padding: '5px 8px', borderRadius: '8px', border: '1px solid #FECACA',
                              backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center'
                            }}>
                              <Trash2 size={13} />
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

      {/* Response Detail & Action Modal */}
      {selectedRow && (
        <div className="responsive-modal-backdrop" onClick={() => setSelectedRow(null)} style={{
          position: 'fixed', inset: 0, zIndex: 1150,
          backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
        }}>
          <div className="responsive-modal-card" onClick={(e) => e.stopPropagation()} style={{
            width: '100%', maxWidth: '680px', maxHeight: '90vh',
            backgroundColor: '#ffffff', borderRadius: '18px', overflow: 'hidden',
            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)', display: 'flex', flexDirection: 'column'
          }}>
            <div style={{
              backgroundColor: '#14245C', color: '#ffffff', padding: '14px 20px',
              borderBottom: '3px solid #F5A524', display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ fontSize: '15.5px', fontWeight: '900' }}>
                  {selectedRow.ticket_ref} · {selectedRow.submission_type}
                </div>
                <div style={{ fontSize: '11.5px', color: '#CBD5E1' }}>
                  Submitted {fmtDate(selectedRow.created_at)} · {selectedRow.fleet} Fleet
                </div>
              </div>
              <button type="button" onClick={() => setSelectedRow(null)} aria-label="Close details" style={{
                width: '32px', height: '32px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.14)',
                color: '#ffffff', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <X size={17} />
              </button>
            </div>

            <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '12px 14px', border: '1px solid #E2E8F0' }}>
                <div><strong>Name:</strong> {selectedRow.student_name || '—'}</div>
                <div><strong>Roll No:</strong> {selectedRow.roll_no || '—'}</div>
                <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                  <span><strong>Email:</strong> {selectedRow.email || '—'}</span>
                  {selectedRow.email_status && (
                    <span
                      title={selectedRow.email_error || (selectedRow.email_sent_at ? `Sent ${fmtDate(selectedRow.email_sent_at)}` : '')}
                      style={{
                        fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '9999px',
                        backgroundColor: selectedRow.email_status === 'sent' ? '#E4F6EC' : (selectedRow.email_status === 'failed' ? '#FDE8E8' : '#F1F5F9'),
                        color: selectedRow.email_status === 'sent' ? '#0F6B3A' : (selectedRow.email_status === 'failed' ? '#991B1B' : '#64748B'),
                        border: `1px solid ${selectedRow.email_status === 'sent' ? '#86EFAC' : (selectedRow.email_status === 'failed' ? '#FECACA' : '#CBD5E1')}`
                      }}
                    >
                      Confirmation Email: {selectedRow.email_status === 'sent' ? 'Sent ✓' : (selectedRow.email_status === 'failed' ? 'Failed' : selectedRow.email_status)}
                    </span>
                  )}
                </div>
                <div><strong>Fleet / Bus:</strong> {selectedRow.fleet} · {selectedRow.vehicle_no || 'Unspecified'}</div>
                <div><strong>Route:</strong> {selectedRow.route || '—'}</div>
                <div><strong>Boarding Stop:</strong> {selectedRow.boarding_point || '—'}</div>
                <div><strong>Travel Date:</strong> {selectedRow.travel_date || '—'}</div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {(masterQuestions.length > 0
                  ? masterQuestions.filter((q) => {
                      const k = String(q.question_key || '');
                      return !k.startsWith('sys_') && k !== 'comments' && k !== 'rating_overall';
                    })
                  : QUESTION_LABELS.map(([qk, qlbl]) => ({ question_key: qk, question_text: qlbl, question_type: 'multiple_choice' }))
                ).map((q, idx) => {
                  const ansVal = selectedRow.custom_answers?.[q.question_key] ?? selectedRow[q.question_key];
                  return (
                    <div key={q.question_key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '8px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <span style={{ fontWeight: '600', color: '#1E293B', lineHeight: 1.35 }}>{idx + 1}. {q.question_text}</span>
                      {q.question_type === 'star_rating' ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: '800', color: '#B45309', whiteSpace: 'nowrap' }}>
                          {ansVal ? <><StarDots value={ansVal} size={12} /> {ansVal}/5</> : '—'}
                        </span>
                      ) : Array.isArray(ansVal) ? (
                        <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#14245C' }}>{ansVal.join(', ') || '—'}</span>
                      ) : q.question_type === 'short_answer' || q.question_type === 'paragraph' || q.question_type === 'email' || q.question_type === 'date' ? (
                        <span style={{ fontSize: '12px', fontWeight: '600', color: '#0F172A', maxWidth: '240px', textAlign: 'right' }}>{ansVal || '—'}</span>
                      ) : (
                        <AnswerPill val={ansVal} />
                      )}
                    </div>
                  );
                })}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', borderRadius: '10px', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D' }}>
                  <span style={{ fontWeight: '800', color: '#14245C' }}>Overall Satisfaction</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: '900', color: '#B45309' }}>
                    {selectedRow.rating_overall ? <><StarDots value={selectedRow.rating_overall} size={14} /> {selectedRow.rating_overall} / 5</> : '—'}
                  </span>
                </div>
              </div>

              {selectedRow.on_time_issue && (
                <div style={{ padding: '11px 13px', borderRadius: '11px', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D', borderLeft: '4px solid #D97706' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#92400E', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <AlertTriangle size={13} /> Punctuality / Delay Issue: {selectedRow.on_time_issue}
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {selectedRow.on_time_remark || 'No additional remark provided.'}
                  </div>
                </div>
              )}

              {selectedRow.safe_driving_issue && (
                <div style={{ padding: '11px 13px', borderRadius: '11px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderLeft: '4px solid #DC2626' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#991B1B', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <AlertTriangle size={13} /> Safety / Driving Issue: {selectedRow.safe_driving_issue}
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {selectedRow.safe_driving_remark || 'No additional remark provided.'}
                  </div>
                </div>
              )}

              {selectedRow.vehicle_damage_type && selectedRow.vehicle_damage_type !== 'No' && (
                <div style={{ padding: '12px 13px', borderRadius: '11px', backgroundColor: '#FFF7ED', border: '1px solid #FDBA74', borderLeft: '4px solid #EA580C' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#9A3412', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Camera size={13} /> Vehicle Damage ({selectedRow.vehicle_damage_type})
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                    {selectedRow.vehicle_damage_remark || 'No remark provided.'}
                  </div>
                  <DamageImagePreview imageUrl={selectedRow.vehicle_damage_image} />
                </div>
              )}

              <div>
                <div style={{ fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>Suggestions to improve our service</div>
                <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', color: '#0F172A', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                  {selectedRow.comments || 'No suggestions provided.'}
                </div>
              </div>

              <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '5px' }}>Review Status</label>
                  <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={{ width: '100%', minHeight: '40px', padding: '8px 12px', borderRadius: '10px', border: '1.5px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#14245C' }}>
                    <option value="New">New</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '5px' }}>Action Taken / Internal Note</label>
                  <textarea
                    rows={3}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Add action taken or follow-up note..."
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1.5px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box', resize: 'vertical' }}
                  />
                  {selectedRow.reviewed_by && (
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                      Last updated by {selectedRow.reviewed_by}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" onClick={() => setSelectedRow(null)} style={{ minHeight: '38px', padding: '8px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#334155', fontWeight: '700', cursor: 'pointer' }}>
                    Cancel
                  </button>
                  <button type="button" disabled={savingId === selectedRow.id} onClick={() => handleSaveReview(selectedRow.id, editStatus, editNote)} style={{
                    minHeight: '38px', padding: '8px 18px', borderRadius: '10px',
                    backgroundColor: '#14245C', color: '#F5A524', border: 'none',
                    fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
                  }}>
                    <Save size={14} /> {savingId === selectedRow.id ? 'Saving...' : 'Save Update'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <TransportFeedbackQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        initialMode="universal"
      />
    </div>
  );
}
