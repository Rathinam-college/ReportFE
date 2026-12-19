import React, { useState, useEffect, useMemo } from 'react';
import { ArrowUpRight, RefreshCw, Search, CheckCircle2, AlertTriangle, Calendar, FileCheck, X } from 'lucide-react';
import DepartmentQuickLinksDock from '../../../components/attachments/DepartmentQuickLinksDock';
import YearMonthFilter from '../../../components/common/YearMonthFilter';
import ModuleHeaderBadge from '../../../components/common/ModuleHeaderBadge';

const SCORE_COLS = [
  { key: 'admin_score', label: 'ADMIN' },
  { key: 'maintenance_support', label: 'Maint.' },
  { key: 'equipment_maintenance', label: 'Equip.' },
  { key: 'cafeteria', label: 'Cafeteria' },
  { key: 'site_infra', label: 'Site Infra' },
  { key: 'transport', label: 'Transport' },
  { key: 'security', label: 'Security' },
  { key: 'restroom', label: 'Restroom' },
  { key: 'sick_bay', label: 'Sick Bay' },
  { key: 'library', label: 'Library' }
];

const normalizeAuditDeptName = (dept) => {
  const d = String(dept || '').trim();
  if (!d) return '';
  if (d === 'RCAS (Chanakya & CV raman block)' || d === 'RGU(Chanakya & CV raman block)') {
    return 'RGU (Chanakya & CV raman block)';
  }
  if (d === 'Hostel - 2' || d === 'Hostel - 2 (Clean 4 U)' || /^Hostel\s*-\s*2\s*\(Divas/i.test(d)) {
    return 'Hostel - 2 (Divas1&2)';
  }
  return d;
};

const getDepartmentMaxScore = (dept, dbMaxScore = null) => {
  const n = Number(dbMaxScore);
  if (!Number.isNaN(n) && n > 0) return n;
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

export default function AuditOperationsDashboard({
  periods = [],
  activePeriod,
  setActivePeriod,
  onOpenDataEntry,
  onRefreshAttachments
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTopic, setActiveTopic] = useState('nc_tracker');
  const [showCategoryScores, setShowCategoryScores] = useState(false);
  const [ncDetailModal, setNcDetailModal] = useState(null); // { department, periodId, periodLabel, statusFilter: 'all' | 'open' | 'closed' }
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState({
    non_academic_report: [],
    non_academic_schedule: [],
    nc_tracker: [],
    internal_report: []
  });

  useEffect(() => {
    if (!ncDetailModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setNcDetailModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ncDetailModal]);

  const isClosedNc = (st) => {
    const s = String(st || '').toLowerCase();
    return s.includes('clos') || s.includes('comp') || s.includes('done');
  };

  const activePeriodObj = periods.find(p => String(p.id) === String(activePeriod)) || null;
  const isAllMonths = !activePeriod || activePeriod === 'all';

  const fetchAuditSummary = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/audit/summary?period_id=${activePeriod || 'all'}`);
      const data = await res.json();
      if (data?.status === 'success') {
        setSummaryData({
          non_academic_report: data.non_academic_report || [],
          non_academic_schedule: data.non_academic_schedule || [],
          nc_tracker: data.nc_tracker || [],
          internal_report: data.internal_report || []
        });
      }
    } catch (err) {
      console.warn('[AuditDashboard] fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditSummary();
  }, [activePeriod]);

  const isFilledNc = (r) =>
    String(r.nc_description || '').trim() !== '' ||
    String(r.area || '').trim() !== '' ||
    String(r.corrective_action || '').trim() !== '';

  const isReportRowEntered = (r) =>
    Number(r.total_score || 0) > 0 ||
    Number(r.score_pct || 0) > 0 ||
    SCORE_COLS.some((c) => {
      const raw = String(r[c.key] ?? '').trim();
      return raw !== '' && raw.toUpperCase() !== 'N/A' && !Number.isNaN(Number(raw));
    });

  const isScheduleRowEntered = (r) =>
    String(r.planned_date || '').trim() !== '' ||
    String(r.auditors || '').trim() !== '' ||
    String(r.status || '').trim() !== '';

  const isInternalRowEntered = (r) =>
    Number(r.total_scores || 0) > 0 ||
    String(r.status || '').trim() !== '';

  const filledNcs = useMemo(() => summaryData.nc_tracker.filter(isFilledNc), [summaryData.nc_tracker]);

  const kpis = useMemo(() => {
    const naRep = summaryData.non_academic_report;
    const naScored = naRep.filter(isReportRowEntered);
    const avgPct = naScored.length > 0
      ? (naScored.reduce((s, r) => s + Number(r.score_pct || 0), 0) / naScored.length).toFixed(1)
      : null;

    const naSch = summaryData.non_academic_schedule;
    const schEntered = naSch.filter(isScheduleRowEntered).length;
    const schDone = naSch.filter(r => String(r.status || '').toLowerCase().includes('completed')).length;

    const ncOpen = filledNcs.filter(r => String(r.status || '').toLowerCase() !== 'closed').length;
    const ncClosed = filledNcs.filter(r => String(r.status || '').toLowerCase() === 'closed').length;

    const intRep = summaryData.internal_report;
    const intEntered = intRep.filter(isInternalRowEntered).length;
    const intCompleted = intRep.filter(r => String(r.status || '').toLowerCase().includes('completed'));
    const intAvg = intCompleted.length > 0
      ? (intCompleted.reduce((s, r) => s + Number(r.total_scores || 0), 0) / intCompleted.length).toFixed(1)
      : null;

    return {
      avgPct,
      naCount: naScored.length,
      schDone,
      schEntered,
      schTotal: naSch.length,
      ncOpen,
      ncClosed,
      ncTotal: filledNcs.length,
      intAvg,
      intDone: intCompleted.length,
      intEntered,
      intTotal: intRep.length
    };
  }, [summaryData, filledNcs]);

  const q = searchTerm.trim().toLowerCase();
  const filterByDept = (rows) => !q ? rows : rows.filter(r =>
    String(r.department || '').toLowerCase().includes(q) ||
    String(r.auditees || '').toLowerCase().includes(q) ||
    String(r.nc_description || '').toLowerCase().includes(q)
  );

  const topics = [
    { id: 'nc_tracker', label: 'NC tracker 2026', count: kpis.ncTotal > 0 ? kpis.ncTotal : '—' },
    { id: 'non_academic_report', label: 'Non-academic report', count: kpis.naCount > 0 ? kpis.naCount : '—' },
    { id: 'non_academic_schedule', label: 'Audit schedule', count: kpis.schEntered > 0 ? kpis.schEntered : '—' },
    { id: 'internal_report', label: 'Internal audit report', count: kpis.intEntered > 0 ? kpis.intEntered : '—' }
  ];

  const getStatusStyle = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('completed') || s === 'closed') return { bg: '#E4F6EC', color: '#0F6B3A' };
    if (s.includes('progress')) return { bg: '#FFF1DD', color: '#8A4A00' };
    return { bg: '#FBE3E3', color: '#A32626' };
  };

  const getScorePctStyle = (pct, hasScore = true) => {
    if (!hasScore || pct === null || pct === undefined) {
      return { bg: '#F3F5FA', color: '#94a3b8' };
    }
    const n = Number(pct);
    if (n >= 90) return { bg: '#E4F6EC', color: '#0F6B3A' };
    if (n >= 70) return { bg: '#FFF1DD', color: '#8A4A00' };
    return { bg: '#FBE3E3', color: '#A32626' };
  };

  /** Stack a score value with its percentage badge pill underneath inside summary table cells. */
  const renderStackedScoreCell = (mainText, pct, { align = 'center', mainColor = '#0f172a', darkFooter = false } = {}) => {
    const tone = darkFooter
      ? { bg: 'rgba(245, 165, 36, 0.2)', color: '#FDE68A' }
      : getScorePctStyle(pct, true);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'right' ? 'flex-end' : 'center', gap: '3px' }}>
        <span style={{ fontWeight: '800', color: mainColor, fontSize: '12.5px', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
          {mainText}
        </span>
        {pct !== null && pct !== undefined && (
          <span
            style={{
              padding: '1px 8px',
              borderRadius: '999px',
              fontSize: '10.5px',
              fontWeight: '700',
              lineHeight: 1.35,
              backgroundColor: tone.bg,
              color: tone.color,
              whiteSpace: 'nowrap'
            }}
          >
            {pct}%
          </span>
        )}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Sticky Top Header & Filter Bar */}
      <div
        className="sticky-dashboard-master-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 80,
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          border: '1px solid #E1E6F2',
          padding: '16px 22px',
          boxShadow: '0 4px 18px rgba(20, 36, 92, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <ModuleHeaderBadge module="audit" title="Audit & Compliance Operations" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#14245C', margin: 0, letterSpacing: '-0.02em' }}>
                  Non-academic Audit Operations and Compliance Dashboard
                </h1>
                <span style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  backgroundColor: '#E4F6EC',
                  color: '#0F6B3A'
                }}>
                  Non-academic Audit and compliance
                </span>
              </div>
              <p style={{ fontSize: '12.5px', color: '#64748b', margin: '3px 0 0 0', fontWeight: '500' }}>
                Non-academic audit · schedule · NC tracker 2026 · internal audit department wise
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => { fetchAuditSummary(); onRefreshAttachments?.(); }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '38px',
                padding: '8px 14px',
                borderRadius: '10px',
                backgroundColor: '#ffffff',
                border: '1px solid #E1E6F2',
                color: '#14245C',
                fontSize: '12.5px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDataEntry?.()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '38px',
                padding: '8px 16px',
                borderRadius: '10px',
                backgroundColor: '#F5A524',
                border: 'none',
                color: '#14245C',
                fontSize: '12.5px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <span>Open data entry</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', paddingTop: '10px', borderTop: '1px solid #EDF0F8' }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={activePeriod}
            setActivePeriod={setActivePeriod}
            allLabel="All months"
          />

          <div style={{ position: 'relative', minWidth: '220px' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              aria-label="Search department or NC"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search department or NC…"
              style={{
                width: '100%',
                minHeight: '38px',
                padding: '7px 12px 7px 32px',
                borderRadius: '10px',
                border: '1px solid #E1E6F2',
                fontSize: '12.5px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>
      </div>

      {/* 4-Topic Switcher & Live Table */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '20px', border: '1px solid #E1E6F2', overflow: 'hidden', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #E1E6F2', display: 'flex', gap: '8px', flexWrap: 'wrap', backgroundColor: '#F7F9FD' }}>
          {topics.map((t) => {
            const isSel = activeTopic === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTopic(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  minHeight: '36px',
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  border: isSel ? '1px solid #14245C' : '1px solid #E1E6F2',
                  backgroundColor: isSel ? '#14245C' : '#ffffff',
                  color: isSel ? '#ffffff' : '#334155',
                  fontSize: '12px',
                  fontWeight: isSel ? '800' : '700',
                  cursor: 'pointer'
                }}
              >
                <span>{t.label}</span>
                <span style={{
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '2px 7px',
                  borderRadius: '9999px',
                  backgroundColor: isSel ? 'rgba(255,255,255,0.2)' : '#F3F5FA',
                  color: isSel ? '#F5A524' : '#475569'
                }}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ overflowX: 'auto', padding: '18px 20px' }}>
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>Loading Audit records...</div>
          ) : (
            <>
              {activeTopic === 'non_academic_report' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h2 style={{ fontSize: '15.5px', fontWeight: '800', color: '#14245C', margin: 0 }}>
                        Non-academic audit consolidated report
                      </h2>
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0 0' }}>
                        Department-wise compliance score summary
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCategoryScores(s => !s)}
                      style={{
                        minHeight: '36px',
                        padding: '6px 14px',
                        borderRadius: '10px',
                        border: '1px solid #14245C',
                        backgroundColor: showCategoryScores ? '#14245C' : '#ffffff',
                        color: showCategoryScores ? '#ffffff' : '#14245C',
                        fontSize: '12px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      {showCategoryScores ? 'Hide category scores' : 'Show category scores'}
                    </button>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    {isAllMonths && periods.length > 0 ? (() => {
                      const allNaRows = filterByDept(summaryData.non_academic_report);
                      const deptMap = new Map();
                      allNaRows.forEach((r) => {
                        const key = normalizeAuditDeptName(r.department);
                        if (!key) return;
                        if (!deptMap.has(key)) {
                          deptMap.set(key, {
                            s_no: r.s_no,
                            department: key,
                            auditees: r.auditees || '',
                            byPeriod: {}
                          });
                        }
                        const entry = deptMap.get(key);
                        if (!entry.auditees && r.auditees) entry.auditees = r.auditees;
                        const pidKey = String(r.period_id);
                        const prevRec = entry.byPeriod[pidKey];
                        if (!prevRec || Number(r.total_score || 0) > Number(prevRec.total_score || 0)) {
                          entry.byPeriod[pidKey] = r;
                        }
                      });
                      const deptList = Array.from(deptMap.values()).sort((a, b) => Number(a.s_no || 0) - Number(b.s_no || 0));

                      return (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '920px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                              <th style={{ padding: '11px 8px', width: '55px', textAlign: 'center' }}>Sl.no</th>
                              <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '210px' }}>Department / function</th>
                              <th style={{ padding: '11px 10px', width: '80px', textAlign: 'center', borderLeft: '1px solid rgba(255,255,255,0.1)', color: '#F5A524' }}>Score</th>
                              {periods.map((p, pIdx) => {
                                const isLatest = pIdx === periods.length - 1;
                                return (
                                  <th
                                    key={p.id}
                                    onClick={() => setActivePeriod(String(p.id))}
                                    style={{
                                      padding: '11px 10px',
                                      textAlign: 'center',
                                      minWidth: '92px',
                                      backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                      color: isLatest ? '#F5A524' : '#ffffff',
                                      borderLeft: '1px solid rgba(255,255,255,0.1)',
                                      cursor: 'pointer'
                                    }}
                                    title={`Click to view ${p.period_label}`}
                                  >
                                    {p.period_label}
                                  </th>
                                );
                              })}
                              <th style={{ padding: '11px 12px', textAlign: 'right', minWidth: '125px', backgroundColor: '#10183A', color: '#F5A524' }}>
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {deptList.length === 0 ? (
                              <tr>
                                <td colSpan={periods.length + 4} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                                  No Non-Academic Audit Report entries recorded.
                                </td>
                              </tr>
                            ) : deptList.map((dept, i) => {
                              let rowTotal = 0;
                              let rowMaxTotal = 0;
                              let rowHasAny = false;
                              periods.forEach((p) => {
                                const rec = dept.byPeriod[String(p.id)];
                                const entered = rec && isReportRowEntered(rec);
                                if (entered) {
                                  const score = Number(rec.total_score || 0);
                                  const maxScore = getDepartmentMaxScore(dept.department, rec?.max_score);
                                  rowTotal += score;
                                  if (maxScore) rowMaxTotal += maxScore;
                                  rowHasAny = true;
                                }
                              });
                              const fixedScore = getDepartmentMaxScore(dept.department);
                              const rowTotalPct = rowHasAny && rowMaxTotal > 0 ? Math.round((rowTotal / rowMaxTotal) * 10000) / 100 : null;
                              const stripeBg = i % 2 === 0 ? '#ffffff' : '#F8FAFC';

                              return (
                                <tr key={dept.department || i} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: stripeBg }}>
                                  <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>
                                    {dept.s_no || i + 1}
                                  </td>
                                  <td style={{ padding: '9px 12px', fontWeight: '700', color: '#14245C' }}>
                                    {dept.department}
                                  </td>
                                  <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: '800', color: '#14245C', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2', whiteSpace: 'nowrap' }}>
                                    {fixedScore ? fixedScore.toLocaleString('en-IN') : '—'}
                                  </td>
                                  {periods.map((p, pIdx) => {
                                    const rec = dept.byPeriod[String(p.id)];
                                    const entered = rec && isReportRowEntered(rec);
                                    const score = entered ? Number(rec.total_score || 0) : 0;
                                    const isLatest = pIdx === periods.length - 1;
                                    return (
                                      <td
                                        key={`${dept.department}-${p.id}`}
                                        style={{
                                          padding: '8px 10px',
                                          textAlign: 'center',
                                          backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                          borderLeft: '1px solid #E1E6F2'
                                        }}
                                      >
                                        {entered
                                          ? renderStackedScoreCell(score.toLocaleString('en-IN'), rec.score_pct)
                                          : <span style={{ color: '#94a3b8', fontWeight: '600' }}>—</span>}
                                      </td>
                                    );
                                  })}
                                  <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '800', color: rowHasAny ? '#14245C' : '#94a3b8', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2' }}>
                                    {rowHasAny
                                      ? renderStackedScoreCell(
                                        rowMaxTotal > 0
                                          ? `${rowTotal.toLocaleString('en-IN')} / ${rowMaxTotal.toLocaleString('en-IN')}`
                                          : rowTotal.toLocaleString('en-IN'),
                                        rowTotalPct,
                                        { align: 'right', mainColor: '#14245C' }
                                      )
                                      : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            {(() => {
                              const totalFixedScore = deptList.reduce((acc, dept) => acc + Number(getDepartmentMaxScore(dept.department) || 0), 0);
                              let grandTotal = 0;
                              let grandMaxTotal = 0;
                              const monthTotals = periods.map((p) => {
                                let mSum = 0;
                                let mMaxSum = 0;
                                let mHasAny = false;
                                deptList.forEach((dept) => {
                                  const rec = dept.byPeriod[String(p.id)];
                                  if (rec && isReportRowEntered(rec)) {
                                    mSum += Number(rec.total_score || 0);
                                    const ms = getDepartmentMaxScore(dept.department, rec?.max_score);
                                    if (ms) mMaxSum += ms;
                                    mHasAny = true;
                                  }
                                });
                                grandTotal += mSum;
                                grandMaxTotal += mMaxSum;
                                const mPct = mHasAny && mMaxSum > 0 ? Math.round((mSum / mMaxSum) * 10000) / 100 : null;
                                return { id: p.id, mSum, mMaxSum, mHasAny, mPct };
                              });
                              const grandPct = grandTotal > 0 && grandMaxTotal > 0 ? Math.round((grandTotal / grandMaxTotal) * 10000) / 100 : null;

                              return (
                                <tr style={{ backgroundColor: '#14245C', color: '#ffffff', fontWeight: '800' }}>
                                  <td colSpan={2} style={{ padding: '11px 12px', textAlign: 'left' }}>Total</td>
                                  <td style={{ padding: '11px 10px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)', whiteSpace: 'nowrap' }}>
                                    {totalFixedScore > 0 ? totalFixedScore.toLocaleString('en-IN') : '—'}
                                  </td>
                                  {monthTotals.map((mt) => (
                                    <td key={`na-tot-${mt.id}`} style={{ padding: '9px 10px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                                      {mt.mHasAny
                                        ? renderStackedScoreCell(mt.mSum.toLocaleString('en-IN'), mt.mPct, { mainColor: '#F5A524', darkFooter: true })
                                        : '—'}
                                    </td>
                                  ))}
                                  <td style={{ padding: '9px 12px', textAlign: 'right', color: '#F5A524', backgroundColor: '#10183A', borderLeft: '1px solid rgba(255,255,255,0.15)' }}>
                                    {grandTotal > 0
                                      ? renderStackedScoreCell(
                                        grandMaxTotal > 0
                                          ? `${grandTotal.toLocaleString('en-IN')} / ${grandMaxTotal.toLocaleString('en-IN')}`
                                          : grandTotal.toLocaleString('en-IN'),
                                        grandPct,
                                        { align: 'right', mainColor: '#F5A524', darkFooter: true }
                                      )
                                      : '—'}
                                  </td>
                                </tr>
                              );
                            })()}
                          </tfoot>
                        </table>
                      );
                    })() : (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: showCategoryScores ? '1150px' : '720px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                            <th style={{ padding: '10px 8px' }}>Sl.no</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Department / function</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Auditee(s)</th>
                            {showCategoryScores && SCORE_COLS.map((c) => <th key={c.key} style={{ padding: '10px 6px', textAlign: 'center' }}>{c.label}</th>)}
                            <th style={{ padding: '10px 10px', textAlign: 'right' }}>Total</th>
                            <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '170px' }}>Score %</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filterByDept(summaryData.non_academic_report).length === 0 ? (
                            <tr><td colSpan={showCategoryScores ? 16 : 6} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No Non-Academic Audit Report entries recorded for this period.</td></tr>
                          ) : filterByDept(summaryData.non_academic_report).map((r, i) => {
                            const hasScore = isReportRowEntered(r);
                            const maxScore = getDepartmentMaxScore(r.department, r.max_score);
                            const pctNum = Number(r.score_pct || 0);
                            const { color: barColor, bg: pillBg } = getScorePctStyle(pctNum, hasScore);
                            return (
                              <tr key={r.id || i} style={{ borderBottom: '1px solid #E1E6F2' }}>
                                <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{r.s_no || i + 1}</td>
                                <td style={{ padding: '9px 10px', fontWeight: '700', color: '#14245C' }}>{r.department}</td>
                                <td style={{ padding: '9px 10px', color: '#475569' }}>{r.auditees || '—'}</td>
                                {showCategoryScores && SCORE_COLS.map((c) => <td key={c.key} style={{ padding: '9px 6px', textAlign: 'center', fontWeight: '600' }}>{r[c.key] || '—'}</td>)}
                                <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: '800', color: hasScore ? '#14245C' : '#94a3b8', whiteSpace: 'nowrap' }}>
                                  {hasScore ? (maxScore ? `${r.total_score} / ${maxScore}` : r.total_score) : '—'}
                                </td>
                                <td style={{ padding: '9px 12px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ flex: 1, height: '7px', borderRadius: '9999px', backgroundColor: '#F3F5FA', overflow: 'hidden' }}>
                                      <div style={{ width: hasScore ? `${Math.min(100, Math.max(0, pctNum))}%` : '0%', height: '100%', backgroundColor: barColor, borderRadius: '9999px' }} />
                                    </div>
                                    <span style={{ padding: '2px 8px', borderRadius: '9999px', fontSize: '11.5px', fontWeight: '800', backgroundColor: pillBg, color: barColor, whiteSpace: 'nowrap' }}>
                                      {hasScore ? `${r.score_pct}%` : '—'}
                                    </span>
                                  </div>
                                </td>
                                <td style={{ padding: '9px 10px', color: '#475569' }}>{r.remarks || '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {activeTopic === 'non_academic_schedule' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                    <h2 style={{ fontSize: '15.5px', fontWeight: '800', color: '#14245C', margin: 0 }}>
                      Non-academic audit schedule
                    </h2>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ padding: '4px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: '800', backgroundColor: '#E4F6EC', color: '#0F6B3A' }}>
                        {kpis.schEntered > 0 ? `${kpis.schDone} completed` : '— completed'}
                      </span>
                      <span style={{ padding: '4px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: '800', backgroundColor: '#FFF1DD', color: '#8A4A00' }}>
                        {kpis.schEntered > 0 ? `${Math.max(0, kpis.schEntered - kpis.schDone)} in progress` : '— in progress'}
                      </span>
                    </div>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    {isAllMonths && periods.length > 0 ? (() => {
                      const allSchRows = filterByDept(summaryData.non_academic_schedule);
                      const deptMap = new Map();
                      allSchRows.forEach((r) => {
                        const key = normalizeAuditDeptName(r.department);
                        if (!key) return;
                        if (!deptMap.has(key)) {
                          deptMap.set(key, {
                            s_no: r.s_no,
                            department: key,
                            byPeriod: {}
                          });
                        }
                        const entry = deptMap.get(key);
                        const pidKey = String(r.period_id);
                        const prevRec = entry.byPeriod[pidKey];
                        const hasCur = Boolean(String(r.status || '').trim() || String(r.planned_date || '').trim());
                        const hasPrev = prevRec && Boolean(String(prevRec.status || '').trim() || String(prevRec.planned_date || '').trim());
                        if (!prevRec || (hasCur && !hasPrev)) {
                          entry.byPeriod[pidKey] = r;
                        }
                      });
                      const deptList = Array.from(deptMap.values()).sort((a, b) => Number(a.s_no || 0) - Number(b.s_no || 0));

                      return (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '880px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                              <th style={{ padding: '11px 8px', width: '55px', textAlign: 'center' }}>Sl.no</th>
                              <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '210px' }}>Department / function</th>
                              {periods.map((p, pIdx) => {
                                const isLatest = pIdx === periods.length - 1;
                                return (
                                  <th
                                    key={p.id}
                                    onClick={() => setActivePeriod(String(p.id))}
                                    style={{
                                      padding: '11px 12px',
                                      textAlign: 'center',
                                      minWidth: '125px',
                                      backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                      color: isLatest ? '#F5A524' : '#ffffff',
                                      borderLeft: '1px solid rgba(255,255,255,0.1)',
                                      cursor: 'pointer'
                                    }}
                                    title={`Click to view ${p.period_label}`}
                                  >
                                    {p.period_label}
                                  </th>
                                );
                              })}
                            </tr>
                          </thead>
                          <tbody>
                            {deptList.length === 0 ? (
                              <tr>
                                <td colSpan={periods.length + 2} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                                  No Audit Schedule entries recorded.
                                </td>
                              </tr>
                            ) : deptList.map((dept, i) => (
                              <tr key={dept.department || i} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: i % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                                <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{dept.s_no || i + 1}</td>
                                <td style={{ padding: '9px 12px', fontWeight: '700', color: '#14245C' }}>{dept.department}</td>
                                {periods.map((p, pIdx) => {
                                  const rec = dept.byPeriod[String(p.id)];
                                  const entered = rec && isScheduleRowEntered(rec);
                                  const st = entered ? getStatusStyle(rec.status) : { bg: '#F3F5FA', color: '#94a3b8' };
                                  const isLatest = pIdx === periods.length - 1;
                                  return (
                                    <td
                                      key={`${dept.department}-sch-${p.id}`}
                                      style={{
                                        padding: '8px 10px',
                                        textAlign: 'center',
                                        backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                        borderLeft: '1px solid #E1E6F2'
                                      }}
                                    >
                                      {entered ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                          <span style={{ padding: '2px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: '800', backgroundColor: st.bg, color: st.color, whiteSpace: 'nowrap' }}>
                                            {rec.status || 'Pending'}
                                          </span>
                                          {rec.planned_date && (
                                            <span style={{ fontSize: '11px', fontWeight: '600', color: '#64748b', whiteSpace: 'nowrap' }}>
                                              {rec.planned_date}
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span style={{ color: '#94a3b8', fontWeight: '600' }}>—</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff', fontWeight: '800' }}>
                              <td colSpan={2} style={{ padding: '11px 12px', textAlign: 'left' }}>Completed</td>
                              {periods.map((p) => {
                                let mEntered = 0;
                                let mDone = 0;
                                deptList.forEach((dept) => {
                                  const rec = dept.byPeriod[String(p.id)];
                                  if (rec && isScheduleRowEntered(rec)) {
                                    mEntered += 1;
                                    const s = String(rec.status || '').toLowerCase();
                                    if (s.includes('comp') || s.includes('done') || s.includes('clos')) mDone += 1;
                                  }
                                });
                                return (
                                  <td key={`sch-tot-${p.id}`} style={{ padding: '11px 12px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)', whiteSpace: 'nowrap' }}>
                                    {mEntered > 0 ? `${mDone} / ${mEntered}` : '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          </tfoot>
                        </table>
                      );
                    })() : (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '900px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                            <th style={{ padding: '10px 8px' }}>Sl.no</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Department / function</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Auditee(s)</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Planned date</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Time</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Auditor(s)</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Status as on date</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filterByDept(summaryData.non_academic_schedule).length === 0 ? (
                            <tr><td colSpan={8} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No Audit Schedule entries recorded for this period.</td></tr>
                          ) : filterByDept(summaryData.non_academic_schedule).map((r, i) => {
                            const hasSch = isScheduleRowEntered(r);
                            const st = hasSch ? getStatusStyle(r.status) : { bg: '#F3F5FA', color: '#64748b' };
                            return (
                              <tr key={r.id || i} style={{ borderBottom: '1px solid #E1E6F2' }}>
                                <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{r.s_no || i + 1}</td>
                                <td style={{ padding: '9px 10px', fontWeight: '700', color: '#14245C' }}>{r.department}</td>
                                <td style={{ padding: '9px 10px', color: '#475569' }}>{r.auditees || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>{r.planned_date || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>{r.time_slot || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>{r.auditors || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>
                                  <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '700', backgroundColor: st.bg, color: st.color }}>
                                    {hasSch ? (r.status || 'Pending') : '—'}
                                  </span>
                                </td>
                                <td style={{ padding: '9px 10px', color: '#475569' }}>{r.remarks || '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {activeTopic === 'nc_tracker' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* NC Summary Donut + Department Shortcut Chips */}
                  {(() => {
                    const tot = Math.max(0, kpis.ncTotal);
                    const r = 42;
                    const circ = 2 * Math.PI * r;
                    const closedDash = tot > 0 ? (kpis.ncClosed / tot) * circ : 0;
                    const openDash = tot > 0 ? (kpis.ncOpen / tot) * circ : 0;
                    const shortcuts = [
                      { label: 'KPM', q: 'KPM' },
                      { label: 'RPS', q: 'RPS' },
                      { label: 'RTC', q: 'RTC' },
                      { label: 'Physio', q: 'Physio' },
                      { label: 'RGU', q: 'RGU' },
                      { label: 'Pharmacy', q: 'Pharmacy' },
                      { label: 'ZIA', q: 'ZIA' },
                      { label: 'TIPS', q: 'TIPS' },
                      { label: 'IT & CCTV', q: 'IT' },
                      { label: 'Stores', q: 'Stores' }
                    ];
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '18px', padding: '16px', backgroundColor: '#F7F9FD', borderRadius: '14px', border: '1px solid #E1E6F2' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                          <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={`NC tracker donut chart: ${kpis.ncOpen} in progress, ${kpis.ncClosed} closed`}>
                            <circle cx="56" cy="56" r={r} fill="none" stroke="#E2E8F0" strokeWidth="14" />
                            {tot > 0 && (
                              <>
                                <circle cx="56" cy="56" r={r} fill="none" stroke="#D6455D" strokeWidth="14" strokeDasharray={`${openDash} ${circ}`} transform="rotate(-90 56 56)" />
                                <circle cx="56" cy="56" r={r} fill="none" stroke="#18A058" strokeWidth="14" strokeDasharray={`${closedDash} ${circ}`} strokeDashoffset={-openDash} transform="rotate(-90 56 56)" />
                              </>
                            )}
                            <text x="56" y="53" textAnchor="middle" fill="#14245C" fontSize="18" fontWeight="800">{kpis.ncTotal > 0 ? kpis.ncTotal : '—'}</text>
                            <text x="56" y="69" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="700">Total NCs</text>
                          </svg>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => kpis.ncOpen > 0 && setNcDetailModal({ department: null, periodId: null, periodLabel: isAllMonths ? 'All Months' : (activePeriodObj?.period_label || 'Selected Month'), statusFilter: 'open' })}
                              style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '700', color: '#14245C', background: 'none', border: 'none', padding: '2px 4px', cursor: kpis.ncOpen > 0 ? 'pointer' : 'default', textAlign: 'left', borderRadius: '6px' }}
                              title="Click to view open / in-progress NCs"
                            >
                              <span style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: '#D6455D', display: 'inline-block' }} />
                              <span style={{ textDecoration: kpis.ncOpen > 0 ? 'underline' : 'none', textUnderlineOffset: '3px' }}>In progress: {kpis.ncTotal > 0 ? kpis.ncOpen : '—'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => kpis.ncClosed > 0 && setNcDetailModal({ department: null, periodId: null, periodLabel: isAllMonths ? 'All Months' : (activePeriodObj?.period_label || 'Selected Month'), statusFilter: 'closed' })}
                              style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '700', color: '#14245C', background: 'none', border: 'none', padding: '2px 4px', cursor: kpis.ncClosed > 0 ? 'pointer' : 'default', textAlign: 'left', borderRadius: '6px' }}
                              title="Click to view closed NCs and their end dates"
                            >
                              <span style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: '#18A058', display: 'inline-block' }} />
                              <span style={{ textDecoration: kpis.ncClosed > 0 ? 'underline' : 'none', textUnderlineOffset: '3px' }}>Closed: {kpis.ncTotal > 0 ? kpis.ncClosed : '—'}</span>
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
                          {shortcuts.map((sc) => {
                            const isAct = searchTerm.toLowerCase() === sc.q.toLowerCase();
                            return (
                              <button
                                key={sc.label}
                                type="button"
                                onClick={() => setSearchTerm(isAct ? '' : sc.q)}
                                style={{
                                  minHeight: '34px',
                                  padding: '5px 12px',
                                  borderRadius: '9999px',
                                  border: isAct ? '1px solid #14245C' : '1px solid #D5DCEE',
                                  backgroundColor: isAct ? '#14245C' : '#ffffff',
                                  color: isAct ? '#ffffff' : '#334155',
                                  fontSize: '11.5px',
                                  fontWeight: '700',
                                  cursor: 'pointer'
                                }}
                              >
                                {sc.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div style={{ overflowX: 'auto' }}>
                    {isAllMonths && periods.length > 0 ? (() => {
                      const allNcs = filterByDept(filledNcs);
                      const deptMap = new Map();
                      allNcs.forEach((r) => {
                        const key = String(r.department || '').trim() || 'Other';
                        if (!deptMap.has(key)) {
                          deptMap.set(key, { department: key, byPeriod: {} });
                        }
                        const pidKey = String(r.period_id);
                        if (!deptMap.get(key).byPeriod[pidKey]) deptMap.get(key).byPeriod[pidKey] = [];
                        deptMap.get(key).byPeriod[pidKey].push(r);
                      });
                      const deptList = Array.from(deptMap.values());

                      return (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '880px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                              <th style={{ padding: '11px 8px', width: '55px', textAlign: 'center' }}>Sl.no</th>
                              <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '180px' }}>Department</th>
                              {periods.map((p, pIdx) => {
                                const isLatest = pIdx === periods.length - 1;
                                return (
                                  <th
                                    key={p.id}
                                    onClick={() => setActivePeriod(String(p.id))}
                                    style={{
                                      padding: '11px 12px',
                                      textAlign: 'center',
                                      minWidth: '115px',
                                      backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                      color: isLatest ? '#F5A524' : '#ffffff',
                                      borderLeft: '1px solid rgba(255,255,255,0.1)',
                                      cursor: 'pointer'
                                    }}
                                    title={`Click to view ${p.period_label}`}
                                  >
                                    {p.period_label}
                                  </th>
                                );
                              })}
                              <th style={{ padding: '11px 12px', textAlign: 'right', minWidth: '110px', backgroundColor: '#10183A', color: '#F5A524' }}>
                                Total NCs
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {deptList.length === 0 ? (
                              <tr>
                                <td colSpan={periods.length + 3} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                                  No Non-Conformity records recorded.
                                </td>
                              </tr>
                            ) : deptList.map((dept, i) => {
                              let rowTotal = 0;
                              let rowClosed = 0;
                              return (
                                <tr key={dept.department || i} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: i % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                                  <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{i + 1}</td>
                                  <td style={{ padding: '9px 12px', fontWeight: '700', color: '#14245C' }}>{dept.department}</td>
                                  {periods.map((p, pIdx) => {
                                    const list = dept.byPeriod[String(p.id)] || [];
                                    const cnt = list.length;
                                    const closedCnt = list.filter((x) => isClosedNc(x.status)).length;
                                    const openCnt = cnt - closedCnt;
                                    rowTotal += cnt;
                                    rowClosed += closedCnt;
                                    const isLatest = pIdx === periods.length - 1;
                                    return (
                                      <td
                                        key={`${dept.department}-nc-${p.id}`}
                                        style={{
                                          padding: '8px 10px',
                                          textAlign: 'center',
                                          backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                          borderLeft: '1px solid #E1E6F2'
                                        }}
                                      >
                                        {cnt > 0 ? (
                                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                            <button
                                              type="button"
                                              onClick={() => setNcDetailModal({ department: dept.department, periodId: String(p.id), periodLabel: p.period_label, statusFilter: 'all' })}
                                              style={{ fontWeight: '800', color: '#14245C', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: '12.5px', textDecoration: 'underline', textDecorationColor: 'rgba(20,36,92,0.28)', textUnderlineOffset: '2px' }}
                                              title={`View all ${cnt} NCs for ${dept.department} (${p.period_label})`}
                                            >
                                              {cnt} NC{cnt > 1 ? 's' : ''}
                                            </button>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                              {openCnt > 0 && (
                                                <button
                                                  type="button"
                                                  onClick={() => setNcDetailModal({ department: dept.department, periodId: String(p.id), periodLabel: p.period_label, statusFilter: 'open' })}
                                                  style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '10.5px', fontWeight: '800', backgroundColor: '#FBE3E3', color: '#A32626', border: '1px solid #F5BFC5', cursor: 'pointer' }}
                                                  title={`View ${openCnt} open NCs for ${dept.department} (${p.period_label})`}
                                                >
                                                  {openCnt} Open
                                                </button>
                                              )}
                                              {closedCnt > 0 && (
                                                <button
                                                  type="button"
                                                  onClick={() => setNcDetailModal({ department: dept.department, periodId: String(p.id), periodLabel: p.period_label, statusFilter: 'closed' })}
                                                  style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '10.5px', fontWeight: '800', backgroundColor: '#E4F6EC', color: '#0F6B3A', border: '1px solid #A7F3D0', cursor: 'pointer' }}
                                                  title={`View ${closedCnt} closed NCs and end dates for ${dept.department} (${p.period_label})`}
                                                >
                                                  {closedCnt} Closed
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        ) : (
                                          <span style={{ color: '#94a3b8', fontWeight: '600' }}>—</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                  <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800', color: '#14245C', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2', whiteSpace: 'nowrap' }}>
                                    {rowTotal > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => setNcDetailModal({ department: dept.department, periodId: null, periodLabel: 'All Months', statusFilter: 'all' })}
                                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontWeight: '800', color: '#14245C', fontSize: '12.5px', textDecoration: 'underline', textDecorationColor: 'rgba(20,36,92,0.28)', textUnderlineOffset: '2px' }}
                                        title={`View all ${rowTotal} NCs for ${dept.department}`}
                                      >
                                        {rowTotal} ({rowClosed} closed)
                                      </button>
                                    ) : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff', fontWeight: '800' }}>
                              <td colSpan={2} style={{ padding: '11px 12px', textAlign: 'left' }}>Total NCs</td>
                              {(() => {
                                let grandTotal = 0;
                                const cells = periods.map((p) => {
                                  let mCnt = 0;
                                  let mClosed = 0;
                                  deptList.forEach((dept) => {
                                    const list = dept.byPeriod[String(p.id)] || [];
                                    mCnt += list.length;
                                    mClosed += list.filter((x) => isClosedNc(x.status)).length;
                                  });
                                  grandTotal += mCnt;
                                  return (
                                    <td key={`nc-tot-${p.id}`} style={{ padding: '11px 12px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)', whiteSpace: 'nowrap' }}>
                                      {mCnt > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => setNcDetailModal({ department: null, periodId: String(p.id), periodLabel: p.period_label, statusFilter: 'all' })}
                                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#F5A524', fontWeight: '800', fontSize: '12.5px', textDecoration: 'underline', textDecorationColor: 'rgba(245,165,36,0.45)', textUnderlineOffset: '2px' }}
                                          title={`View all ${mCnt} NCs for ${p.period_label}`}
                                        >
                                          {mCnt} ({mClosed} closed)
                                        </button>
                                      ) : '—'}
                                    </td>
                                  );
                                });
                                cells.push(
                                  <td key="nc-grand-tot" style={{ padding: '11px 12px', textAlign: 'right', color: '#F5A524', backgroundColor: '#10183A', borderLeft: '1px solid rgba(255,255,255,0.15)', whiteSpace: 'nowrap' }}>
                                    {grandTotal > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => setNcDetailModal({ department: null, periodId: null, periodLabel: 'All Months', statusFilter: 'all' })}
                                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#F5A524', fontWeight: '800', fontSize: '12.5px', textDecoration: 'underline', textDecorationColor: 'rgba(245,165,36,0.45)', textUnderlineOffset: '2px' }}
                                        title="View all NCs across all months"
                                      >
                                        {grandTotal.toLocaleString('en-IN')}
                                      </button>
                                    ) : '—'}
                                  </td>
                                );
                                return cells;
                              })()}
                            </tr>
                          </tfoot>
                        </table>
                      );
                    })() : (
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '1050px' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                            <th style={{ padding: '10px 8px' }}>NC No</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Department</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Area</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>NC description</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Severity</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Corrective action</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Responsible</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Target date</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Status</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>End date</th>
                            <th style={{ padding: '10px 10px', textAlign: 'left' }}>Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filterByDept(filledNcs).length === 0 ? (
                            <tr><td colSpan={11} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No Non-Conformity records for this period.</td></tr>
                          ) : filterByDept(filledNcs).map((r, i) => {
                            const st = getStatusStyle(r.status);
                            return (
                              <tr key={r.id || i} style={{ borderBottom: '1px solid #E1E6F2' }}>
                                <td style={{ padding: '9px 8px', fontWeight: '700', color: '#14245C' }}>{r.nc_no || i + 1}</td>
                                <td style={{ padding: '9px 10px', fontWeight: '700' }}>{r.department}</td>
                                <td style={{ padding: '9px 10px' }}>{r.area || '—'}</td>
                                <td style={{ padding: '9px 10px', color: '#334155' }}>{r.nc_description || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>
                                  {r.severity === 'Major' ? 'High' : (r.severity === 'Minor' ? 'Low' : (r.severity || 'Low'))}
                                </td>
                                <td style={{ padding: '9px 10px', color: '#334155' }}>{r.corrective_action || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>{r.responsible_person || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>{r.target_date || '—'}</td>
                                <td style={{ padding: '9px 10px' }}>
                                  <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '700', backgroundColor: st.bg, color: st.color }}>
                                    {r.status || 'Open'}
                                  </span>
                                </td>
                                <td style={{ padding: '9px 10px', fontWeight: r.closed_date ? '700' : '400', color: r.closed_date ? '#0F6B3A' : '#94a3b8' }}>
                                  {r.closed_date || '—'}
                                </td>
                                <td style={{ padding: '9px 10px', color: '#475569' }}>{r.remarks || '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {activeTopic === 'internal_report' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {isAllMonths && periods.length > 0 ? (() => {
                    const allIntRows = filterByDept(summaryData.internal_report);
                    const deptMap = new Map();
                    allIntRows.forEach((r) => {
                      const key = normalizeAuditDeptName(r.department);
                      if (!key) return;
                      if (!deptMap.has(key)) {
                        deptMap.set(key, { s_no: r.s_no, department: key, byPeriod: {} });
                      }
                      const entry = deptMap.get(key);
                      const pidKey = String(r.period_id);
                      const prevRec = entry.byPeriod[pidKey];
                      const curScore = Number(r.total_scores || 0);
                      const prevScore = prevRec ? Number(prevRec.total_scores || 0) : -1;
                      const curHasSt = Boolean(String(r.status || '').trim());
                      const prevHasSt = prevRec && Boolean(String(prevRec.status || '').trim());
                      if (!prevRec || curScore > prevScore || (curScore === prevScore && curHasSt && !prevHasSt)) {
                        entry.byPeriod[pidKey] = r;
                      }
                    });
                    const deptList = Array.from(deptMap.values()).sort((a, b) => Number(a.s_no || 0) - Number(b.s_no || 0));

                    return (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '880px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                              <th style={{ padding: '11px 8px', width: '55px', textAlign: 'center' }}>Sl.no</th>
                              <th style={{ padding: '11px 12px', textAlign: 'left', minWidth: '210px' }}>Department / function</th>
                              {periods.map((p, pIdx) => {
                                const isLatest = pIdx === periods.length - 1;
                                return (
                                  <th
                                    key={p.id}
                                    onClick={() => setActivePeriod(String(p.id))}
                                    style={{
                                      padding: '11px 12px',
                                      textAlign: 'center',
                                      minWidth: '115px',
                                      backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                      color: isLatest ? '#F5A524' : '#ffffff',
                                      borderLeft: '1px solid rgba(255,255,255,0.1)',
                                      cursor: 'pointer'
                                    }}
                                    title={`Click to view ${p.period_label}`}
                                  >
                                    {p.period_label}
                                  </th>
                                );
                              })}
                              <th style={{ padding: '11px 12px', textAlign: 'right', minWidth: '100px', backgroundColor: '#10183A', color: '#F5A524' }}>
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {deptList.length === 0 ? (
                              <tr>
                                <td colSpan={periods.length + 3} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>
                                  No Internal Audit entries recorded.
                                </td>
                              </tr>
                            ) : deptList.map((dept, i) => {
                              let rowTotal = 0;
                              let rowHasAny = false;
                              return (
                                <tr key={dept.department || i} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: i % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                                  <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{dept.s_no || i + 1}</td>
                                  <td style={{ padding: '9px 12px', fontWeight: '700', color: '#14245C' }}>{dept.department}</td>
                                  {periods.map((p, pIdx) => {
                                    const rec = dept.byPeriod[String(p.id)];
                                    const hasInt = rec && isInternalRowEntered(rec);
                                    const score = hasInt ? Number(rec.total_scores || 0) : 0;
                                    if (score > 0) {
                                      rowTotal += score;
                                      rowHasAny = true;
                                    }
                                    const st = hasInt ? getStatusStyle(rec.status) : { bg: '#F3F5FA', color: '#94a3b8' };
                                    const isLatest = pIdx === periods.length - 1;
                                    return (
                                      <td
                                        key={`${dept.department}-int-${p.id}`}
                                        style={{
                                          padding: '8px 10px',
                                          textAlign: 'center',
                                          backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                          borderLeft: '1px solid #E1E6F2'
                                        }}
                                      >
                                        {hasInt ? (
                                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                                            <span style={{ fontWeight: '800', color: score > 0 ? '#14245C' : '#64748b' }}>
                                              {score > 0 ? score : '—'}
                                            </span>
                                            <span style={{ padding: '1px 8px', borderRadius: '999px', fontSize: '10.5px', fontWeight: '700', backgroundColor: st.bg, color: st.color, whiteSpace: 'nowrap' }}>
                                              {rec.status || 'Pending'}
                                            </span>
                                          </div>
                                        ) : (
                                          <span style={{ color: '#94a3b8', fontWeight: '600' }}>—</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                  <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800', color: rowHasAny ? '#14245C' : '#94a3b8', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2' }}>
                                    {rowHasAny ? rowTotal.toLocaleString('en-IN') : '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff', fontWeight: '800' }}>
                              <td colSpan={2} style={{ padding: '11px 12px', textAlign: 'left' }}>Total</td>
                              {(() => {
                                let grandTotal = 0;
                                const cells = periods.map((p) => {
                                  let mSum = 0;
                                  let mHasAny = false;
                                  deptList.forEach((dept) => {
                                    const rec = dept.byPeriod[String(p.id)];
                                    if (rec && isInternalRowEntered(rec)) {
                                      const sc = Number(rec.total_scores || 0);
                                      if (sc > 0) {
                                        mSum += sc;
                                        mHasAny = true;
                                      }
                                    }
                                  });
                                  grandTotal += mSum;
                                  return (
                                    <td key={`int-tot-${p.id}`} style={{ padding: '11px 12px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                                      {mHasAny ? mSum.toLocaleString('en-IN') : '—'}
                                    </td>
                                  );
                                });
                                cells.push(
                                  <td key="int-grand-tot" style={{ padding: '11px 12px', textAlign: 'right', color: '#F5A524', backgroundColor: '#10183A', borderLeft: '1px solid rgba(255,255,255,0.15)' }}>
                                    {grandTotal > 0 ? grandTotal.toLocaleString('en-IN') : '—'}
                                  </td>
                                );
                                return cells;
                              })()}
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    );
                  })() : (
                    <>
                      {/* Department Summary Cards Row */}
                      {filterByDept(summaryData.internal_report).length > 0 && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                          {filterByDept(summaryData.internal_report).map((r, i) => {
                            const hasInt = isInternalRowEntered(r);
                            const st = hasInt ? getStatusStyle(r.status) : { bg: '#F3F5FA', color: '#64748b' };
                            const isDone = String(r.status || '').toLowerCase().includes('completed');
                            return (
                              <div
                                key={r.id || i}
                                style={{
                                  backgroundColor: '#F7F9FD',
                                  borderRadius: '14px',
                                  border: '1px solid #E1E6F2',
                                  borderTop: `4px solid ${!hasInt ? '#cbd5e1' : (isDone ? '#18A058' : '#E5A100')}`,
                                  padding: '14px 16px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '8px'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b' }}>SL {r.s_no || i + 1}</span>
                                  <span style={{ padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: '700', backgroundColor: st.bg, color: st.color }}>
                                    {hasInt ? (r.status || 'Pending') : '—'}
                                  </span>
                                </div>
                                <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#14245C' }}>{r.department}</div>
                                <div style={{ fontSize: '26px', fontWeight: '800', color: hasInt ? '#14245C' : '#94a3b8' }}>
                                  {Number(r.total_scores || 0) > 0 ? r.total_scores : '—'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                              <th style={{ padding: '10px 8px', width: '60px' }}>Sl.no</th>
                              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Department / function</th>
                              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Cycle / criteria</th>
                              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Status as on date</th>
                              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total scores</th>
                              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Remarks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filterByDept(summaryData.internal_report).length === 0 ? (
                              <tr><td colSpan={6} style={{ padding: '28px', textAlign: 'center', color: '#64748b' }}>No Internal Audit entries recorded for this period.</td></tr>
                            ) : filterByDept(summaryData.internal_report).map((r, i) => {
                              const hasInt = isInternalRowEntered(r);
                              const st = hasInt ? getStatusStyle(r.status) : { bg: '#F3F5FA', color: '#64748b' };
                              return (
                                <tr key={r.id || i} style={{ borderBottom: '1px solid #E1E6F2' }}>
                                  <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '700' }}>{r.s_no || i + 1}</td>
                                  <td style={{ padding: '9px 12px', fontWeight: '700', color: '#14245C' }}>{r.department}</td>
                                  <td style={{ padding: '9px 12px', color: '#475569' }}>Cycle {r.cycle_no || '—'} · {r.criteria || 'QMS - 9001:2015'}</td>
                                  <td style={{ padding: '9px 12px' }}>
                                    <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '700', backgroundColor: st.bg, color: st.color }}>
                                      {hasInt ? (r.status || 'Pending') : '—'}
                                    </span>
                                  </td>
                                  <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800', color: hasInt ? '#14245C' : '#94a3b8' }}>
                                    {Number(r.total_scores || 0) > 0 ? r.total_scores : '—'}
                                  </td>
                                  <td style={{ padding: '9px 12px', color: '#475569' }}>{r.remarks || '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Attachments, Master Sheet & Presentation Studio */}
      <DepartmentQuickLinksDock
        module="audit"
        activePeriod={isAllMonths ? 'all' : (activePeriodObj?.id || activePeriod)}
        activePeriodObj={activePeriodObj}
        periods={periods}
        currentUser={null}
        onRefresh={onRefreshAttachments}
      />

      {/* NC Details Drilldown Modal (Open / Closed + End date) */}
      {ncDetailModal && (() => {
        const periodLabelMap = new Map(periods.map((p) => [String(p.id), p.period_label || p.period_code || `Period ${p.id}`]));
        const scopedRows = filledNcs.filter((r) => {
          if (ncDetailModal.department && (String(r.department || '').trim() || 'Other') !== ncDetailModal.department) return false;
          if (ncDetailModal.periodId && String(r.period_id) !== String(ncDetailModal.periodId)) return false;
          return true;
        });
        const openCount = scopedRows.filter((r) => !isClosedNc(r.status)).length;
        const closedCount = scopedRows.filter((r) => isClosedNc(r.status)).length;
        const modalFilter = ncDetailModal.statusFilter || 'all';
        const visibleRows = scopedRows.filter((r) => {
          if (modalFilter === 'open') return !isClosedNc(r.status);
          if (modalFilter === 'closed') return isClosedNc(r.status);
          return true;
        });
        const headerDept = ncDetailModal.department || 'All Departments';
        const headerPeriod = ncDetailModal.periodLabel || 'All Months';

        return (
          <div
            onClick={() => setNcDetailModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1150,
              backgroundColor: 'rgba(15, 23, 42, 0.58)',
              backdropFilter: 'blur(3px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`NC Details for ${headerDept}`}
              style={{
                width: '100%',
                maxWidth: '1320px',
                maxHeight: '88vh',
                backgroundColor: '#ffffff',
                borderRadius: '18px',
                border: '1px solid #CBD5E1',
                boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              {/* Modal Top Bar */}
              <div style={{
                backgroundColor: '#14245C',
                color: '#ffffff',
                padding: '14px 20px',
                borderBottom: '3px solid #F5A524',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div>
                  <div style={{ fontSize: '15.5px', fontWeight: '900' }}>
                    NC Details · {headerDept} ({headerPeriod})
                  </div>
                  <div style={{ fontSize: '11.5px', fontWeight: '600', color: 'rgba(255,255,255,0.78)', marginTop: '2px' }}>
                    Showing {visibleRows.length} of {scopedRows.length} NC{scopedRows.length === 1 ? '' : 's'}
                    {modalFilter === 'closed' ? ' · Closed with End date' : modalFilter === 'open' ? ' · Open / In Progress' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNcDetailModal(null)}
                  aria-label="Close NC details"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    color: '#ffffff',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <X size={17} />
                </button>
              </div>

              {/* Filter Toggle Pills */}
              <div style={{
                padding: '12px 20px',
                backgroundColor: '#F7F9FD',
                borderBottom: '1px solid #E1E6F2',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap'
              }}>
                {[
                  { id: 'all', label: `All (${scopedRows.length})`, activeBg: '#14245C', activeColor: '#ffffff' },
                  { id: 'open', label: `Open (${openCount})`, activeBg: '#A32626', activeColor: '#ffffff' },
                  { id: 'closed', label: `Closed (${closedCount})`, activeBg: '#0F6B3A', activeColor: '#ffffff' }
                ].map((tab) => {
                  const isSel = modalFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setNcDetailModal((prev) => ({ ...prev, statusFilter: tab.id }))}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '9999px',
                        border: isSel ? `1px solid ${tab.activeBg}` : '1px solid #CBD5E1',
                        backgroundColor: isSel ? tab.activeBg : '#ffffff',
                        color: isSel ? tab.activeColor : '#334155',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Details Table */}
              <div style={{ overflow: 'auto', flex: 1 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '1080px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#1E293B', color: '#ffffff', position: 'sticky', top: 0, zIndex: 2 }}>
                      <th style={{ padding: '10px 8px', textAlign: 'center', width: '70px' }}>NC No</th>
                      <th style={{ padding: '10px 10px', textAlign: 'left', width: '85px' }}>Month</th>
                      <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '120px' }}>Department</th>
                      <th style={{ padding: '10px 10px', textAlign: 'center', width: '95px' }}>NC Date</th>
                      <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '240px' }}>NC Details</th>
                      <th style={{ padding: '10px 8px', textAlign: 'center', width: '80px' }}>Severity</th>
                      <th style={{ padding: '10px 10px', textAlign: 'left', width: '120px' }}>Responsible</th>
                      <th style={{ padding: '10px 10px', textAlign: 'left', minWidth: '200px' }}>Action Taken</th>
                      <th style={{ padding: '10px 10px', textAlign: 'center', width: '98px' }}>Target date</th>
                      <th style={{ padding: '10px 10px', textAlign: 'center', width: '105px' }}>Status</th>
                      <th style={{ padding: '10px 10px', textAlign: 'center', width: '112px' }}>End date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                          No {modalFilter === 'all' ? '' : `${modalFilter} `}NC records found for this selection.
                        </td>
                      </tr>
                    ) : visibleRows.map((r, idx) => {
                      const rowClosed = isClosedNc(r.status);
                      const st = getStatusStyle(r.status);
                      const monthLabel = periodLabelMap.get(String(r.period_id)) || '—';
                      return (
                        <tr key={r.id || `${r.period_id}-${r.nc_no}-${idx}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                          <td style={{ padding: '9px 8px', textAlign: 'center', fontWeight: '800', color: '#14245C' }}>{r.nc_no || idx + 1}</td>
                          <td style={{ padding: '9px 10px', fontWeight: '700', color: '#475569', whiteSpace: 'nowrap' }}>{monthLabel}</td>
                          <td style={{ padding: '9px 10px', fontWeight: '700', color: '#0F172A' }}>{r.department || '—'}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>{r.area || '—'}</td>
                          <td style={{ padding: '9px 10px', color: '#334155', lineHeight: 1.4 }}>{r.nc_description || '—'}</td>
                          <td style={{ padding: '9px 8px', textAlign: 'center' }}>
                            {r.severity === 'Major' ? 'High' : (r.severity === 'Minor' ? 'Low' : (r.severity || 'Low'))}
                          </td>
                          <td style={{ padding: '9px 10px' }}>{r.responsible_person || '—'}</td>
                          <td style={{ padding: '9px 10px', color: '#334155', lineHeight: 1.4 }}>{r.corrective_action || '—'}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>{r.target_date || '—'}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '800', backgroundColor: st.bg, color: st.color }}>
                              {r.status || 'Open'}
                            </span>
                          </td>
                          <td style={{ padding: '9px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            {rowClosed ? (
                              r.closed_date ? (
                                <span style={{ padding: '3px 9px', borderRadius: '8px', backgroundColor: '#E4F6EC', color: '#0F6B3A', fontSize: '11.5px', fontWeight: '800', border: '1px solid #A7F3D0' }}>
                                  {r.closed_date}
                                </span>
                              ) : (
                                <span style={{ fontSize: '11px', fontWeight: '600', color: '#B45309' }}>Not recorded</span>
                              )
                            ) : (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            )}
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
      })()}
    </div>
  );
}
