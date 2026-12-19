import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck, Plus, Trash2, Save, Lock, CheckCircle2, AlertCircle, RefreshCw
} from 'lucide-react';
import MonthlyAttachmentsDashboardSection from '../../components/attachments/MonthlyAttachmentsDashboardSection';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import { getNcDeptRank } from '../../utils/auditDeptOrder';

const SCORE_FIELDS = [
  { key: 'admin_score', label: 'ADMIN' },
  { key: 'maintenance_support', label: 'Maintenance support' },
  { key: 'equipment_maintenance', label: 'EQUIPMENT MAINTENANCE' },
  { key: 'cafeteria', label: 'Cafeteria' },
  { key: 'site_infra', label: 'Site Infra' },
  { key: 'transport', label: 'Transport' },
  { key: 'security', label: 'Security' },
  { key: 'restroom', label: 'Restroom' },
  { key: 'sick_bay', label: 'Sick Bay' },
  { key: 'library', label: 'Library' }
];

const computeReportTotals = (row) => {
  let sum = 0;
  let count = 0;
  SCORE_FIELDS.forEach((f) => {
    const raw = String(row[f.key] ?? '').trim();
    if (raw && raw.toUpperCase() !== 'N/A') {
      const n = parseFloat(raw);
      if (!Number.isNaN(n)) {
        sum += n;
        count += 1;
      }
    }
  });
  const maxVal = parseFloat(row.max_score);
  const denom = !Number.isNaN(maxVal) && maxVal > 0 ? maxVal : (count * 100);
  const pct = denom > 0 && sum > 0 ? Math.round((sum / denom) * 100) : 0;
  return { total_score: sum, score_pct: pct };
};

