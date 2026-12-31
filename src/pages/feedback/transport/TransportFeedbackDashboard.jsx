import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquareText, Star, RefreshCw, Download, Copy, Check, ExternalLink,
  Search, Trash2, AlertTriangle, CheckCircle2, Eye, X, Save, Bus, Filter, Settings2, QrCode, Camera,
  ChevronDown, ChevronUp, FileSpreadsheet, Calendar, Mail, Lock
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
  Completed: { bg: '#E4F6EC', color: '#0F6B3A', border: '#86EFAC' },
  Resolved: { bg: '#E4F6EC', color: '#0F6B3A', border: '#86EFAC' }
};

const fmtMonthLabel = (ym) => {
  if (!ym || !/^\d{4}-\d{2}$/.test(String(ym))) return ym || '';
  const [yr, mo] = String(ym).split('-').map(Number);
  const dt = new Date(yr, mo - 1, 1);
  return Number.isNaN(dt.getTime()) ? ym : dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

const getTodayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getThisMonthIso = () => getTodayIso().slice(0, 7);

const QUESTION_LABELS = [
  ['q_on_time', 'Does the bus arrive and leave on time every day?'],
  ['q_safe_driving', 'Do you feel safe during travel with proper driving and discipline maintained?'],
  ['q_polite_staff', 'Are the driver and attender Polite and professional in their behaviour?'],
  ['q_sufficient_seats', 'Do you get sufficient seating space available for all passengers every day?'],
  ['q_changes_communicated', 'If any route or schedule changes communicated clearly and in advance?']
];

const isLowRating = (val) => {
  if (val === undefined || val === null || val === '') return false;
  const s = String(val).trim().toLowerCase();
  if (s === 'no') return true;
  const num = Number(s);
  return Number.isFinite(num) && num > 0 && num <= 2;
};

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

const fmtDateDot = (iso) => {
  if (!iso) return '—';
  const s = String(iso);
  return s.length >= 16 ? `${s.slice(0, 10)} · ${s.slice(11, 16)}` : s;
};

function ServiceCheckCircles({ row }) {
  const items = [
    { label: 'On time', val: row.q_on_time },
    { label: 'Safety', val: row.q_safe_driving },
    { label: 'Polite', val: row.q_polite_staff },
    { label: 'Seats', val: row.q_sufficient_seats }
  ];

  const getCircleStyle = (rawVal) => {
    const s = rawVal === undefined || rawVal === null ? '' : String(rawVal).trim();
    if (/^[1-5]$/.test(s)) {
      const n = Number(s);
      if (n <= 2) return { text: s, bg: '#FDECEC', border: '#DC2626', color: '#991B1B', tip: `${s} / 5`, isSometimes: false };
      if (n === 3) return { text: s, bg: '#FEF3DC', border: '#D98200', color: '#78350F', tip: `${s} / 5`, isSometimes: false };
      return { text: s, bg: '#E8F7EE', border: '#16A34A', color: '#0F6B3A', tip: `${s} / 5`, isSometimes: false };
    }
    if (s === 'Yes') return { text: '✓', bg: '#E8F7EE', border: '#16A34A', color: '#0F6B3A', tip: 'Yes', isSometimes: false };
    if (s === 'Sometimes') return { text: '~', bg: '#FEF3DC', border: '#D98200', color: '#4A2C00', tip: 'Sometimes', isSometimes: true };
    if (s === 'No') return { text: '✕', bg: '#FDECEC', border: '#DC2626', color: '#991B1B', tip: 'No', isSometimes: false };
    return { text: '—', bg: '#F1F5F9', border: '#CBD5E1', color: '#64748B', tip: s || 'Not answered', isSometimes: false };
  };

  const rendered = items.map((it) => ({ ...it, st: getCircleStyle(it.val) }));
  const hasSometimes = rendered.some((it) => it.st.isSometimes);

  const routeVal = row.q_changes_communicated ? String(row.q_changes_communicated).trim() : '';
  const routeColor = routeVal === 'Yes'
    ? '#0F6B3A'
    : routeVal === 'No'
      ? '#991B1B'
      : routeVal === 'Sometimes'
        ? '#92400E'
        : routeVal === 'No Changes'
          ? '#1E3A8A'
          : /^[1-5]$/.test(routeVal)
            ? (Number(routeVal) <= 2 ? '#991B1B' : Number(routeVal) === 3 ? '#92400E' : '#0F6B3A')
            : '#64748B';
  const routeDisplay = /^[1-5]$/.test(routeVal) ? `${routeVal}/5` : (routeVal || '—');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        {rendered.map(({ label, st }) => (
          <div
            key={label}
            title={`${label}: ${st.tip}`}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', minWidth: '42px' }}
          >
            <div style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              border: `1.8px solid ${st.border}`,
              backgroundColor: st.bg,
              color: st.color,
              fontSize: st.text === '~' ? '15px' : '13px',
              fontWeight: '800',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums'
            }}>
              {st.text}
            </div>
            <span style={{ fontSize: '10.5px', fontWeight: '500', color: '#64748B', whiteSpace: 'nowrap' }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      {hasSometimes && (
        <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '500', lineHeight: 1.25 }}>
          ~ means Sometimes
        </div>
      )}

      <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: '500', lineHeight: 1.25 }}>
        Route info:{' '}
        <strong style={{ color: routeColor, fontWeight: '700' }}>{routeDisplay}</strong>
      </div>

      {(row.on_time_issue || row.safe_driving_issue) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', fontSize: '10.5px', fontWeight: '600', lineHeight: 1.3 }}>
          {row.on_time_issue && (
            <span style={{ color: '#92400E' }}>On time: {row.on_time_issue}</span>
          )}
          {row.safe_driving_issue && (
            <span style={{ color: '#991B1B' }}>Safety: {row.safe_driving_issue}</span>
          )}
        </div>
      )}
    </div>
  );
}

function AnswerPill({ val }) {
  if (val === undefined || val === null || val === '') return <span style={{ color: '#94A3B8' }}>—</span>;
  const s = String(val).trim();
  if (/^[1-5]$/.test(s)) {
    const n = Number(s);
    const tone = n <= 2
      ? { bg: '#FEF2F2', color: '#991B1B', border: '#FCA5A5', star: '#DC2626' }
      : n === 3
        ? { bg: '#FFFBEB', color: '#92400E', border: '#FCD34D', star: '#D97706' }
        : { bg: '#ECFDF5', color: '#065F46', border: '#86EFAC', star: '#16A34A' };
    return (
      <span
        title={`${n} out of 5 stars`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '3px 9px',
          borderRadius: '9999px',
          fontSize: '11px',
          fontWeight: '800',
          backgroundColor: tone.bg,
          color: tone.color,
          border: `1px solid ${tone.border}`,
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums'
        }}
      >
        <Star size={11} color={tone.star} fill={tone.star} />
        <span>{n}/5</span>
      </span>
    );
  }
  const st = ANS_BADGE[s] || { bg: '#F1F5F9', color: '#334155', border: '#CBD5E1' };
  return (
    <span style={{
      display: 'inline-block',
      padding: '3px 9px',
      borderRadius: '9999px',
      fontSize: '11px',
      fontWeight: '800',
      backgroundColor: st.bg,
      color: st.color,
      border: `1px solid ${st.border}`,
      whiteSpace: 'nowrap'
    }}>
      {s}
    </span>
  );
}

