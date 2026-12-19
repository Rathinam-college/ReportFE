import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Mail, Plus, Trash2, Save, RefreshCw, Search, CheckCircle2,
  AlertCircle, Filter, X, ArrowUpRight, Calendar, Building2
} from 'lucide-react';

const ISSUE_CATEGORIES = [
  'Sticker Tearing',
  'Uninformed Movement',
  'Asset Transfer',
  'Service / Maintenance Transfer'
];

const STATUS_OPTIONS = ['Communicated', 'In Progress', 'Resolved', 'Closed'];

const CATEGORY_THEME = {
  'Sticker Tearing': { color: '#C2304F', bg: '#FDE8EC', border: '#F5BFC9' },
  'Uninformed Movement': { color: '#B45309', bg: '#FEF3C7', border: '#FCD34D' },
  'Asset Transfer': { color: '#2F4BB8', bg: '#EAF0FF', border: '#C7D7FE' },
  'Service / Maintenance Transfer': { color: '#0FA3A3', bg: '#E6F7F7', border: '#99E6E6' }
};

const STATUS_THEME = {
  Communicated: { color: '#1E3A8A', bg: '#EAF0FF', border: '#C7D7FE' },
  'In Progress': { color: '#92400E', bg: '#FEF3C7', border: '#FCD34D' },
  Resolved: { color: '#0F6B3A', bg: '#E4F6EC', border: '#A7F3D0' },
  Closed: { color: '#0F6B3A', bg: '#E4F6EC', border: '#A7F3D0' }
};

const toDateInputValue = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    const yyyy = m[3];
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return '';
};

const fromDateInputValue = (iso) => {
  const s = String(iso || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : s;
};

const getCatStyle = (cat) => CATEGORY_THEME[cat] || { color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' };
const getStStyle = (st) => STATUS_THEME[st] || { color: '#475569', bg: '#F1F5F9', border: '#CBD5E1' };

function CategoryDonut({ items = [], total = 0, activeCategory, onPick }) {
  const size = 166;
  const radius = 56;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Observation categories donut chart" style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EDF0F8" strokeWidth={strokeWidth} />
      {total > 0 && items.map((it) => {
        const val = Number(it.value || 0);
        if (val <= 0) return null;
        const dashLen = (val / total) * circumference;
        const dashOffset = -(cumulative / total) * circumference;
        cumulative += val;
        const col = getCatStyle(it.label).color;
        const isDimmed = activeCategory && activeCategory !== 'all' && activeCategory !== it.label;
        return (
          <circle
            key={it.label}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={col}
            strokeWidth={strokeWidth}
            strokeDasharray={`${dashLen} ${circumference}`}
            strokeDashoffset={dashOffset}
            opacity={isDimmed ? 0.35 : 1}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ cursor: 'pointer', transition: 'opacity 0.15s ease' }}
            onClick={() => onPick?.(it.label)}
          />
        );
      })}
      <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fill="#14245C" fontSize="22" fontWeight="900" fontFamily="'Plus Jakarta Sans', sans-serif">
        {total}
      </text>
      <text x={size / 2} y={size / 2 + 15} textAnchor="middle" fill="#64748b" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
        Observations
      </text>
    </svg>
  );
}

const inputStyle = {
  width: '100%',
  padding: '6px 9px',
  borderRadius: '7px',
  border: '1px solid #CBD5E1',
  fontSize: '12px',
  fontFamily: "'Plus Jakarta Sans', sans-serif",
  color: '#0F172A',
  backgroundColor: '#ffffff',
  boxSizing: 'border-box'
};