const getDepartmentMaxScore = (dept) => {
  const d = String(dept || '').trim().toLowerCase();
  if (!d) return null;
  if (d.includes('kpm')) return 800;
  if (d.includes('rps')) return 1000;
  if (d.includes('rgu') || d.includes('rcas')) return 900;
  if (d.includes('rtc')) return 900;
  if (d.includes('pharmacy')) return 800;
  if (d.includes('physio')) return 800;
  if (d.includes('tips')) return 100;
  if (d.includes('zia')) return 800;
  if (d === 'hr' || d.startsWith('hr ')) return 100;
  if (d.includes('store') || d.includes('sotre')) return 100;
  if (d.includes('it') && d.includes('cctv')) return 100;
  return null;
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

export default function AuditSpreadsheetEntry({
  activePeriodObj,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  fetchData
}) {
  const periods = computedMatrix?.periods || [];
  const isClosed = !!activePeriodObj?.is_closed;

  const [activeTopic, setActiveTopic] = useState('non_academic_report');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  // 4 Topic States
  const [naReportRows, setNaReportRows] = useState([]);
  const [naScheduleRows, setNaScheduleRows] = useState([]);
  const [ncTrackerRows, setNcTrackerRows] = useState([]);
  const [internalRows, setInternalRows] = useState([]);
  const [internalCycleNo, setInternalCycleNo] = useState('12');
  const [internalCriteria, setInternalCriteria] = useState('QMS - 9001:2015');

  const mapMasterRowForTopic = (topic, m, idx) => {
    if (topic === 'non_academic_report') {
      return {
        s_no: m.s_no || idx + 1,
        department: m.department,
        auditees: m.default_auditees || '',
        admin_score: '',
        maintenance_support: '',
        equipment_maintenance: '',
        cafeteria: '',
        site_infra: '',
        transport: '',
        security: '',
        restroom: '',
        sick_bay: '',
        library: '',
        total_score: 0,
        max_score: getDepartmentMaxScore(m.department) ?? '',
        score_pct: 0,
        remarks: ''
      };
    }
    if (topic === 'non_academic_schedule') {
      return {
        s_no: m.s_no || idx + 1,
        department: m.department,
        auditees: m.default_auditees || '',
        planned_date: '',
        time_slot: '',
        auditors: '',
        status: '',
        remarks: ''
      };
    }
    if (topic === 'nc_tracker') {
      return {
        s_no: m.s_no || idx + 1,
        nc_no: `NC-${idx + 1}`,
        department: m.department,
        area: '',
        nc_description: '',
        severity: 'Low',
        root_cause: '',
        corrective_action: '',
        responsible_person: '',
        target_date: '',
        closed_date: '',
        status: '',
        remarks: ''
      };
    }
    return {
      s_no: m.s_no || idx + 1,
      department: m.department,
      status: '',
      total_scores: '',
      remarks: ''
    };
  };

  const fetchActiveMasters = async (topic) => {
    const mRes = await fetch(`/api/audit/master-departments?topic=${topic}`);
    const mData = await mRes.json();
    return (mData?.data || []).filter((m) => m.is_active !== false);
  };

  const handleSyncTopicFromMaster = async (topic) => {
    if (isClosed) return;
    try {
      const activeMasters = await fetchActiveMasters(topic);
      if (activeMasters.length === 0) return;
      const mergeRows = (prev) => {
        const existing = new Set(prev.map((r) => (r.department || '').trim().toLowerCase()));
        const additions = activeMasters
          .filter((m) => !existing.has((m.department || '').trim().toLowerCase()))
          .map((m, idx) => mapMasterRowForTopic(topic, m, prev.length + idx));
        return [...prev, ...additions];
      };
      if (topic === 'non_academic_report') setNaReportRows(mergeRows);
      else if (topic === 'non_academic_schedule') setNaScheduleRows(mergeRows);
      else if (topic === 'nc_tracker') setNcTrackerRows(mergeRows);
      else if (topic === 'internal_report') {
        setInternalCycleNo(activeMasters[0].default_cycle_no || '12');
        setInternalCriteria(activeMasters[0].default_criteria || 'QMS - 9001:2015');
        setInternalRows(mergeRows);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to sync from Audit Master Data' });
    }
  };

  const loadTopicData = async () => {
    if (!editingPeriodId) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/audit/summary?period_id=${editingPeriodId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || 'Failed to load Audit data');
      if (data?.status === 'success') {
        const repList = data.non_academic_report || [];
        const schList = data.non_academic_schedule || [];
        const ncList = data.nc_tracker || [];
        const intList = data.internal_report || [];

        setNaReportRows(repList);
        setNaScheduleRows(schList);
        setNcTrackerRows(ncList);
        setInternalRows(intList);
        if (intList.length > 0) {
          if (intList[0].cycle_no) setInternalCycleNo(intList[0].cycle_no);
          if (intList[0].criteria) setInternalCriteria(intList[0].criteria);
        }
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load Audit data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopicData();
  }, [editingPeriodId]);

  const getTopicState = (topic) => {
    if (topic === 'non_academic_report') return { rows: naReportRows, setRows: setNaReportRows };
    if (topic === 'non_academic_schedule') return { rows: naScheduleRows, setRows: setNaScheduleRows };
    if (topic === 'nc_tracker') return { rows: ncTrackerRows, setRows: setNcTrackerRows };
    return { rows: internalRows, setRows: setInternalRows };
  };

  const buildTopicSaveRequest = (topic, rowsToSave) => {
    const base = { period_id: Number(editingPeriodId) };
    if (topic === 'non_academic_report') {
      return {
        url: '/api/audit/non-academic-report',
        payload: {
          ...base,
          rows: rowsToSave.map((r) => ({
            ...r,
            max_score: r.max_score !== undefined && r.max_score !== null && String(r.max_score).trim() !== ''
              ? r.max_score
              : (getDepartmentMaxScore(r.department) ?? '')
          }))
        }
      };
    }
    if (topic === 'non_academic_schedule') {
      return { url: '/api/audit/non-academic-schedule', payload: { ...base, rows: rowsToSave } };
    }
    if (topic === 'nc_tracker') {
      return { url: '/api/audit/nc-tracker', payload: { ...base, rows: rowsToSave } };
    }
    return {
      url: '/api/audit/internal-report',
      payload: {
        ...base,
        cycle_no: internalCycleNo,
        criteria: internalCriteria,
        rows: rowsToSave.map((r) => ({
          ...r,
          cycle_no: internalCycleNo,
          criteria: internalCriteria
        }))
      }
    };
  };

  const refreshSingleTopic = async (topic) => {
    const res = await fetch(`/api/audit/summary?period_id=${editingPeriodId}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.status !== 'success') return;
    const freshRows = data[topic] || [];
    getTopicState(topic).setRows(freshRows);
    if (topic === 'internal_report' && freshRows.length > 0) {
      if (freshRows[0].cycle_no) setInternalCycleNo(freshRows[0].cycle_no);
      if (freshRows[0].criteria) setInternalCriteria(freshRows[0].criteria);
    }
  };

  const saveTopicRows = async (topic, rowsToSave, options = {}) => {
    if (!editingPeriodId || isClosed) return false;
    const blankDeptCount = rowsToSave.filter((r) => !String(r.department || '').trim()).length;
    setSaving(true);
    setStatusMsg(null);
    try {
      const { url, payload } = buildTopicSaveRequest(topic, rowsToSave);
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const resData = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(resData?.detail || 'Failed to save');

      if (options.applyRowsOnSuccess) {
        getTopicState(topic).setRows(rowsToSave);
      }
      if (options.reloadAfterSave !== false && blankDeptCount === 0) {
        await refreshSingleTopic(topic);
      }

      if (blankDeptCount > 0 && !options.ignoreBlankWarning) {
        setStatusMsg({
          type: 'warning',
          text: `${resData?.message || 'Saved valid rows'}. Warning: ${blankDeptCount} row(s) with blank Department / Function were skipped.`
        });
      } else {
        setStatusMsg({
          type: 'success',
          text: options.successText || resData?.message || 'Saved successfully'
        });
      }
      if (fetchData) fetchData('audit');
      setTimeout(() => setStatusMsg(null), 4000);
      return true;
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: options.errorPrefix ? `${options.errorPrefix}: ${err.message || 'Request failed'}` : (err.message || 'Save failed')
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveActiveTopic = async () => {
    const { rows } = getTopicState(activeTopic);
    await saveTopicRows(activeTopic, rows);
  };

  const handleDeleteRow = async (topic, targetIdx) => {
    if (isClosed || saving) return;
    const { rows, setRows } = getTopicState(topic);
    const removedRow = rows[targetIdx];
    if (!removedRow) return;
    const nextRows = rows.filter((_, i) => i !== targetIdx);
    const deptLabel = String(removedRow.department || '').trim();

    if (!removedRow.id && !deptLabel) {
      setRows(nextRows);
      setStatusMsg({ type: 'success', text: 'Unsaved blank row removed.' });
      setTimeout(() => setStatusMsg(null), 2500);
      return;
    }

    await saveTopicRows(topic, nextRows, {
      applyRowsOnSuccess: true,
      ignoreBlankWarning: true,
      successText: deptLabel
        ? `Deleted "${deptLabel}" and saved to database.`
        : 'Row deleted and saved to database.',
      errorPrefix: 'Delete failed (row kept)'
    });
  };

  const handleAddRow = () => {
    if (isClosed) return;
    if (activeTopic === 'non_academic_report') {
      setNaReportRows((prev) => [
        ...prev,
        {
          s_no: prev.length + 1,
          department: '',
          auditees: '',
          admin_score: '',
          maintenance_support: '',
          equipment_maintenance: '',
          cafeteria: '',
          site_infra: '',
          transport: '',
          security: '',
          restroom: '',
          sick_bay: '',
          library: '',
          total_score: 0,
          max_score: '',
          score_pct: 0
        }
      ]);
    } else if (activeTopic === 'non_academic_schedule') {
      setNaScheduleRows((prev) => [
        ...prev,
        {
          s_no: prev.length + 1,
          department: '',
          auditees: '',
          planned_date: '',
          time_slot: '10 am - 5pm',
          auditors: '',
          status: 'In-progress',
          remarks: ''
        }
      ]);
    } else if (activeTopic === 'nc_tracker') {
      setNcTrackerRows((prev) => [
        ...prev,
        {
          s_no: prev.length + 1,
          nc_no: `NC-${prev.length + 1}`,
          department: '',
          area: '',
          nc_description: '',
          severity: 'Low',
          root_cause: '',
          corrective_action: '',
          responsible_person: '',
          target_date: '',
          closed_date: '',
          status: 'Open',
          remarks: ''
        }
      ]);
    } else {
      setInternalRows((prev) => [
        ...prev,
        {
          s_no: prev.length + 1,
          department: '',
          status: 'Completed',
          total_scores: 0,
          remarks: ''
        }
      ]);
    }
  };

  const inputStyle = (extra = {}) => ({
    width: '100%',
    minHeight: '34px',
    padding: '5px 8px',
    borderRadius: '7px',
    border: isClosed ? '1px solid #E1E6F2' : '1px solid #D5DCEE',
    backgroundColor: isClosed ? '#F3F5FA' : '#ffffff',
    color: isClosed ? '#64748b' : '#14245C',
    cursor: isClosed ? 'not-allowed' : 'text',
    fontSize: '12px',
    fontWeight: '600',
    boxSizing: 'border-box',
    ...extra
  });

  const topics = [
    { id: 'non_academic_report', label: 'Non-Academic Audit Consolidated Report' },
    { id: 'non_academic_schedule', label: 'Non-Academic Audit Schedule' },
    { id: 'nc_tracker', label: 'NA - Non-Conformity Consolidated Tracker 2026' },
    { id: 'internal_report', label: 'Internal Audit Consolidated Report - Dept Wise' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header Bar */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '18px',
        padding: '18px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ClipboardCheck size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0 }}>
              Non-academic Audit Operations — 4-Topic Data Entry
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Active Period: <strong>{activePeriodObj?.period_label || 'Select Month'}</strong>
              {isClosed && ' • Month Locked'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={editingPeriodId}
            setActivePeriod={setEditingPeriodId}
            allowAll={false}
            valueAsNumber
            variant="dark"
            getPeriodBadge={(p) => (p.is_closed ? 'Locked' : '')}
          />

          <button
            type="button"
            disabled={isClosed}
            onClick={handleAddRow}
            style={{
              minHeight: '36px',
              padding: '7px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.3)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: isClosed ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isClosed ? 0.5 : 1
            }}
          >
            <Plus size={14} />
            <span>Add Row</span>
          </button>

          <button
            type="button"
            disabled={isClosed}
            onClick={() => handleSyncTopicFromMaster(activeTopic)}
            style={{
              minHeight: '36px',
              padding: '7px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.3)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: isClosed ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isClosed ? 0.5 : 1
            }}
          >
            <RefreshCw size={13} />
            <span>Sync Master Data</span>
          </button>

          <button
            type="button"
            disabled={saving || isClosed}
            onClick={handleSaveActiveTopic}
            style={{
              minHeight: '36px',
              padding: '7px 18px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: isClosed ? '#64748b' : '#F5A524',
              color: isClosed ? '#e2e8f0' : '#14245C',
              fontSize: '12.5px',
              fontWeight: '800',
              cursor: (saving || isClosed) ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {isClosed ? <Lock size={14} /> : <Save size={14} />}
            <span>{saving ? 'Saving...' : isClosed ? 'Month Locked' : 'Save to DB'}</span>
          </button>
        </div>
      </div>

      {/* 4-Topic Tab Switcher */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        flexWrap: 'wrap',
        backgroundColor: '#ffffff',
        padding: '8px 12px',
        borderRadius: '14px',
        border: '1px solid #E1E6F2'
      }}>
        {topics.map((t) => {
          const isSel = activeTopic === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTopic(t.id)}
              style={{
                minHeight: '36px',
                padding: '7px 14px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: isSel ? '#14245C' : '#F3F5FA',
                color: isSel ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: isSel ? '800' : '700',
                cursor: 'pointer'
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '10px',
          backgroundColor: statusMsg.type === 'success' ? '#E4F6EC' : statusMsg.type === 'warning' ? '#FFF7ED' : '#FBE3E3',
          border: `1px solid ${statusMsg.type === 'success' ? '#a7f3d0' : statusMsg.type === 'warning' ? '#fdba74' : '#fecaca'}`,
          color: statusMsg.type === 'success' ? '#0F6B3A' : statusMsg.type === 'warning' ? '#9A3412' : '#A32626',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Active Topic Table Card */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '18px',
        border: '1px solid #E1E6F2',
        boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
        overflow: 'hidden'
      }}>
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', fontSize: '13px', fontWeight: '600' }}>
            <RefreshCw size={18} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Loading Audit records...
          </div>
        ) : (
          <div style={{ overflowX: 'auto', padding: '16px' }}>
            {/* TOPIC 1: Non-Academic Audit Consolidated Report */}
            {activeTopic === 'non_academic_report' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1400px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{ padding: '10px 8px', width: '50px' }}>Sl.no</th>
                    <th style={{ padding: '10px 10px', minWidth: '180px', textAlign: 'left' }}>Department / Function</th>
                    <th style={{ padding: '10px 10px', minWidth: '180px', textAlign: 'left' }}>Auditee(s)</th>
                    {SCORE_FIELDS.map((f) => (
                      <th key={f.key} style={{ padding: '10px 8px', minWidth: '90px', textAlign: 'center' }}>{f.label}</th>
                    ))}
                    <th style={{ padding: '10px 8px', minWidth: '80px', textAlign: 'right', backgroundColor: '#FFF1DD', color: '#8A4A00' }}>Total</th>
                    <th style={{ padding: '10px 8px', minWidth: '95px', textAlign: 'center', backgroundColor: '#FFF1DD', color: '#8A4A00' }}>Out Of</th>
                    <th style={{ padding: '10px 8px', minWidth: '80px', textAlign: 'right', backgroundColor: '#FFF1DD', color: '#8A4A00' }}>Score %</th>
                    <th style={{ padding: '10px 10px', minWidth: '160px', textAlign: 'left' }}>Remarks (Optional)</th>
                    <th style={{ padding: '10px 8px', width: '50px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {naReportRows.length === 0 ? (
                    <tr><td colSpan={18} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No rows yet. Click &quot;+ Add Row&quot; or &quot;Sync Master Data&quot;.</td></tr>
                  ) : naReportRows.map((row, idx) => {
                    const effectiveMaxScore = row.max_score !== undefined && row.max_score !== null && String(row.max_score).trim() !== ''
                      ? row.max_score
                      : (getDepartmentMaxScore(row.department) ?? '');
                    const calc = computeReportTotals({ ...row, max_score: effectiveMaxScore });
                    return (
                      <tr key={idx} style={{ borderBottom: '1px solid #E1E6F2' }}>
                        <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                        <td style={{ padding: '6px 8px' }}>
                          <input disabled={isClosed} value={row.department || ''} onChange={(e) => setNaReportRows(p => p.map((r, i) => i === idx ? { ...r, department: e.target.value } : r))} placeholder="Department" style={inputStyle()} />
                        </td>
                        <td style={{ padding: '6px 8px' }}>
                          <input disabled={isClosed} value={row.auditees || ''} onChange={(e) => setNaReportRows(p => p.map((r, i) => i === idx ? { ...r, auditees: e.target.value } : r))} placeholder="Auditee(s)" style={inputStyle()} />
                        </td>
                        {SCORE_FIELDS.map((f) => (
                          <td key={f.key} style={{ padding: '6px 6px' }}>
                            <input
                              disabled={isClosed}
                              value={row[f.key] ?? ''}
                              onChange={(e) => setNaReportRows(p => p.map((r, i) => i === idx ? { ...r, [f.key]: e.target.value } : r))}
                              placeholder="N/A"
                              style={inputStyle({ textAlign: 'center' })}
                            />
                          </td>
                        ))}
                        <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: '800', color: calc.total_score > 0 ? '#14245C' : '#94a3b8', backgroundColor: '#FFFDF5', whiteSpace: 'nowrap' }}>
                          {calc.total_score > 0 ? calc.total_score : '—'}
                        </td>
                        <td style={{ padding: '6px 6px', backgroundColor: '#FFFDF5' }}>
                          <input
                            type="number"
                            disabled={isClosed}
                            value={effectiveMaxScore}
                            onChange={(e) => setNaReportRows((p) => p.map((r, i) => (i === idx ? { ...r, max_score: e.target.value } : r)))}
                            placeholder="Out of"
                            style={inputStyle({ textAlign: 'center', fontWeight: '700' })}
                          />
                        </td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: '800', color: calc.score_pct > 0 ? '#0F6B3A' : '#94a3b8', backgroundColor: '#FFFDF5' }}>
                          {calc.score_pct > 0 ? `${calc.score_pct}%` : '—'}
                        </td>
                        <td style={{ padding: '6px 6px' }}><input disabled={isClosed} value={row.remarks || ''} onChange={(e) => setNaReportRows(p => p.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))} placeholder="Optional remark..." style={inputStyle()} /></td>
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          {!isClosed && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleDeleteRow('non_academic_report', idx)}
                              style={{ color: '#A32626', background: 'none', border: 'none', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.5 : 1 }}
                              title="Delete row and save to database"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {/* TOPIC 2: Non-Academic Audit Schedule */}
            {activeTopic === 'non_academic_schedule' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1000px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{ padding: '10px 8px', width: '50px' }}>Sl.no</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '180px' }}>Department / Function</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '200px' }}>Auditee(s)</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '130px' }}>Planned Date</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '120px' }}>Time</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '150px' }}>Auditor(s)</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '160px' }}>Status as on date</th>
                    <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '160px' }}>Remarks</th>
                    <th style={{ padding: '10px 8px', width: '50px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {naScheduleRows.length === 0 ? (
                    <tr><td colSpan={9} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No schedule rows yet. Click &quot;+ Add Row&quot; or &quot;Sync Master Data&quot;.</td></tr>
                  ) : naScheduleRows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #E1E6F2' }}>
                      <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.department || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, department: e.target.value } : r))} style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.auditees || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, auditees: e.target.value } : r))} style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.planned_date || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, planned_date: e.target.value } : r))} placeholder="dd.mm.yyyy" style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.time_slot || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, time_slot: e.target.value } : r))} placeholder="10 am - 5pm" style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.auditors || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, auditors: e.target.value } : r))} style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.status || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, status: e.target.value } : r))} placeholder="dd.mm.yyyy / completed" style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px' }}><input disabled={isClosed} value={row.remarks || ''} onChange={(e) => setNaScheduleRows(p => p.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))} style={inputStyle()} /></td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        {!isClosed && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteRow('non_academic_schedule', idx)}
                            style={{ color: '#A32626', background: 'none', border: 'none', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.5 : 1 }}
                            title="Delete row and save to database"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* TOPIC 3: NA - Non-Conformity Consolidated Tracker 2026 */}
            {activeTopic === 'nc_tracker' && (() => {
              // Group rows by department while preserving original array indices for editing/deleting
              const deptGroups = [];
              const deptIndexMap = new Map();
              ncTrackerRows.forEach((row, origIdx) => {
                const key = String(row.department || `Row-${origIdx + 1}`).trim() || `Row-${origIdx + 1}`;
                if (!deptIndexMap.has(key)) {
                  const grp = { department: key, items: [] };
                  deptIndexMap.set(key, grp);
                  deptGroups.push(grp);
                }
                deptIndexMap.get(key).items.push({ row, origIdx });
              });
              deptGroups.sort((a, b) => getNcDeptRank(a.department) - getNcDeptRank(b.department));

              const updateDeptField = (deptKey, field, value) => {
                if (isClosed) return;
                setNcTrackerRows((prev) =>
                  prev.map((r) =>
                    (String(r.department || '').trim() === deptKey ? { ...r, [field]: value } : r)
                  )
                );
              };

              const addNcUnderDept = (grp) => {
                if (isClosed) return;
                const lastItem = grp.items[grp.items.length - 1];
                const template = lastItem?.row || {};
                const newRow = {
                  s_no: template.s_no || deptGroups.indexOf(grp) + 1,
                  nc_no: `NC-${ncTrackerRows.length + 1}`,
                  department: grp.department,
                  area: template.area || '',
                  nc_description: '',
                  severity: 'Low',
                  root_cause: '',
                  corrective_action: '',
                  responsible_person: '',
                  target_date: '',
                  closed_date: '',
                  status: 'In Progress',
                  remarks: ''
                };
                const insertAt = (lastItem?.origIdx ?? ncTrackerRows.length - 1) + 1;
                setNcTrackerRows((prev) => [
                  ...prev.slice(0, insertAt),
                  newRow,
                  ...prev.slice(insertAt)
                ]);
              };

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{
                    backgroundColor: '#CFE2F3',
                    border: '1px solid #94A3B8',
                    borderRadius: '10px',
                    padding: '10px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px'
                  }}>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#0F172A' }}>
                      NA - Non-Conformity consolidated Tracker 2026
                    </div>
                    <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#14245C', backgroundColor: '#FCE7F3', padding: '4px 12px', borderRadius: '6px', border: '1px solid #FBCFE8' }}>
                      Month: {activePeriodObj?.period_label || 'Select Month'}
                    </div>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1320px', border: '1px solid #CBD5E1' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '10px 6px', width: '50px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Sl.no</th>
                        <th style={{ padding: '10px 10px', minWidth: '145px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Department / Function</th>
                        <th style={{ padding: '10px 8px', width: '115px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>NC date</th>
                        <th style={{ padding: '10px 8px', width: '90px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>No of NC / Observation</th>
                        <th style={{ padding: '10px 8px', width: '44px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>#</th>
                        <th style={{ padding: '10px 10px', minWidth: '280px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>NC Details</th>
                        <th style={{ padding: '10px 8px', width: '110px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Severity</th>
                        <th style={{ padding: '10px 8px', minWidth: '130px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Responsibility</th>
                        <th style={{ padding: '10px 10px', minWidth: '240px', textAlign: 'left', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Action Taken</th>
                        <th style={{ padding: '10px 8px', width: '140px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Target date</th>
                        <th style={{ padding: '10px 8px', width: '115px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>Status</th>
                        <th style={{ padding: '10px 8px', width: '145px', textAlign: 'center', borderRight: '1px solid rgba(255,255,255,0.15)' }}>End date</th>
                        <th style={{ padding: '10px 6px', width: '48px', textAlign: 'center' }}>Del</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptGroups.length === 0 ? (
                        <tr><td colSpan={13} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No NC records yet. Click &quot;+ Add Row&quot; or &quot;Sync Master Data&quot;.</td></tr>
                      ) : deptGroups.map((grp, gIdx) => {
                        const rowSpan = grp.items.length;
                        const firstRow = grp.items[0].row;
                        const filledCount = grp.items.filter((it) => String(it.row.nc_description || '').trim() !== '').length;
                        return grp.items.map(({ row, origIdx }, subIdx) => (
                          <tr key={`${grp.department}-${origIdx}`} style={{ borderBottom: '1px solid #CBD5E1', backgroundColor: gIdx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                            {subIdx === 0 && (
                              <>
                                <td rowSpan={rowSpan} style={{ padding: '8px 6px', textAlign: 'center', fontWeight: '800', color: '#14245C', borderRight: '1px solid #CBD5E1', verticalAlign: 'middle', backgroundColor: '#ffffff' }}>
                                  {gIdx + 1}
                                </td>
                                <td rowSpan={rowSpan} style={{ padding: '8px 10px', textAlign: 'center', borderRight: '1px solid #CBD5E1', verticalAlign: 'middle', backgroundColor: '#ffffff' }}>
                                  <input
                                    disabled={isClosed}
                                    value={row.department || ''}
                                    onChange={(e) => updateDeptField(grp.department, 'department', e.target.value)}
                                    style={{ ...inputStyle(), textAlign: 'center', fontWeight: '800', color: '#14245C', marginBottom: isClosed ? 0 : '6px' }}
                                  />
                                  {!isClosed && (
                                    <button
                                      type="button"
                                      onClick={() => addNcUnderDept(grp)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '4px 9px',
                                        borderRadius: '6px',
                                        border: '1px solid #2F4BB8',
                                        backgroundColor: '#EAF0FF',
                                        color: '#14245C',
                                        fontSize: '11px',
                                        fontWeight: '800',
                                        cursor: 'pointer'
                                      }}
                                      title={`Add another NC / Observation under ${grp.department}`}
                                    >
                                      <Plus size={12} />
                                      <span>Add NC</span>
                                    </button>
                                  )}
                                </td>
                                <td rowSpan={rowSpan} style={{ padding: '8px 8px', textAlign: 'center', borderRight: '1px solid #CBD5E1', verticalAlign: 'middle', backgroundColor: '#ffffff' }}>
                                  <input
                                    disabled={isClosed}
                                    value={firstRow.area || ''}
                                    placeholder="dd.mm.yyyy"
                                    onChange={(e) => updateDeptField(grp.department, 'area', e.target.value)}
                                    style={{ ...inputStyle(), textAlign: 'center', fontWeight: '700' }}
                                  />
                                </td>
                                <td rowSpan={rowSpan} style={{ padding: '8px 8px', textAlign: 'center', borderRight: '1px solid #CBD5E1', verticalAlign: 'middle', backgroundColor: '#ffffff' }}>
                                  <span style={{
                                    display: 'inline-block',
                                    minWidth: '30px',
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    backgroundColor: filledCount > 0 ? '#EAF0FF' : '#F1F5F9',
                                    color: filledCount > 0 ? '#14245C' : '#64748b',
                                    fontSize: '14px',
                                    fontWeight: '800'
                                  }}>
                                    {filledCount > 0 ? filledCount : rowSpan}
                                  </span>
                                </td>
                              </>
                            )}
                            <td style={{ padding: '6px 6px', textAlign: 'center', fontWeight: '700', color: '#475569', borderRight: '1px solid #E2E8F0' }}>
                              {subIdx + 1}
                            </td>
                            <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                              <textarea
                                rows={2}
                                disabled={isClosed}
                                value={row.nc_description || ''}
                                placeholder="Enter NC / Observation details..."
                                onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, nc_description: e.target.value } : r))}
                                style={{ ...inputStyle(), resize: 'vertical', minHeight: '46px', lineHeight: 1.35 }}
                              />
                            </td>
                            <td style={{ padding: '6px 6px', borderRight: '1px solid #E2E8F0' }}>
                              <select
                                disabled={isClosed}
                                value={row.severity === 'Major' ? 'High' : (row.severity === 'Minor' ? 'Low' : (row.severity || 'Low'))}
                                onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, severity: e.target.value } : r))}
                                style={inputStyle()}
                              >
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                                <option value="Observation">Observation</option>
                              </select>
                            </td>
                            <td style={{ padding: '6px 6px', borderRight: '1px solid #E2E8F0' }}>
                              <input
                                disabled={isClosed}
                                value={row.responsible_person || ''}
                                placeholder="Name"
                                onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, responsible_person: e.target.value } : r))}
                                style={{ ...inputStyle(), textAlign: 'center', fontWeight: '600' }}
                              />
                            </td>
                            <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                              <textarea
                                rows={2}
                                disabled={isClosed}
                                value={row.corrective_action || ''}
                                placeholder="Action taken..."
                                onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, corrective_action: e.target.value } : r))}
                                style={{ ...inputStyle(), resize: 'vertical', minHeight: '46px', lineHeight: 1.35 }}
                              />
                            </td>
                            <td style={{ padding: '6px 6px', borderRight: '1px solid #E2E8F0' }}>
                              {(() => {
                                const isoTarget = toDateInputValue(row.target_date);
                                const rawTarget = String(row.target_date || '').trim();
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    <input
                                      type="date"
                                      disabled={isClosed}
                                      value={isoTarget}
                                      onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, target_date: fromDateInputValue(e.target.value) } : r))}
                                      style={{ ...inputStyle(), textAlign: 'center', minWidth: '130px' }}
                                      title={rawTarget || 'Select target date'}
                                    />
                                    {rawTarget && !isoTarget && (
                                      <span style={{ fontSize: '9.5px', fontWeight: '600', color: '#64748b', textAlign: 'center', lineHeight: 1.1 }}>
                                        {rawTarget}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={{ padding: '6px 6px', borderRight: '1px solid #E2E8F0' }}>
                              <select
                                disabled={isClosed}
                                value={row.status ?? ''}
                                onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, status: e.target.value } : r))}
                                style={{
                                  ...inputStyle(),
                                  fontWeight: '700',
                                  backgroundColor: row.status === 'Closed' ? '#E4F6EC' : (row.status === 'In Progress' || row.status === 'In-progress' ? '#FFF1DD' : '#ffffff'),
                                  color: row.status === 'Closed' ? '#0F6B3A' : (row.status === 'In Progress' || row.status === 'In-progress' ? '#8A4A00' : '#0f172a')
                                }}
                              >
                                <option value="">-- Select --</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Closed">Closed</option>
                                <option value="Open">Open</option>
                              </select>
                            </td>
                            <td style={{ padding: '6px 6px', borderRight: '1px solid #E2E8F0' }}>
                              {(() => {
                                const isStatusClosed = String(row.status || '').trim().toLowerCase() === 'closed';
                                const rawEnd = String(row.closed_date || '').trim();
                                const isoEnd = toDateInputValue(rawEnd);
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    <input
                                      type="date"
                                      disabled={isClosed}
                                      value={isoEnd}
                                      onChange={(e) => setNcTrackerRows(p => p.map((r, i) => i === origIdx ? { ...r, closed_date: fromDateInputValue(e.target.value) } : r))}
                                      style={{
                                        ...inputStyle(),
                                        textAlign: 'center',
                                        minWidth: '130px',
                                        borderColor: isStatusClosed && rawEnd ? '#16A34A' : '#CBD5E1',
                                        backgroundColor: '#ffffff'
                                      }}
                                      title={rawEnd || 'Select completion / end date (optional)'}
                                    />
                                    {rawEnd && !isoEnd && (
                                      <span style={{ fontSize: '9.5px', fontWeight: '600', color: '#64748b', textAlign: 'center', lineHeight: 1.1 }}>
                                        {rawEnd}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={{ padding: '6px 6px', textAlign: 'center' }}>
                              {!isClosed && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDeleteRow('nc_tracker', origIdx)}
                                  style={{ color: '#A32626', background: 'none', border: 'none', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.5 : 1 }}
                                  title="Delete NC row and save to database"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ));
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            {/* TOPIC 4: Internal Audit Consolidated Report - Department Wise */}
            {activeTopic === 'internal_report' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', padding: '10px 14px', backgroundColor: '#F3F5FA', borderRadius: '10px', border: '1px solid #E1E6F2' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Cycle No:</span>
                    <input disabled={isClosed} value={internalCycleNo} onChange={(e) => setInternalCycleNo(e.target.value)} style={inputStyle({ width: '90px' })} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '240px' }}>
                    <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>Audit Process Criteria:</span>
                    <input disabled={isClosed} value={internalCriteria} onChange={(e) => setInternalCriteria(e.target.value)} style={inputStyle({ maxWidth: '300px' })} />
                  </div>
                  {!isClosed && (
                    <button
                      type="button"
                      onClick={() => handleSyncTopicFromMaster('internal_report')}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #14245C',
                        backgroundColor: '#ffffff',
                        color: '#14245C',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      + Sync from Master Data
                    </button>
                  )}
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                      <th style={{ padding: '10px 8px', width: '60px' }}>Sl.no</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '240px' }}>Department / Function</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '160px' }}>Status as on date</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', minWidth: '130px' }}>Total Scores</th>
                      <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '200px' }}>Remarks</th>
                      <th style={{ padding: '10px 8px', width: '50px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {internalRows.length === 0 ? (
                      <tr><td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No internal audit rows yet. Click &quot;+ Add Row&quot; or &quot;Sync Master Data&quot;.</td></tr>
                    ) : internalRows.map((row, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #E1E6F2' }}>
                        <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: '700' }}>{idx + 1}</td>
                        <td style={{ padding: '6px 10px' }}><input disabled={isClosed} value={row.department || ''} onChange={(e) => setInternalRows(p => p.map((r, i) => i === idx ? { ...r, department: e.target.value } : r))} placeholder="e.g. Hostel - 1 (Sabari Hospitality)" style={inputStyle()} /></td>
                        <td style={{ padding: '6px 10px' }}>
                          <select disabled={isClosed} value={row.status || ''} onChange={(e) => setInternalRows(p => p.map((r, i) => i === idx ? { ...r, status: e.target.value } : r))} style={inputStyle()}>
                            <option value="">Pending</option>
                            <option value="Completed">Completed</option>
                            <option value="In-progress">In-progress</option>
                          </select>
                        </td>
                        <td style={{ padding: '6px 10px' }}><input type="number" step="any" disabled={isClosed} value={Number(row.total_scores || 0) === 0 && !String(row.status || '').trim() ? '' : (row.total_scores ?? '')} placeholder="—" onChange={(e) => setInternalRows(p => p.map((r, i) => i === idx ? { ...r, total_scores: e.target.value } : r))} style={inputStyle({ textAlign: 'right' })} /></td>
                        <td style={{ padding: '6px 10px' }}><input disabled={isClosed} value={row.remarks || ''} onChange={(e) => setInternalRows(p => p.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))} style={inputStyle()} /></td>
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          {!isClosed && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleDeleteRow('internal_report', idx)}
                              style={{ color: '#A32626', background: 'none', border: 'none', cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.5 : 1 }}
                              title="Delete row and save to database"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Monthly Supporting Attachments & Bills */}
      <MonthlyAttachmentsDashboardSection
        module="audit"
        periodId={editingPeriodId || 'all'}
        periodLabel={activePeriodObj?.period_label || 'Current Month'}
        periods={periods}
        currentUser={null}
      />
    </div>
  );
}