export default function TransportFeedbackDashboard({ currentUser = null, onOpenFormMaster = null }) {
  const [rows, setRows] = useState([]);
  const [masterQuestions, setMasterQuestions] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    total_all: 0,
    filtered_count: 0,
    avg_overall: 0,
    new_feedback_count: 0,
    repeated_count: 0,
    new_count: 0,
    reviewed_count: 0,
    resolved_count: 0,
    damage_count: 0,
    low_count: 0,
    question_stats: [],
    by_rating: {},
    by_fleet: [],
    available_months: []
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const [monthFilter, setMonthFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [fleetFilter, setFleetFilter] = useState('all');
  const [subTypeFilter, setSubTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedRow, setSelectedRow] = useState(null);
  const [expandedQs, setExpandedQs] = useState({});
  const [editStatus, setEditStatus] = useState('New');
  const [editNote, setEditNote] = useState('');
  const [closeNoteError, setCloseNoteError] = useState('');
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
    setTimeout(() => setToast(''), 3500);
  };

  const buildQueryParams = useCallback(() => {
    const qs = new URLSearchParams();
    if (monthFilter !== 'all') qs.set('month', monthFilter);
    if (dateFrom) qs.set('date_from', dateFrom);
    if (dateTo) qs.set('date_to', dateTo);
    if (fleetFilter !== 'all') qs.set('fleet', fleetFilter);
    if (subTypeFilter !== 'all') qs.set('submission_type', subTypeFilter);
    if (statusFilter !== 'all') qs.set('status', statusFilter);
    if (ratingFilter !== 'all') qs.set('rating_bucket', ratingFilter);
    if (searchTerm.trim()) qs.set('search', searchTerm.trim());
    return qs.toString();
  }, [monthFilter, dateFrom, dateTo, fleetFilter, subTypeFilter, statusFilter, ratingFilter, searchTerm]);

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
        const nextTotalAll = Number(data.summary.total_all ?? data.summary.total ?? 0);
        if (silent && prevTotalRef.current !== null && nextTotalAll > prevTotalRef.current) {
          const diff = nextTotalAll - prevTotalRef.current;
          setToast(`+${diff} new feedback response${diff === 1 ? '' : 's'} received!`);
          setTimeout(() => setToast(''), 3500);
        }
        prevTotalRef.current = nextTotalAll;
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
    setCloseNoteError('');
    const nextExpanded = {};
    const ca = row.custom_answers || {};
    if (row.on_time_issue || ca.on_time_issue || row.on_time_remark || ca.on_time_remark) {
      nextExpanded.q_on_time = true;
    }
    if (row.safe_driving_issue || ca.safe_driving_issue || row.safe_driving_remark || ca.safe_driving_remark) {
      nextExpanded.q_safe_driving = true;
    }
    if (ca.seats_remark) {
      nextExpanded.q_sufficient_seats = true;
    }
    if (ca.changes_remark) {
      nextExpanded.q_changes_communicated = true;
    }
    setExpandedQs(nextExpanded);
  };

  const isAdmin = String(currentUser?.role || '').toLowerCase() === 'admin';

  const handleSaveReview = async (id, nextStatus, nextNote, studentEmail = '') => {
    const isAlreadyClosed = selectedRow && (selectedRow.status === 'Completed' || selectedRow.status === 'Resolved');
    if (isAlreadyClosed && !isAdmin) {
      setCloseNoteError('This feedback is already completed. Only an Admin can edit or reopen it.');
      return;
    }
    const trimmedNote = String(nextNote || '').trim();
    const isClosing = nextStatus === 'Completed' || nextStatus === 'Resolved';
    if (isClosing && !trimmedNote) {
      setCloseNoteError('Please enter a closing / resolution remark before marking as Completed.');
      return;
    }
    setCloseNoteError('');
    setSavingId(id);
    try {
      const res = await fetch(`/api/transport/feedback/responses/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, admin_note: trimmedNote })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Failed to update status');
      if (data.resolution_email_status === 'sent') {
        showToast(`Marked ${nextStatus} · Closure email sent ✓ to ${studentEmail || 'student'}`);
      } else if (data.resolution_email_status && data.resolution_email_status !== '') {
        showToast(`Marked ${nextStatus} · Mail ${data.resolution_email_status}: ${data.resolution_email_error || 'Check Admin → Email Settings'}`);
      } else {
        showToast(`Updated to ${nextStatus}`);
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
      const res = await fetch(`/api/transport/feedback/responses/${row.id}/resend-completion-email`, {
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

  const handleExportExcel = () => {
    const qs = buildQueryParams();
    window.open(`${APP_BASE}/api/transport/feedback/export-excel${qs ? `?${qs}` : ''}`, '_blank', 'noopener,noreferrer');
  };

  const clearPeriodFilters = () => {
    setMonthFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const clearAllFilters = () => {
    clearPeriodFilters();
    setFleetFilter('all');
    setSubTypeFilter('all');
    setStatusFilter('all');
    setRatingFilter('all');
    setSearchTerm('');
  };

  const periodActive = monthFilter !== 'all' || Boolean(dateFrom) || Boolean(dateTo);
  const filtersActive =
    periodActive ||
    fleetFilter !== 'all' ||
    subTypeFilter !== 'all' ||
    statusFilter !== 'all' ||
    ratingFilter !== 'all' ||
    Boolean(searchTerm.trim());

  const availableMonths = useMemo(() => {
    const list = Array.isArray(summary.available_months) ? [...summary.available_months] : [];
    const thisMo = getThisMonthIso();
    if (!list.includes(thisMo)) list.unshift(thisMo);
    return Array.from(new Set(list)).sort().reverse();
  }, [summary.available_months]);

  const activePeriodLabel = useMemo(() => {
    if (monthFilter !== 'all') return fmtMonthLabel(monthFilter);
    if (dateFrom && dateTo) return dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;
    if (dateFrom) return `From ${dateFrom}`;
    if (dateTo) return `Until ${dateTo}`;
    return 'All Dates';
  }, [monthFilter, dateFrom, dateTo]);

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

            <button type="button" onClick={handleExportExcel} style={{
              minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
              border: '1.5px solid #0F6B3A', backgroundColor: '#0F6B3A', color: '#ffffff',
              fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px',
              cursor: 'pointer', boxShadow: '0 2px 8px rgba(15, 107, 58, 0.2)'
            }}>
              <FileSpreadsheet size={15} /> <span>Export Excel (.xlsx)</span>
            </button>

            <button type="button" onClick={handleExportCsv} title="Download filtered CSV" style={{
              minHeight: '38px', padding: '7px 12px', borderRadius: '10px',
              border: '1px solid #D5DCEE', backgroundColor: '#ffffff', color: '#14245C',
              fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer'
            }}>
              <Download size={14} /> <span>CSV</span>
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

      {/* Top Period Filter Bar — Monthly & Date Range */}
      <div style={{
        backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #DCE3F2',
        padding: '12px 18px', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            fontSize: '11.5px', fontWeight: '800', color: '#14245C',
            textTransform: 'uppercase', letterSpacing: '0.05em'
          }}>
            <Calendar size={14} color="#2F4BB8" /> Report Period
          </span>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label htmlFor="tfb-month-filter" style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B' }}>Month</label>
            <select
              id="tfb-month-filter"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setDateFrom('');
                setDateTo('');
              }}
              style={{
                minHeight: '36px', padding: '5px 10px', borderRadius: '9px',
                border: monthFilter !== 'all' ? '1.5px solid #2F4BB8' : '1px solid #CBD5E1',
                backgroundColor: monthFilter !== 'all' ? '#EAF0FF' : '#ffffff',
                fontSize: '12.5px', fontWeight: '700', color: '#14245C'
              }}
            >
              <option value="all">All Months</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>{fmtMonthLabel(ym)}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label htmlFor="tfb-date-from" style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B' }}>From</label>
            <input
              id="tfb-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setMonthFilter('all');
              }}
              style={{
                minHeight: '36px', padding: '5px 10px', borderRadius: '9px',
                border: dateFrom ? '1.5px solid #2F4BB8' : '1px solid #CBD5E1',
                backgroundColor: dateFrom ? '#EAF0FF' : '#ffffff',
                fontSize: '12.5px', fontWeight: '700', color: '#14245C'
              }}
            />
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <label htmlFor="tfb-date-to" style={{ fontSize: '11.5px', fontWeight: '700', color: '#64748B' }}>To</label>
            <input
              id="tfb-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setMonthFilter('all');
              }}
              style={{
                minHeight: '36px', padding: '5px 10px', borderRadius: '9px',
                border: dateTo ? '1.5px solid #2F4BB8' : '1px solid #CBD5E1',
                backgroundColor: dateTo ? '#EAF0FF' : '#ffffff',
                fontSize: '12.5px', fontWeight: '700', color: '#14245C'
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              const t = getTodayIso();
              setMonthFilter('all');
              setDateFrom(t);
              setDateTo(t);
            }}
            style={{
              minHeight: '32px', padding: '4px 11px', borderRadius: '9999px',
              border: dateFrom === getTodayIso() && dateTo === getTodayIso() ? '1.5px solid #14245C' : '1px solid #CBD5E1',
              backgroundColor: dateFrom === getTodayIso() && dateTo === getTodayIso() ? '#14245C' : '#F8FAFC',
              color: dateFrom === getTodayIso() && dateTo === getTodayIso() ? '#F5A524' : '#334155',
              fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              setMonthFilter(getThisMonthIso());
              setDateFrom('');
              setDateTo('');
            }}
            style={{
              minHeight: '32px', padding: '4px 11px', borderRadius: '9999px',
              border: monthFilter === getThisMonthIso() ? '1.5px solid #14245C' : '1px solid #CBD5E1',
              backgroundColor: monthFilter === getThisMonthIso() ? '#14245C' : '#F8FAFC',
              color: monthFilter === getThisMonthIso() ? '#F5A524' : '#334155',
              fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            This Month
          </button>
          {periodActive && (
            <button
              type="button"
              onClick={clearPeriodFilters}
              style={{
                minHeight: '32px', padding: '4px 11px', borderRadius: '9999px',
                border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B',
                fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
              }}
            >
              Clear Dates
            </button>
          )}
          <span style={{
            fontSize: '11.5px', fontWeight: '800', padding: '4px 10px', borderRadius: '9999px',
            backgroundColor: periodActive ? '#EAF0FF' : '#F1F5F9',
            color: periodActive ? '#1E3A8A' : '#475569',
            border: periodActive ? '1px solid #BFDBFE' : '1px solid #E2E8F0'
          }}>
            {periodActive
              ? `${activePeriodLabel} · ${summary.total} of ${summary.total_all ?? summary.total}`
              : `${summary.total} Responses (All Dates)`}
          </span>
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
            Completed / Closed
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
      <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E5E7EB', overflow: 'hidden', boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)' }}>
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid #EDF0F5',
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', backgroundColor: '#FFFFFF'
        }}>
          <div className="responsive-search-wrap" style={{ position: 'relative', flex: '1 1 260px', minWidth: '180px' }}>
            <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search name, roll no, email, bus, route, suggestions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%', minHeight: '40px', padding: '8px 14px 8px 34px',
                borderRadius: '10px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF',
                fontSize: '13px', fontWeight: '500', color: '#0F172A', boxSizing: 'border-box'
              }}
            />
          </div>

          <select value={subTypeFilter} onChange={(e) => setSubTypeFilter(e.target.value)} style={{ minHeight: '40px', padding: '7px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13px', fontWeight: '600', color: '#0F172A', backgroundColor: '#ffffff' }}>
            <option value="all">New &amp; Repeated</option>
            <option value="New Feedback">New Feedback</option>
            <option value="Repeated">Repeated</option>
          </select>

          <select value={fleetFilter} onChange={(e) => setFleetFilter(e.target.value)} style={{ minHeight: '40px', padding: '7px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13px', fontWeight: '600', color: '#0F172A', backgroundColor: '#ffffff' }}>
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

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minHeight: '40px', padding: '7px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13px', fontWeight: '600', color: '#0F172A', backgroundColor: '#ffffff' }}>
            <option value="all">All Status</option>
            <option value="New">New</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Completed">Completed / Closed</option>
          </select>

          <select value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} style={{ minHeight: '40px', padding: '7px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '13px', fontWeight: '600', color: '#0F172A', backgroundColor: '#ffffff' }}>
            <option value="all">All Ratings</option>
            <option value="low">Low (1–2 ★)</option>
            <option value="mid">Neutral (3 ★)</option>
            <option value="high">Satisfied (4–5 ★)</option>
          </select>

          {filtersActive && (
            <button type="button" onClick={clearAllFilters} style={{
              minHeight: '38px', padding: '6px 12px', borderRadius: '10px',
              border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#991B1B',
              fontSize: '12px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer'
            }}>
              <Filter size={12} /> Clear All
            </button>
          )}
          <span style={{ fontSize: '12px', color: '#64748B', fontWeight: '500', marginLeft: 'auto', whiteSpace: 'nowrap' }}>
            Showing {rows.length} row{rows.length === 1 ? '' : 's'}
          </span>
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
            <table style={{ width: '100%', minWidth: '1020px', borderCollapse: 'collapse', fontSize: '12.5px', backgroundColor: '#FFFFFF' }}>
              <thead>
                <tr style={{ backgroundColor: '#FAFBFD', color: '#64748B', textAlign: 'left', fontSize: '12px', borderBottom: '1px solid #E5E7EB' }}>
                  <th style={{ padding: '12px 18px', fontWeight: '600', width: '11%', whiteSpace: 'nowrap' }}>Feedback</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600', width: '16%' }}>Student</th>
                  <th style={{ padding: '12px 18px 12px 14px', fontWeight: '600', width: '16%' }}>Route &amp; bus</th>
                  <th style={{ padding: '12px 16px', fontWeight: '600', width: '21%' }}>Service check</th>
                  <th style={{ padding: '12px 16px', fontWeight: '600', width: '16%' }}>Remarks &amp; damage</th>
                  <th style={{ padding: '12px 14px', fontWeight: '600', width: '10%', whiteSpace: 'nowrap' }}>Rating &amp; status</th>
                  <th style={{ padding: '12px 18px', fontWeight: '600', textAlign: 'right', whiteSpace: 'nowrap', width: '1%' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isRepeated = r.submission_type === 'Repeated';
                  const sb = STATUS_BADGE[r.status] || STATUS_BADGE.New;
                  const extraStudentFields = masterQuestions.filter((q) => {
                    const k = String(q.question_key || '');
                    return (q.section === 'student' || q.section === 'bus') && !k.startsWith('sys_') && r.custom_answers?.[k];
                  });
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #EDF0F5', verticalAlign: 'middle', backgroundColor: '#FFFFFF' }}>
                      {/* 1. Feedback */}
                      <td style={{ padding: '18px 18px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A', fontSize: '13px', letterSpacing: '-0.01em' }}>{r.ticket_ref}</div>
                        <div style={{
                          marginTop: '3px',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          color: isRepeated ? '#B45309' : '#2F55C9'
                        }}>
                          {r.submission_type}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                          {fmtDateDot(r.created_at)}
                        </div>
                      </td>

                      {/* 2. Student */}
                      <td style={{ padding: '18px 14px', maxWidth: '220px' }}>
                        <div style={{ fontSize: '12.5px', color: '#0F172A', lineHeight: 1.35 }}>
                          <span style={{ fontWeight: '700' }}>{r.student_name || '—'}</span>
                          {r.roll_no && <span style={{ color: '#64748B', fontWeight: '500' }}> · {r.roll_no}</span>}
                        </div>
                        {r.email && (
                          <div
                            title={r.email}
                            style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {r.email}
                          </div>
                        )}
                        {extraStudentFields.map((q) => {
                          const v = r.custom_answers[q.question_key];
                          const txt = Array.isArray(v) ? v.join(', ') : String(v);
                          return (
                            <div
                              key={q.question_key}
                              title={`${q.question_text}: ${txt}`}
                              style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}
                            >
                              {txt}
                            </div>
                          );
                        })}
                      </td>

                      {/* 3. Route & bus */}
                      <td style={{ padding: '18px 20px 18px 14px', maxWidth: '210px' }}>
                        <div style={{ fontWeight: '700', color: '#0F172A', fontSize: '12.5px', lineHeight: 1.3, wordBreak: 'break-word' }}>
                          {r.route || r.vehicle_no || 'Unspecified'}
                        </div>
                        <div style={{ fontSize: '11.5px', fontWeight: '500', color: '#3B5BDB', marginTop: '3px', lineHeight: 1.3 }}>
                          {r.vehicle_no ? `${r.vehicle_no} · ` : ''}{r.fleet} Fleet
                        </div>
                        {r.boarding_point && (
                          <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>Stop: {r.boarding_point}</div>
                        )}
                      </td>

                      {/* 4. Service check (4 circles + legend + Route info) */}
                      <td style={{ padding: '14px 16px', minWidth: '220px' }}>
                        <ServiceCheckCircles row={r} />
                      </td>

                      {/* 5. Remarks & damage */}
                      <td style={{ padding: '18px 14px 18px 16px', maxWidth: '220px' }}>
                        {r.vehicle_damage_type && r.vehicle_damage_type !== 'No' && (
                          <div style={{ marginBottom: '4px' }}>
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 7px', borderRadius: '9999px',
                              fontSize: '10px', fontWeight: '800', backgroundColor: '#FFEDD5', color: '#9A3412', border: '1px solid #FDBA74'
                            }}>
                              {r.vehicle_damage_image && <Camera size={10} />}
                              Damage: {r.vehicle_damage_type}
                            </span>
                          </div>
                        )}
                        <div
                          title={r.comments || ''}
                          style={{
                            fontSize: '12px', color: r.comments ? '#1E293B' : '#94A3B8', lineHeight: 1.4,
                            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                          }}
                        >
                          {r.comments || (!r.on_time_remark && !r.safe_driving_remark && !r.vehicle_damage_remark && !r.custom_answers?.seats_remark && !r.custom_answers?.changes_remark && !r.custom_answers?.overall_rating_remark ? 'No remarks typed' : '')}
                        </div>
                        {r.on_time_remark && (
                          <div style={{ fontSize: '11px', color: '#92400E', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Delay:</strong> {r.on_time_remark}
                          </div>
                        )}
                        {r.safe_driving_remark && (
                          <div style={{ fontSize: '11px', color: '#991B1B', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Safety:</strong> {r.safe_driving_remark}
                          </div>
                        )}
                        {r.custom_answers?.seats_remark && (
                          <div style={{ fontSize: '11px', color: '#92400E', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Seats:</strong> {r.custom_answers.seats_remark}
                          </div>
                        )}
                        {r.custom_answers?.changes_remark && (
                          <div style={{ fontSize: '11px', color: '#3730A3', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Route info:</strong> {r.custom_answers.changes_remark}
                          </div>
                        )}
                        {r.custom_answers?.overall_rating_remark && (
                          <div style={{ fontSize: '11px', color: '#991B1B', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Rating:</strong> {r.custom_answers.overall_rating_remark}
                          </div>
                        )}
                        {r.vehicle_damage_remark && (
                          <div style={{ fontSize: '11px', color: '#9A3412', marginTop: '3px', lineHeight: 1.3 }}>
                            <strong>Damage:</strong> {r.vehicle_damage_remark}
                          </div>
                        )}
                        {r.vehicle_damage_image && (
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(r)}
                            title="Click to view attached image in details"
                            style={{
                              marginTop: '5px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              backgroundColor: '#E4F6EC',
                              border: '1px solid #86EFAC',
                              color: '#0F6B3A',
                              fontSize: '10.5px',
                              fontWeight: '800',
                              cursor: 'pointer'
                            }}
                          >
                            <Camera size={11} />
                            <span>Image: Yes</span>
                          </button>
                        )}
                        {(r.status === 'Completed' || r.status === 'Resolved') && r.admin_note && (
                          <div
                            title={`Closing Remark: ${r.admin_note}`}
                            style={{
                              marginTop: '4px', fontSize: '11.5px', color: '#065F46', lineHeight: 1.35,
                              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                            }}
                          >
                            <strong>Closed:</strong> {r.admin_note}
                          </div>
                        )}
                      </td>

                      {/* 6. Rating & status */}
                      <td style={{ padding: '18px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '5px' }}>
                          {r.rating_overall ? (
                            <div title={`${r.rating_overall} out of 5 stars`} style={{ display: 'inline-flex', alignItems: 'center' }}>
                              <StarDots value={r.rating_overall} size={12} />
                            </div>
                          ) : (
                            <span style={{ color: '#94A3B8', fontSize: '11.5px' }}>—</span>
                          )}
                          <span
                            title={(r.status === 'Completed' || r.status === 'Resolved') && !isAdmin ? 'Completed — Only Admin can edit or reopen' : undefined}
                            style={{
                              display: 'inline-block', padding: '3px 11px', borderRadius: '9999px',
                              fontSize: '11.5px', fontWeight: '700', backgroundColor: sb.bg, color: sb.color, border: `1px solid ${sb.border}`
                            }}
                          >
                            {r.status}
                          </span>
                          {r.resolution_email_status && (
                            <span
                              title={r.resolution_email_error || (r.resolution_email_sent_at ? `Closing email sent ${fmtDate(r.resolution_email_sent_at)}` : '')}
                              style={{
                                fontSize: '11px', fontWeight: '600',
                                color: r.resolution_email_status === 'sent' ? '#0F6B3A' : (r.resolution_email_status === 'failed' ? '#991B1B' : '#64748B')
                              }}
                            >
                              {r.resolution_email_status === 'sent' ? 'Mail sent' : (r.resolution_email_status === 'failed' ? 'Mail failed' : r.resolution_email_status)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 7. Actions */}
                      <td style={{ padding: '18px 18px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button type="button" onClick={() => handleOpenDetail(r)} style={{
                            padding: '8px 18px', borderRadius: '10px', border: 'none',
                            backgroundColor: '#102057', color: '#FFFFFF', fontSize: '12.5px', fontWeight: '700',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0
                          }}>
                            View
                          </button>
                          {isAdmin && (
                            <button type="button" onClick={() => handleDelete(r)} title="Delete response" style={{
                              width: '36px', height: '36px', minWidth: '36px', padding: 0, borderRadius: '10px',
                              border: '1px solid #FECACA', backgroundColor: '#FFF5F5', color: '#DC2626',
                              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                            }}>
                              <Trash2 size={15} style={{ flexShrink: 0 }} />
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

      {/* Response Detail & Action Modal — Clean 2-Column Executive Full View */}
      {selectedRow && (() => {
        const ca = selectedRow.custom_answers || {};
        const otIssue = selectedRow.on_time_issue || ca.on_time_issue || '';
        const otRemark = selectedRow.on_time_remark || ca.on_time_remark || '';
        const sdIssue = selectedRow.safe_driving_issue || ca.safe_driving_issue || '';
        const sdRemark = selectedRow.safe_driving_remark || ca.safe_driving_remark || '';
        const dmgType = selectedRow.vehicle_damage_type || ca.vehicle_damage_type || '';
        const dmgRemark = selectedRow.vehicle_damage_remark || ca.vehicle_damage_remark || '';
        const dmgImage = selectedRow.vehicle_damage_image || ca.vehicle_damage_image || '';
        const hasDamageCard = Boolean((dmgType && dmgType !== 'No') || dmgRemark || dmgImage);
        const subSt = SUB_TYPE_BADGE[selectedRow.submission_type] || SUB_TYPE_BADGE['New Feedback'];
        const stBadge = STATUS_BADGE[selectedRow.status] || STATUS_BADGE.New;

        const extraBusStudentFields = masterQuestions.filter((q) => {
          const k = String(q.question_key || '');
          return (q.section === 'bus' || q.section === 'student') && !k.startsWith('sys_') && ca[k] !== undefined && ca[k] !== '';
        });

        const feedbackQList = masterQuestions.length > 0
          ? masterQuestions.filter((q) => {
              const k = String(q.question_key || '');
              const sec = q.section || 'feedback';
              return sec === 'feedback' && !k.startsWith('sys_') && k !== 'comments' && k !== 'rating_overall';
            })
          : QUESTION_LABELS.map(([qk, qlbl]) => ({ question_key: qk, question_text: qlbl, question_type: 'multiple_choice' }));
        const renderedKeys = new Set(feedbackQList.map((q) => q.question_key));

        return (
          <div className="responsive-modal-backdrop" onClick={() => setSelectedRow(null)} style={{
            position: 'fixed', inset: 0, zIndex: 1150,
            backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px'
          }}>
            <div className="responsive-modal-card" onClick={(e) => e.stopPropagation()} style={{
              width: '100%', maxWidth: '1080px', maxHeight: '92vh',
              backgroundColor: '#F4F6FB', borderRadius: '20px', overflow: 'hidden',
              boxShadow: '0 28px 70px rgba(15, 23, 42, 0.42)', display: 'flex', flexDirection: 'column'
            }}>
              {/* Executive Header Bar */}
              <div style={{
                background: 'linear-gradient(135deg, #0F1C47 0%, #14245C 65%, #1E3A8A 100%)',
                color: '#ffffff', padding: '15px 22px',
                borderBottom: '3px solid #F5A524',
                display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '-0.02em' }}>
                      {selectedRow.ticket_ref}
                    </span>
                    <span style={{
                      fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px',
                      backgroundColor: subSt.bg, color: subSt.color, border: `1px solid ${subSt.border}`
                    }}>
                      {selectedRow.submission_type}
                    </span>
                    <span style={{
                      fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px',
                      backgroundColor: stBadge.bg, color: stBadge.color, border: `1px solid ${stBadge.border}`
                    }}>
                      {selectedRow.status}
                    </span>
                    {selectedRow.email_status && (
                      <span
                        title={selectedRow.email_error || (selectedRow.email_sent_at ? `Sent ${fmtDate(selectedRow.email_sent_at)}` : '')}
                        style={{
                          fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px',
                          backgroundColor: selectedRow.email_status === 'sent' ? '#E4F6EC' : (selectedRow.email_status === 'failed' ? '#FDE8E8' : '#F1F5F9'),
                          color: selectedRow.email_status === 'sent' ? '#0F6B3A' : (selectedRow.email_status === 'failed' ? '#991B1B' : '#475569'),
                          border: `1px solid ${selectedRow.email_status === 'sent' ? '#86EFAC' : (selectedRow.email_status === 'failed' ? '#FECACA' : '#CBD5E1')}`
                        }}
                      >
                        Email: {selectedRow.email_status === 'sent' ? 'Sent ✓' : (selectedRow.email_status === 'failed' ? 'Failed' : (selectedRow.email_status === 'skipped_high' ? 'Skipped (≥3★)' : selectedRow.email_status))}
                      </span>
                    )}
                    {selectedRow.resolution_email_status && (
                      <span
                        title={selectedRow.resolution_email_error || (selectedRow.resolution_email_sent_at ? `Sent ${fmtDate(selectedRow.resolution_email_sent_at)}` : '')}
                        style={{
                          fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px',
                          backgroundColor: selectedRow.resolution_email_status === 'sent' ? '#DCFCE7' : (selectedRow.resolution_email_status === 'failed' ? '#FEE2E2' : '#F1F5F9'),
                          color: selectedRow.resolution_email_status === 'sent' ? '#166534' : (selectedRow.resolution_email_status === 'failed' ? '#991B1B' : '#475569'),
                          border: `1px solid ${selectedRow.resolution_email_status === 'sent' ? '#4ADE80' : (selectedRow.resolution_email_status === 'failed' ? '#FCA5A5' : '#CBD5E1')}`
                        }}
                      >
                        Closure Email: {selectedRow.resolution_email_status === 'sent' ? 'Sent ✓' : (selectedRow.resolution_email_status === 'failed' ? 'Failed' : selectedRow.resolution_email_status)}
                      </span>
                    )}
                    {selectedRow.low_score_alert_status && (
                      <span
                        title={selectedRow.low_score_alert_error || (selectedRow.low_score_alert_sent_at ? `Alert sent ${fmtDate(selectedRow.low_score_alert_sent_at)}` : '')}
                        style={{
                          fontSize: '11px', fontWeight: '800', padding: '2px 9px', borderRadius: '9999px',
                          backgroundColor: selectedRow.low_score_alert_status === 'sent' ? '#FEF2F2' : (selectedRow.low_score_alert_status === 'failed' ? '#FEE2E2' : '#F1F5F9'),
                          color: selectedRow.low_score_alert_status === 'sent' ? '#991B1B' : (selectedRow.low_score_alert_status === 'failed' ? '#991B1B' : '#475569'),
                          border: `1px solid ${selectedRow.low_score_alert_status === 'sent' ? '#FCA5A5' : (selectedRow.low_score_alert_status === 'failed' ? '#F87171' : '#CBD5E1')}`
                        }}
                      >
                        Low-Score Alert: {selectedRow.low_score_alert_status === 'sent' ? 'Sent ✓' : (selectedRow.low_score_alert_status === 'failed' ? 'Failed' : selectedRow.low_score_alert_status)}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '12px', color: '#CBD5E1', fontWeight: '500' }}>
                    Submitted {fmtDate(selectedRow.created_at)} · {selectedRow.fleet} Fleet{selectedRow.route ? ` · ${selectedRow.route}` : ''}
                    {selectedRow.resolved_at ? ` · Closed ${fmtDate(selectedRow.resolved_at)}` : ''}
                  </div>
                </div>

                <button type="button" onClick={() => setSelectedRow(null)} aria-label="Close details" style={{
                  width: '36px', height: '36px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.14)',
                  color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  <X size={18} />
                </button>
              </div>

              {/* Clean 2-Column Body */}
              <div style={{
                padding: '18px 20px',
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                gap: '16px',
                alignItems: 'start',
                fontSize: '13px'
              }}>
                {/* LEFT COLUMN: Student & Bus Details + Damage Card + Suggestions */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
                  {/* Card 1: Student & Route Info */}
                  <div style={{
                    backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0',
                    padding: '14px 16px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
                  }}>
                    <div style={{
                      fontSize: '11px', fontWeight: '900', color: '#14245C',
                      textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px',
                      display: 'flex', alignItems: 'center', gap: '6px'
                    }}>
                      <Bus size={13} color="#F5A524" /> Student &amp; Route Details
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px 14px', fontSize: '12.5px' }}>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Student Name</div>
                        <div style={{ fontWeight: '800', color: '#0F172A' }}>{selectedRow.student_name || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Roll No</div>
                        <div style={{ fontWeight: '800', color: '#2F4BB8' }}>{selectedRow.roll_no || '—'}</div>
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Email</div>
                        <div style={{ fontWeight: '600', color: '#0F172A', wordBreak: 'break-word' }}>{selectedRow.email || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Route Name</div>
                        <div style={{ fontWeight: '800', color: '#14245C' }}>{selectedRow.route || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Fleet / Bus No</div>
                        <div style={{ fontWeight: '700', color: '#0F172A' }}>
                          {selectedRow.fleet}{selectedRow.vehicle_no ? ` · ${selectedRow.vehicle_no}` : ''}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Boarding Stop</div>
                        <div style={{ fontWeight: '600', color: '#0F172A' }}>{selectedRow.boarding_point || '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Travel Date</div>
                        <div style={{ fontWeight: '600', color: '#0F172A' }}>{selectedRow.travel_date || '—'}</div>
                      </div>
                      {extraBusStudentFields.map((ef) => {
                        const rawV = ca[ef.question_key];
                        const valStr = Array.isArray(rawV) ? rawV.join(', ') : String(rawV ?? '—');
                        return (
                          <div key={ef.question_key}>
                            <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>{ef.question_text}</div>
                            <div style={{ fontWeight: '700', color: '#0F172A', wordBreak: 'break-word' }}>{valStr || '—'}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card 2: Overall Satisfaction Highlight */}
                  <div style={{
                    background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
                    borderRadius: '14px', border: '1.5px solid #FCD34D',
                    padding: '13px 16px',
                    display: 'flex', flexDirection: 'column', gap: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                      <div>
                        <div style={{ fontSize: '11px', fontWeight: '900', color: '#92400E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Overall Satisfaction
                        </div>
                        <div style={{ fontSize: '12px', color: '#78350F', fontWeight: '600', marginTop: '1px' }}>
                          {selectedRow.feedback_type || 'Feedback'}
                        </div>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        {selectedRow.rating_overall ? (
                          <>
                            <StarDots value={selectedRow.rating_overall} size={17} />
                            <span style={{ fontSize: '20px', fontWeight: '900', color: '#14245C' }}>
                              {selectedRow.rating_overall}<span style={{ fontSize: '13px', color: '#64748B' }}>/5</span>
                            </span>
                          </>
                        ) : (
                          <span style={{ color: '#94A3B8', fontWeight: '700' }}>—</span>
                        )}
                      </div>
                    </div>
                    {ca.overall_rating_remark && (
                      <div style={{
                        padding: '8px 11px', borderRadius: '9px',
                        backgroundColor: '#FFFFFF', border: '1px solid #FCA5A5', borderLeft: '4px solid #DC2626',
                        fontSize: '12.5px', color: '#0F172A', lineHeight: 1.45, whiteSpace: 'pre-wrap'
                      }}>
                        <div style={{ fontSize: '10.5px', fontWeight: '900', color: '#991B1B', textTransform: 'uppercase', marginBottom: '2px' }}>
                          Reason for {selectedRow.rating_overall}-Star Rating
                        </div>
                        {ca.overall_rating_remark}
                      </div>
                    )}
                  </div>

                  {/* Card 3: Suggestions */}
                  <div style={{
                    backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0',
                    padding: '14px 16px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
                  }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px'
                    }}>
                      <span style={{ fontSize: '11px', fontWeight: '900', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Suggestions / Comments
                      </span>
                      <span style={{
                        fontSize: '10px', fontWeight: '800', padding: '1px 7px', borderRadius: '9999px',
                        backgroundColor: subSt.bg, color: subSt.color, border: `1px solid ${subSt.border}`
                      }}>
                        {selectedRow.submission_type}
                      </span>
                    </div>
                    <div style={{
                      fontSize: '13px', color: selectedRow.comments ? '#0F172A' : '#94A3B8',
                      fontStyle: selectedRow.comments ? 'normal' : 'italic',
                      whiteSpace: 'pre-wrap', lineHeight: 1.5
                    }}>
                      {selectedRow.comments || 'No suggestions provided.'}
                    </div>
                  </div>

                  {/* Card 4: Vehicle Damage Inside / Outside & Photo */}
                  {hasDamageCard && (
                    <div style={{
                      backgroundColor: '#FFF7ED', borderRadius: '14px',
                      border: '1.5px solid #FDBA74', borderLeft: '5px solid #EA580C',
                      padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '6px'
                    }}>
                      <div style={{ fontSize: '11.5px', fontWeight: '900', color: '#9A3412', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Camera size={14} /> Vehicle Damage Inside / Outside: {dmgType || 'Reported'}
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                        {dmgRemark || 'No remark provided.'}
                      </div>
                      <DamageImagePreview imageUrl={dmgImage} />
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: Feedback Answers (with clickable remark drawers) + Admin Review */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
                  {/* Card: Feedback Answers */}
                  <div style={{
                    backgroundColor: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0',
                    padding: '14px 16px', boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                    display: 'flex', flexDirection: 'column', gap: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '2px' }}>
                      <span style={{ fontSize: '11px', fontWeight: '900', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Feedback Answers
                      </span>
                      <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: '600' }}>
                        Click highlighted rows to view remark
                      </span>
                    </div>

                    {feedbackQList.map((q, idx) => {
                      const qk = q.question_key;
                      const ansVal = ca[qk] ?? selectedRow[qk];
                      const low = isLowRating(ansVal);
                      const issueText = qk === 'q_on_time' ? otIssue : (qk === 'q_safe_driving' ? sdIssue : '');
                      const remarkText = qk === 'q_on_time'
                        ? otRemark
                        : qk === 'q_safe_driving'
                          ? sdRemark
                          : qk === 'q_sufficient_seats'
                            ? (ca.seats_remark || '')
                            : qk === 'q_changes_communicated'
                              ? (ca.changes_remark || '')
                              : '';
                      const hasRemarkPanel = Boolean(low || issueText || remarkText);
                      const isExpanded = Boolean(expandedQs[qk]);
                      const isSafetyTone = qk === 'q_safe_driving';
                      const isChangesTone = qk === 'q_changes_communicated' && !low;
                      const tone = isSafetyTone
                        ? { bg: '#FEF2F2', border: '#FCA5A5', accent: '#DC2626', text: '#991B1B' }
                        : isChangesTone
                          ? { bg: '#EEF2FF', border: '#A5B4FC', accent: '#4F46E5', text: '#3730A3' }
                          : { bg: '#FFFBEB', border: '#FCD34D', accent: '#D97706', text: '#92400E' };

                      return (
                        <div
                          key={qk}
                          style={{
                            borderRadius: '11px',
                            border: hasRemarkPanel ? `1.5px solid ${tone.border}` : '1px solid #E2E8F0',
                            backgroundColor: hasRemarkPanel ? tone.bg : '#F8FAFC',
                            overflow: 'hidden',
                            boxShadow: isExpanded && hasRemarkPanel ? `0 4px 12px ${isSafetyTone ? 'rgba(220,38,38,0.09)' : 'rgba(217,119,6,0.11)'}` : 'none'
                          }}
                        >
                          <div
                            role={hasRemarkPanel ? 'button' : undefined}
                            tabIndex={hasRemarkPanel ? 0 : undefined}
                            aria-expanded={hasRemarkPanel ? isExpanded : undefined}
                            onClick={hasRemarkPanel ? () => setExpandedQs((prev) => ({ ...prev, [qk]: !prev[qk] })) : undefined}
                            onKeyDown={hasRemarkPanel ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setExpandedQs((prev) => ({ ...prev, [qk]: !prev[qk] }));
                              }
                            } : undefined}
                            style={{
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              gap: '10px', padding: '9px 11px',
                              cursor: hasRemarkPanel ? 'pointer' : 'default', flexWrap: 'wrap'
                            }}
                          >
                            <span style={{ fontWeight: hasRemarkPanel ? '700' : '600', color: '#1E293B', lineHeight: 1.35, flex: '1 1 200px', fontSize: '12.5px' }}>
                              {idx + 1}. {q.question_text}
                            </span>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', flexShrink: 0, flexWrap: 'wrap' }}>
                              {q.question_type === 'star_rating' ? (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: '800', color: low ? tone.text : '#B45309', whiteSpace: 'nowrap', fontSize: '12px' }}>
                                  {ansVal ? <><StarDots value={ansVal} size={11} /> {ansVal}/5</> : '—'}
                                </span>
                              ) : Array.isArray(ansVal) ? (
                                <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#14245C' }}>{ansVal.join(', ') || '—'}</span>
                              ) : q.question_type === 'short_answer' || q.question_type === 'paragraph' || q.question_type === 'email' || q.question_type === 'date' ? (
                                <span style={{ fontSize: '12px', fontWeight: '600', color: '#0F172A', maxWidth: '200px', textAlign: 'right' }}>{ansVal || '—'}</span>
                              ) : (
                                <AnswerPill val={ansVal} />
                              )}

                              {hasRemarkPanel && (
                                <span style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '3px',
                                  padding: '2px 8px', borderRadius: '9999px',
                                  backgroundColor: '#FFFFFF', border: `1px solid ${tone.border}`,
                                  color: tone.text, fontSize: '10.5px', fontWeight: '800', whiteSpace: 'nowrap'
                                }}>
                                  {issueText || 'View Remark'}
                                  {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                </span>
                              )}
                            </div>
                          </div>

                          {hasRemarkPanel && isExpanded && (
                            <div style={{
                              padding: '9px 12px', backgroundColor: '#FFFFFF',
                              borderTop: `1px solid ${tone.border}`, borderLeft: `4px solid ${tone.accent}`,
                              display: 'flex', flexDirection: 'column', gap: '3px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                <AlertTriangle size={12} color={tone.accent} />
                                <span style={{ fontSize: '10.5px', fontWeight: '900', color: tone.text, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                  {issueText
                                    ? `${isSafetyTone ? 'Safety / Driving Issue' : 'Delay / Punctuality Issue'}: ${issueText}`
                                    : qk === 'q_sufficient_seats'
                                      ? 'Seating Space Reason'
                                      : qk === 'q_changes_communicated'
                                        ? 'Route / Schedule Change Reason'
                                        : 'Low Rating Remark'}
                                </span>
                              </div>
                              <div style={{
                                fontSize: '12.5px', color: remarkText ? '#0F172A' : '#64748B',
                                fontStyle: remarkText ? 'normal' : 'italic', whiteSpace: 'pre-wrap', lineHeight: 1.45
                              }}>
                                {remarkText || (issueText ? 'No additional remark typed.' : 'No issue or remark was recorded for this response.')}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {!renderedKeys.has('q_on_time') && (otIssue || otRemark) && (
                      <div style={{ padding: '10px 12px', borderRadius: '11px', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D', borderLeft: '4px solid #D97706' }}>
                        <div style={{ fontSize: '11px', fontWeight: '900', color: '#92400E', marginBottom: '2px' }}>Punctuality / Delay Issue: {otIssue}</div>
                        <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap' }}>{otRemark || 'No additional remark provided.'}</div>
                      </div>
                    )}

                    {!renderedKeys.has('q_safe_driving') && (sdIssue || sdRemark) && (
                      <div style={{ padding: '10px 12px', borderRadius: '11px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderLeft: '4px solid #DC2626' }}>
                        <div style={{ fontSize: '11px', fontWeight: '900', color: '#991B1B', marginBottom: '2px' }}>Safety / Driving Issue: {sdIssue}</div>
                        <div style={{ fontSize: '12.5px', color: '#0F172A', whiteSpace: 'pre-wrap' }}>{sdRemark || 'No additional remark provided.'}</div>
                      </div>
                    )}
                  </div>

                  {/* Card: Admin Action */}
                  {(() => {
                    const isClosingSel = editStatus === 'Completed' || editStatus === 'Resolved';
                    const wasClosedSel = selectedRow.status === 'Completed' || selectedRow.status === 'Resolved';
                    const isLockedForUser = wasClosedSel && !isAdmin;
                    return (
                      <div style={{
                        backgroundColor: isLockedForUser ? '#F8FAFC' : (isClosingSel ? '#F0FDF4' : '#FFFFFF'),
                        borderRadius: '14px',
                        border: isLockedForUser ? '1.5px solid #CBD5E1' : (isClosingSel ? '1.5px solid #86EFAC' : '1px solid #E2E8F0'),
                        padding: '14px 16px',
                        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)',
                        display: 'flex', flexDirection: 'column', gap: '10px'
                      }}>
                        <div style={{ fontSize: '11px', fontWeight: '900', color: isLockedForUser ? '#475569' : (isClosingSel ? '#0F6B3A' : '#14245C'), textTransform: 'uppercase', letterSpacing: '0.06em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {isLockedForUser ? <Lock size={13} color="#475569" /> : (isClosingSel ? <CheckCircle2 size={14} color="#0F6B3A" /> : null)}
                          <span>{isLockedForUser ? 'Completed & Locked (Admin Only)' : 'Admin Review & Closure Action'}</span>
                        </div>

                        {isLockedForUser && (
                          <div style={{
                            display: 'flex', alignItems: 'flex-start', gap: '8px',
                            padding: '9px 11px', borderRadius: '10px',
                            backgroundColor: '#FEF3C7', border: '1px solid #FCD34D',
                            color: '#92400E', fontSize: '11.5px', fontWeight: '600', lineHeight: 1.4
                          }}>
                            <Lock size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>
                              This feedback is already marked as <strong>{selectedRow.status}</strong>. Only an <strong>Admin</strong> can edit or reopen it.
                            </span>
                          </div>
                        )}

                        {wasClosedSel && (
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
                                style={{
                                  padding: '4px 10px', borderRadius: '7px', border: 'none',
                                  backgroundColor: '#991B1B', color: '#FFFFFF',
                                  fontSize: '11px', fontWeight: '800', cursor: 'pointer'
                                }}
                              >
                                {savingId === selectedRow.id ? 'Sending...' : 'Resend Mail'}
                              </button>
                            )}
                          </div>
                        )}

                        {wasClosedSel && isAdmin && (
                          <div style={{
                            display: 'flex', alignItems: 'center', gap: '6px',
                            padding: '6px 10px', borderRadius: '8px',
                            backgroundColor: '#EAF0FF', border: '1px solid #BFDBFE',
                            color: '#1E3A8A', fontSize: '11px', fontWeight: '700'
                          }}>
                            <Lock size={12} />
                            <span>Completed feedback · Admin access enabled to edit or reopen.</span>
                          </div>
                        )}

                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#475569', marginBottom: '4px' }}>Review Status</label>
                          <select
                            value={editStatus}
                            disabled={isLockedForUser}
                            onChange={(e) => {
                              setEditStatus(e.target.value);
                              setCloseNoteError('');
                            }}
                            style={{
                              width: '100%', minHeight: '38px', padding: '7px 11px', borderRadius: '9px',
                              border: isLockedForUser ? '1.5px solid #CBD5E1' : (isClosingSel ? '1.5px solid #16A34A' : '1.5px solid #CBD5E1'),
                              fontSize: '13px', fontWeight: '700',
                              color: isLockedForUser ? '#64748B' : (isClosingSel ? '#0F6B3A' : '#14245C'),
                              backgroundColor: isLockedForUser ? '#F1F5F9' : '#FFFFFF',
                              cursor: isLockedForUser ? 'not-allowed' : 'pointer'
                            }}
                          >
                            <option value="New">New</option>
                            <option value="Reviewed">Reviewed</option>
                            <option value="Completed">Completed (Close &amp; Email Student)</option>
                            {selectedRow.status === 'Resolved' && (
                              <option value="Resolved">Resolved (Closed &amp; Email Student)</option>
                            )}
                          </select>
                        </div>

                        {isClosingSel && !isLockedForUser && (
                          <div style={{
                            display: 'flex', alignItems: 'flex-start', gap: '8px',
                            padding: '9px 11px', borderRadius: '10px',
                            backgroundColor: '#DCFCE7', border: '1px solid #86EFAC',
                            color: '#166534', fontSize: '11.5px', fontWeight: '600', lineHeight: 1.4
                          }}>
                            <Mail size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>
                              {selectedRow.email
                                ? <>Closing this feedback requires a remark and automatically sends a completion email with your remark to <strong>{selectedRow.email}</strong>.</>
                                : 'No student email is recorded on this submission. Your closing remark will still be saved.'}
                            </span>
                          </div>
                        )}

                        <div>
                          <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: isLockedForUser ? '#475569' : (isClosingSel ? '#0F6B3A' : '#475569'), marginBottom: '4px' }}>
                            {isClosingSel ? (isLockedForUser ? 'Resolution / Closing Remark' : 'Resolution / Closing Remark (sent to student email) *') : 'Action Taken / Internal Note'}
                          </label>
                          <textarea
                            rows={isClosingSel ? 3 : 2}
                            value={editNote}
                            disabled={isLockedForUser}
                            readOnly={isLockedForUser}
                            onChange={(e) => {
                              setEditNote(e.target.value);
                              if (closeNoteError && e.target.value.trim()) setCloseNoteError('');
                            }}
                            placeholder={isClosingSel ? 'Describe the action taken to resolve this feedback (required)...' : 'Add action taken or follow-up note...'}
                            style={{
                              width: '100%', padding: '8px 11px', borderRadius: '9px',
                              border: closeNoteError ? '1.5px solid #DC2626' : (isLockedForUser ? '1.5px solid #CBD5E1' : (isClosingSel ? '1.5px solid #16A34A' : '1.5px solid #CBD5E1')),
                              backgroundColor: isLockedForUser ? '#F1F5F9' : '#FFFFFF',
                              color: isLockedForUser ? '#475569' : '#0F172A',
                              cursor: isLockedForUser ? 'not-allowed' : 'text',
                              fontSize: '12.5px', boxSizing: 'border-box', resize: isLockedForUser ? 'none' : 'vertical'
                            }}
                          />
                          {closeNoteError && (
                            <div style={{ fontSize: '11.5px', fontWeight: '700', color: '#DC2626', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <AlertTriangle size={12} /> <span>{closeNoteError}</span>
                            </div>
                          )}
                          {selectedRow.reviewed_by && (
                            <div style={{ fontSize: '11px', color: '#64748B', marginTop: '4px' }}>
                              Last updated by {selectedRow.reviewed_by}
                              {selectedRow.resolved_at ? ` · Closed ${fmtDate(selectedRow.resolved_at)}` : ''}
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', paddingTop: '2px' }}>
                          <button type="button" onClick={() => setSelectedRow(null)} style={{ minHeight: '38px', padding: '7px 16px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#334155', fontWeight: '700', cursor: 'pointer' }}>
                            Close
                          </button>
                          {!isLockedForUser && (
                            <button
                              type="button"
                              disabled={savingId === selectedRow.id}
                              onClick={() => handleSaveReview(selectedRow.id, editStatus, editNote, selectedRow.email)}
                              style={{
                                minHeight: '38px', padding: '7px 18px', borderRadius: '9px',
                                backgroundColor: isClosingSel ? '#0F6B3A' : '#14245C',
                                color: isClosingSel ? '#FFFFFF' : '#F5A524',
                                border: 'none',
                                fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer'
                              }}
                            >
                              {isClosingSel ? <Mail size={14} /> : <Save size={14} />}
                              <span>
                                {savingId === selectedRow.id
                                  ? 'Saving...'
                                  : isClosingSel
                                    ? (wasClosedSel ? 'Update Closing Remark & Mail' : 'Mark Completed & Send Mail')
                                    : 'Save Update'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <TransportFeedbackQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        initialMode="universal"
      />
    </div>
  );
}