export default function AssetAuditObservationPanel({
  mode = 'dashboard', // 'dashboard' | 'entry'
  currentUser = null,
  onOpenEntry = null,
  onSaved = null
}) {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    institutions_count: 0,
    months_count: 0,
    latest_mail_date: '',
    by_category: [],
    by_institution: [],
    by_month: [],
    by_status: []
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [instFilter, setInstFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadObservations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/asset-audit/observations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to load observation tracker');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      if (data.summary) setSummary(data.summary);
      setIsDirty(false);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load observation tracker.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadObservations();
  }, [loadObservations]);

  const handleFieldChange = (origIdx, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === origIdx ? { ...r, [field]: value } : r)));
    setIsDirty(true);
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: null,
        s_no: prev.length + 1,
        institution: '',
        floor_room: '',
        issue_type: '',
        issue_category: 'Asset Transfer',
        mail_date: fromDateInputValue(new Date().toISOString().slice(0, 10)),
        mail_date_iso: new Date().toISOString().slice(0, 10),
        actions_taken: '',
        status: 'Communicated'
      }
    ]);
    setIsDirty(true);
  };

  const handleDeleteRow = (origIdx) => {
    setRows((prev) =>
      prev
        .filter((_, i) => i !== origIdx)
        .map((r, idx) => ({ ...r, s_no: idx + 1 }))
    );
    setIsDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/asset-audit/observations/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updated_by: currentUser?.full_name || currentUser?.username || 'User',
          rows: rows.map((r, idx) => ({
            s_no: Number(r.s_no || idx + 1),
            institution: String(r.institution || '').trim(),
            floor_room: String(r.floor_room || '').trim(),
            issue_type: String(r.issue_type || '').trim(),
            issue_category: String(r.issue_category || '').trim(),
            mail_date: String(r.mail_date || '').trim(),
            actions_taken: String(r.actions_taken || '').trim(),
            status: String(r.status || 'Communicated').trim()
          }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Save failed');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      if (data.summary) setSummary(data.summary);
      setIsDirty(false);
      setStatusMsg({ type: 'success', text: data.message || 'Observation tracker saved to database.' });
      onSaved?.();
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save observation tracker.' });
    } finally {
      setSaving(false);
    }
  };

  const filterActive =
    Boolean(searchTerm.trim()) ||
    monthFilter !== 'all' ||
    instFilter !== 'all' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearchTerm('');
    setMonthFilter('all');
    setInstFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const filteredWithIdx = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows
      .map((row, origIdx) => ({ row, origIdx }))
      .filter(({ row }) => {
        if (monthFilter !== 'all') {
          const iso = toDateInputValue(row.mail_date) || row.mail_date_iso || '';
          if (!iso.startsWith(monthFilter)) return false;
        }
        if (instFilter !== 'all' && (row.institution || '').trim() !== instFilter) return false;
        if (categoryFilter !== 'all' && (row.issue_category || '') !== categoryFilter) return false;
        if (statusFilter !== 'all' && (row.status || 'Communicated') !== statusFilter) return false;
        if (q) {
          const hay = `${row.institution} ${row.floor_room} ${row.issue_type} ${row.issue_category} ${row.mail_date} ${row.actions_taken} ${row.status}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [rows, searchTerm, monthFilter, instFilter, categoryFilter, statusFilter]);

  const monthMax = Math.max(...(summary.by_month || []).map((m) => Number(m.count || 0)), 1);
  const instMax = Math.max(...(summary.by_institution || []).slice(0, 8).map((x) => Number(x.value || 0)), 1);

  const catCount = (lbl) => (summary.by_category || []).find((c) => c.label === lbl)?.value || 0;

  // ===========================================================================
  // ENTRY MODE (Editable Spreadsheet with Calendar Date Picker)
  // ===========================================================================
  if (mode === 'entry') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        {/* Header Bar */}
        <div style={{
          backgroundColor: '#14245C',
          color: '#ffffff',
          borderRadius: '16px',
          padding: '16px 20px',
          borderBottom: '3px solid #F5A524',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: '#F5A524', color: '#14245C', display: 'grid', placeItems: 'center' }}>
              <Mail size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800' }}>
                Asset Audit Observation Tracker — Mail Communication Log
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#cbd5e1' }}>
                {rows.length} observation record{rows.length === 1 ? '' : 's'} · Asset Transfer / Sticker Tearing issues
                {isDirty ? ' · Unsaved changes*' : ''}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={loadObservations}
              disabled={loading}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 13px',
                borderRadius: '9px', border: '1px solid rgba(255,255,255,0.28)',
                backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
              }}
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleAddRow}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 14px',
                borderRadius: '9px', border: '1px solid rgba(255,255,255,0.3)',
                backgroundColor: '#1E3A8A', color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
              }}
            >
              <Plus size={14} />
              <span>Add Row</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 18px',
                borderRadius: '9px', border: 'none', backgroundColor: '#F5A524', color: '#14245C',
                fontSize: '12.5px', fontWeight: '800', cursor: saving ? 'wait' : 'pointer',
                boxShadow: '0 2px 8px rgba(245, 165, 36, 0.3)'
              }}
            >
              <Save size={14} />
              <span>{saving ? 'Saving...' : (isDirty ? 'Save to DB*' : 'Save to DB')}</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div style={{
            padding: '11px 16px',
            borderRadius: '11px',
            fontSize: '12.5px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: statusMsg.type === 'success' ? '#E4F6EC' : '#FEF2F2',
            color: statusMsg.type === 'success' ? '#0F6B3A' : '#991B1B',
            border: `1px solid ${statusMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`
          }}>
            {statusMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Search & Quick Filter Bar */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px',
          backgroundColor: '#ffffff', padding: '12px 16px', borderRadius: '12px', border: '1px solid #E1E6F2'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '220px', maxWidth: '380px', padding: '6px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC' }}>
            <Search size={14} color="#64748b" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search institution, floor, issue, action..."
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12.5px', width: '100%' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '175px', fontWeight: '700' }}>
              <option value="all">All Categories</option>
              {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {filterActive && (
              <button
                type="button"
                onClick={clearFilters}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#475569', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Editable Spreadsheet Table */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #CBD5E1', overflow: 'hidden', boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1240px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                  <th style={{ padding: '10px 6px', width: '56px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.14)' }}>SI.no</th>
                  <th style={{ padding: '10px 10px', minWidth: '165px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Institution / School</th>
                  <th style={{ padding: '10px 10px', minWidth: '155px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Floor / Room</th>
                  <th style={{ padding: '10px 8px', width: '165px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Category</th>
                  <th style={{ padding: '10px 10px', minWidth: '250px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Type of Issue</th>
                  <th style={{ padding: '10px 8px', width: '146px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Date of Mail</th>
                  <th style={{ padding: '10px 10px', minWidth: '250px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Actions Taken</th>
                  <th style={{ padding: '10px 8px', width: '132px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.14)' }}>Status</th>
                  <th style={{ padding: '10px 6px', width: '48px', textAlign: 'center' }}>Del</th>
                </tr>
              </thead>
              <tbody>
                {loading && rows.length === 0 ? (
                  <tr><td colSpan={9} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>Loading observation tracker...</td></tr>
                ) : filteredWithIdx.length === 0 ? (
                  <tr><td colSpan={9} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No records match. Click &quot;+ Add Row&quot; to add an observation.</td></tr>
                ) : filteredWithIdx.map(({ row, origIdx }, dispIdx) => {
                  const stStyle = getStStyle(row.status || 'Communicated');
                  return (
                    <tr key={row.id || `new-${origIdx}`} style={{ borderBottom: '1px solid #CBD5E1', backgroundColor: dispIdx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                      <td style={{ padding: '6px', textAlign: 'center', borderRight: '1px solid #E2E8F0', fontWeight: '800', color: '#14245C' }}>
                        <input
                          type="number"
                          min="1"
                          value={row.s_no ?? origIdx + 1}
                          onChange={(e) => handleFieldChange(origIdx, 's_no', e.target.value)}
                          style={{ ...inputStyle, width: '46px', textAlign: 'center', fontWeight: '800', color: '#14245C', padding: '5px 4px' }}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={row.institution || ''}
                          placeholder="e.g. KPM School"
                          onChange={(e) => handleFieldChange(origIdx, 'institution', e.target.value)}
                          style={{ ...inputStyle, fontWeight: '700' }}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={row.floor_room || ''}
                          placeholder="e.g. First Floor"
                          onChange={(e) => handleFieldChange(origIdx, 'floor_room', e.target.value)}
                          style={inputStyle}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <select
                          value={row.issue_category || 'Asset Transfer'}
                          onChange={(e) => handleFieldChange(origIdx, 'issue_category', e.target.value)}
                          style={{ ...inputStyle, fontWeight: '700' }}
                        >
                          {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <textarea
                          rows={2}
                          value={row.issue_type || ''}
                          placeholder="Describe observation / issue..."
                          onChange={(e) => handleFieldChange(origIdx, 'issue_type', e.target.value)}
                          style={{ ...inputStyle, resize: 'vertical', minHeight: '48px', lineHeight: 1.35 }}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <input
                          type="date"
                          value={toDateInputValue(row.mail_date)}
                          onChange={(e) => handleFieldChange(origIdx, 'mail_date', fromDateInputValue(e.target.value))}
                          style={{ ...inputStyle, textAlign: 'center', minWidth: '132px' }}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <textarea
                          rows={2}
                          value={row.actions_taken || ''}
                          placeholder="Mail sent / action taken..."
                          onChange={(e) => handleFieldChange(origIdx, 'actions_taken', e.target.value)}
                          style={{ ...inputStyle, resize: 'vertical', minHeight: '48px', lineHeight: 1.35 }}
                        />
                      </td>
                      <td style={{ padding: '6px', borderRight: '1px solid #E2E8F0' }}>
                        <select
                          value={row.status || 'Communicated'}
                          onChange={(e) => handleFieldChange(origIdx, 'status', e.target.value)}
                          style={{ ...inputStyle, fontWeight: '700', backgroundColor: stStyle.bg, color: stStyle.color, borderColor: stStyle.border }}
                        >
                          {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(origIdx)}
                          title="Delete observation row"
                          style={{ padding: '5px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // DASHBOARD MODE (Analytics Charts + Filterable Observation Tracker Table)
  // ===========================================================================
  return (
    <section
      aria-label="Asset Audit Point Observation Tracker"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: '100%',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}
    >
      {/* Section Header Card */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '18px',
        padding: '18px 22px',
        borderBottom: '3px solid #F5A524',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '11px', backgroundColor: '#F5A524', color: '#14245C', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Mail size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
              Mail Communication · Asset Transfer &amp; Tearing Issues Tracker
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#CBD5E1', fontWeight: '600' }}>
              Asset audit point observation log · {summary.total} records across {summary.institutions_count} institutions/blocks
              {summary.latest_mail_date ? ` · Latest: ${summary.latest_mail_date}` : ''}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={loadObservations}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 13px',
              borderRadius: '9px', border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          {onOpenEntry && (
            <button
              type="button"
              onClick={onOpenEntry}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 14px',
                borderRadius: '9px', border: 'none', backgroundColor: '#F5A524', color: '#14245C',
                fontSize: '12px', fontWeight: '800', cursor: 'pointer'
              }}
            >
              <span>Edit Tracker</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
        {[
          { label: 'TOTAL OBSERVATIONS', value: summary.total, sub: `${summary.months_count} active months`, accent: '#14245C', bg: '#F8FAFC', border: '#CBD5E1' },
          { label: 'STICKER TEARING', value: catCount('Sticker Tearing'), sub: 'Tampered / torn labels', accent: '#C2304F', bg: '#FFF5F7', border: '#F5BFC9', filterCat: 'Sticker Tearing' },
          { label: 'UNINFORMED MOVEMENT', value: catCount('Uninformed Movement'), sub: 'No prior approval/info', accent: '#B45309', bg: '#FFFBEB', border: '#FCD34D', filterCat: 'Uninformed Movement' },
          { label: 'ASSET TRANSFER', value: catCount('Asset Transfer'), sub: 'Inter-room / block moves', accent: '#2F4BB8', bg: '#F4F7FF', border: '#C7D7FE', filterCat: 'Asset Transfer' },
          { label: 'INSTITUTIONS / BLOCKS', value: summary.institutions_count, sub: summary.latest_mail_date ? `Latest ${summary.latest_mail_date}` : 'Tracked locations', accent: '#0FA3A3', bg: '#F0FAFA', border: '#99E6E6' }
        ].map((k) => {
          const isActive = k.filterCat && categoryFilter === k.filterCat;
          return (
            <div
              key={k.label}
              onClick={() => k.filterCat && setCategoryFilter((prev) => (prev === k.filterCat ? 'all' : k.filterCat))}
              style={{
                backgroundColor: k.bg,
                border: `1px solid ${isActive ? k.accent : k.border}`,
                borderLeft: `4px solid ${k.accent}`,
                borderRadius: '13px',
                padding: '13px 15px',
                cursor: k.filterCat ? 'pointer' : 'default',
                boxShadow: isActive ? `0 0 0 2px ${k.border}` : 'none'
              }}
            >
              <div style={{ fontSize: '10px', fontWeight: '800', letterSpacing: '0.06em', color: '#475569' }}>{k.label}</div>
              <div style={{ fontSize: '24px', fontWeight: '900', color: k.accent, lineHeight: 1.2, marginTop: '3px' }}>{k.value}</div>
              <div style={{ fontSize: '11px', fontWeight: '600', color: '#64748b', marginTop: '2px' }}>{k.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Analytics Row: Monthly Trend | Category Donut | Top Institutions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
        {/* 1. Monthly Trend */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Calendar size={15} color="#14245C" />
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>Monthly Observations</h3>
            </div>
            {monthFilter !== 'all' && (
              <button type="button" onClick={() => setMonthFilter('all')} style={{ fontSize: '10.5px', fontWeight: '700', color: '#2F4BB8', background: 'none', border: 'none', cursor: 'pointer' }}>
                Reset
              </button>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '10px', height: '145px', borderBottom: '2px solid #E1E6F2', paddingTop: '14px' }}>
            {(summary.by_month || []).length === 0 ? (
              <div style={{ color: '#94a3b8', fontSize: '12px', alignSelf: 'center' }}>No dated mail records yet</div>
            ) : summary.by_month.map((m) => {
              const isSel = monthFilter === m.month_key;
              const h = Math.max(12, Math.round((m.count / monthMax) * 105));
              return (
                <button
                  key={m.month_key}
                  type="button"
                  onClick={() => setMonthFilter((prev) => (prev === m.month_key ? 'all' : m.month_key))}
                  style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  title={`Filter to ${m.month_label}: ${m.count} observations`}
                >
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#14245C' }}>{m.count}</span>
                  <div style={{
                    width: '100%', maxWidth: '38px', height: `${h}px`,
                    borderRadius: '7px 7px 0 0',
                    backgroundColor: isSel ? '#F5A524' : '#2F4BB8',
                    opacity: monthFilter !== 'all' && !isSel ? 0.35 : 1,
                    transition: 'all 0.15s ease'
                  }} />
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', gap: '10px', paddingTop: '6px' }}>
            {(summary.by_month || []).map((m) => (
              <span key={`lbl-${m.month_key}`} style={{ flex: 1, textAlign: 'center', fontSize: '10.5px', fontWeight: '700', color: monthFilter === m.month_key ? '#14245C' : '#64748b' }}>
                {m.month_label}
              </span>
            ))}
          </div>
        </div>

        {/* 2. Category Share Donut */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>Issue Category Share</h3>
            {categoryFilter !== 'all' && (
              <button type="button" onClick={() => setCategoryFilter('all')} style={{ fontSize: '10.5px', fontWeight: '700', color: '#2F4BB8', background: 'none', border: 'none', cursor: 'pointer' }}>
                Reset
              </button>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <CategoryDonut
              items={summary.by_category || []}
              total={summary.total}
              activeCategory={categoryFilter}
              onPick={(lbl) => setCategoryFilter((prev) => (prev === lbl ? 'all' : lbl))}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '140px' }}>
              {(summary.by_category || []).map((c) => {
                const col = getCatStyle(c.label).color;
                const pct = summary.total > 0 ? Math.round((c.value / summary.total) * 100) : 0;
                const isSel = categoryFilter === c.label;
                return (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setCategoryFilter((prev) => (prev === c.label ? 'all' : c.label))}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                      background: isSel ? '#F1F5F9' : 'none', border: 'none', borderRadius: '7px', padding: '4px 6px',
                      cursor: 'pointer', textAlign: 'left', opacity: categoryFilter !== 'all' && !isSel ? 0.45 : 1
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: '700', color: '#1E293B' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '9999px', backgroundColor: col, flexShrink: 0 }} />
                      <span>{c.label}</span>
                    </span>
                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>
                      {c.value} ({pct}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. Top Institutions / Blocks */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Building2 size={15} color="#14245C" />
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>Top Blocks / Institutions</h3>
            </div>
            {instFilter !== 'all' && (
              <button type="button" onClick={() => setInstFilter('all')} style={{ fontSize: '10.5px', fontWeight: '700', color: '#2F4BB8', background: 'none', border: 'none', cursor: 'pointer' }}>
                Reset
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(summary.by_institution || []).slice(0, 7).map((inst) => {
              const isSel = instFilter === inst.label;
              const pct = Math.max(6, Math.round((inst.value / instMax) * 100));
              return (
                <button
                  key={inst.label}
                  type="button"
                  onClick={() => setInstFilter((prev) => (prev === inst.label ? 'all' : inst.label))}
                  style={{ display: 'flex', flexDirection: 'column', gap: '3px', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', opacity: instFilter !== 'all' && !isSel ? 0.45 : 1 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', gap: '8px' }}>
                    <span style={{ fontWeight: '700', color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.label}</span>
                    <span style={{ fontWeight: '800', color: '#14245C' }}>{inst.value}</span>
                  </div>
                  <div style={{ height: '7px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', borderRadius: '9999px', backgroundColor: isSel ? '#F5A524' : '#0FA3A3' }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Bar + Observation Tracker Table */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2', overflow: 'hidden', boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)' }}>
        <div style={{ padding: '14px 18px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '210px', maxWidth: '340px', padding: '6px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff' }}>
            <Search size={14} color="#64748b" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search issues, rooms, actions..."
              style={{ border: 'none', outline: 'none', fontSize: '12px', width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Filter size={13} color="#64748b" />
            <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '120px', fontWeight: '700' }}>
              <option value="all">All Months</option>
              {(summary.by_month || []).map((m) => <option key={m.month_key} value={m.month_key}>{m.month_label} ({m.count})</option>)}
            </select>
            <select value={instFilter} onChange={(e) => setInstFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '150px', fontWeight: '700' }}>
              <option value="all">All Institutions</option>
              {(summary.by_institution || []).map((i) => <option key={i.label} value={i.label}>{i.label} ({i.value})</option>)}
            </select>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '165px', fontWeight: '700' }}>
              <option value="all">All Categories</option>
              {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '130px', fontWeight: '700' }}>
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {filterActive && (
              <button
                type="button"
                onClick={clearFilters}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#475569', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer' }}
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '1060px' }}>
            <thead>
              <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                <th style={{ padding: '11px 10px', width: '58px', textAlign: 'center' }}>SI.no</th>
                <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '155px' }}>Institution / School</th>
                <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '145px' }}>Floor / Room</th>
                <th style={{ padding: '11px 10px', textAlign: 'center', width: '150px' }}>Category</th>
                <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '250px' }}>Type of Issue</th>
                <th style={{ padding: '11px 10px', textAlign: 'center', width: '108px' }}>Date of Mail</th>
                <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '240px' }}>Actions Taken</th>
                <th style={{ padding: '11px 10px', textAlign: 'center', width: '120px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredWithIdx.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                    {loading ? 'Loading observation records...' : 'No observation records found matching these filters.'}
                  </td>
                </tr>
              ) : filteredWithIdx.map(({ row }, i) => {
                const cStyle = getCatStyle(row.issue_category);
                const sStyle = getStStyle(row.status || 'Communicated');
                return (
                  <tr key={row.id || i} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: i % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                    <td style={{ padding: '10px', textAlign: 'center', fontWeight: '800', color: '#14245C' }}>{row.s_no || i + 1}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '800', color: '#0F172A' }}>{row.institution || '—'}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '600', color: '#475569' }}>{row.floor_room || '—'}</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block', padding: '3px 9px', borderRadius: '9999px',
                        fontSize: '10.5px', fontWeight: '800', backgroundColor: cStyle.bg,
                        color: cStyle.color, border: `1px solid ${cStyle.border}`, whiteSpace: 'nowrap'
                      }}>
                        {row.issue_category || 'Asset Transfer'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', color: '#334155', lineHeight: 1.4 }}>{row.issue_type || '—'}</td>
                    <td style={{ padding: '10px', textAlign: 'center', fontWeight: '700', color: '#14245C', whiteSpace: 'nowrap' }}>{row.mail_date || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#334155', lineHeight: 1.4 }}>{row.actions_taken || '—'}</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block', padding: '3px 10px', borderRadius: '9999px',
                        fontSize: '11px', fontWeight: '800', backgroundColor: sStyle.bg,
                        color: sStyle.color, border: `1px solid ${sStyle.border}`, whiteSpace: 'nowrap'
                      }}>
                        {row.status || 'Communicated'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '10px 18px', backgroundColor: '#F8FAFC', borderTop: '1px solid #E1E6F2', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
          Showing {filteredWithIdx.length} of {rows.length} observation record{rows.length === 1 ? '' : 's'}
        </div>
      </div>
    </section>
  );
}
