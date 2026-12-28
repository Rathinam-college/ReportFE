import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowUpRight, RefreshCw, Search
} from 'lucide-react';
import DepartmentQuickLinksDock from '../../../components/attachments/DepartmentQuickLinksDock';
import YearMonthFilter from '../../../components/common/YearMonthFilter';
import ModuleHeaderBadge from '../../../components/common/ModuleHeaderBadge';

const SERIES_COLORS = [
  '#14245C', '#2F4BB8', '#0FA3A3', '#18A058', '#E5A100',
  '#7A4DE0', '#E8590C', '#C2304F', '#5B6CC9', '#8A94B8'
];

const formatLakh = (val) => {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatCrore = (lakhVal) => {
  const num = Number(lakhVal || 0) / 100;
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatUnitValue = (lakhVal, { compact = false } = {}) => {
  const num = Number(lakhVal || 0);
  if (!Number.isFinite(num)) {
    const unit = compact ? 'L' : 'Lakh';
    return { numText: '0.00', unit, full: `₹0.00 ${unit}` };
  }
  if (Math.abs(num) >= 100) {
    const crText = (num / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return { numText: crText, unit: 'Cr', full: `₹${crText} Cr` };
  }
  const lText = num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const unit = compact ? 'L' : 'Lakh';
  return { numText: lText, unit, full: `₹${lText} ${unit}` };
};

const normalizePurchaseRowsToLakhs = (rows, valueKey, descFilter, team) => {
  if (team !== 'B' || !Array.isArray(rows) || rows.length === 0) return Array.isArray(rows) ? rows : [];
  const isMatch = (r) => {
    if (!descFilter) return true;
    return String(r?.description || '').trim().toLowerCase().replace(/\s+/g, ' ').includes(descFilter);
  };
  let maxVal = 0;
  rows.forEach((r) => {
    if (!isMatch(r)) return;
    const n = Number(String(r?.[valueKey] ?? '').replace(/,/g, ''));
    if (Number.isFinite(n)) maxVal = Math.max(maxVal, Math.abs(n));
  });
  if (maxVal < 1000) return rows;
  return rows.map((r) => {
    if (!isMatch(r)) return r;
    const raw = String(r?.[valueKey] ?? '').replace(/,/g, '');
    const n = parseFloat(raw);
    if (!Number.isFinite(n) || n === 0) return r;
    const scaled = Number((n / 100000).toFixed(2));
    return { ...r, [valueKey]: valueKey === 'po_value_lakh' ? scaled : String(scaled) };
  });
};

const normalizePurchaseAllRowsMap = (allMap, valueKey, descFilter, team) => {
  if (!allMap || typeof allMap !== 'object') return {};
  const out = {};
  Object.keys(allMap).forEach((pid) => {
    out[pid] = normalizePurchaseRowsToLakhs(allMap[pid], valueKey, descFilter, team);
  });
  return out;
};

const formatRupeesFromLakhs = (lakhVal) => {
  const num = Number(lakhVal || 0) * 100000;
  if (!Number.isFinite(num)) return '0';
  return Math.round(num).toLocaleString('en-IN');
};

const formatCount = (val) => {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('en-IN');
};

function SvgDonut({ segments, size = 148, radius = 54, strokeWidth = 16, centerTop, centerBottom, ariaLabel }) {
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.value) || 0), 0);
  let cumulative = 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={ariaLabel}
      style={{ flexShrink: 0 }}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#EDF0F8"
        strokeWidth={strokeWidth}
      />
      {total > 0 && segments.map((seg, idx) => {
        const val = Math.max(0, Number(seg.value) || 0);
        if (val <= 0) return null;
        const dashLen = (val / total) * circumference;
        const dashOffset = -(cumulative / total) * circumference;
        cumulative += val;
        return (
          <circle
            key={seg.label || idx}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${dashLen} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap={segments.length === 1 ? 'round' : 'butt'}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
      })}
      {centerTop && (
        <text
          x={size / 2}
          y={centerBottom ? size / 2 - 2 : size / 2 + 6}
          textAnchor="middle"
          fill="#10183A"
          fontSize="20"
          fontWeight="800"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          {centerTop}
        </text>
      )}
      {centerBottom && (
        <text
          x={size / 2}
          y={size / 2 + 16}
          textAnchor="middle"
          fill="#5A6590"
          fontSize="11"
          fontWeight="700"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          {centerBottom}
        </text>
      )}
    </svg>
  );
}

export default function PurchaseOperationsDashboard({
  periods = [],
  activePeriod,
  setActivePeriod,
  onOpenDataEntry,
  onRefreshAttachments
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'table'
  const [teamFilter, setTeamFilter] = useState('all'); // 'all' | 'A' | 'B'
  const [rankMetric, setRankMetric] = useState('value'); // 'value' | 'count'
  const [activeTableTab, setActiveTableTab] = useState('summary1'); // 'summary1' | 'summary2'
  const [summaryRows, setSummaryRows] = useState([]);
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [previousRows, setPreviousRows] = useState([]);
  const [summary2Rows, setSummary2Rows] = useState([]);
  const [previousSummary2Rows, setPreviousSummary2Rows] = useState([]);
  const [allSummary1Rows, setAllSummary1Rows] = useState({});
  const [allSummary2Rows, setAllSummary2Rows] = useState({});
  const [apiPeriods, setApiPeriods] = useState([]);
  const [resolvedPeriodLabel, setResolvedPeriodLabel] = useState('');
  const [loading, setLoading] = useState(false);

  const matrixPeriods = apiPeriods.length > 0 ? apiPeriods : periods;
  const activePeriodObj = matrixPeriods.find(p => String(p.id) === String(activePeriod)) || null;
  const isAllMonths = !activePeriod || activePeriod === 'all';
  const hasKnownPurchasePeriod = !isAllMonths && apiPeriods.some(p => String(p.id) === String(activePeriod));

  const fetchSummary1 = useCallback(async () => {
    setLoading(true);
    try {
      const qs1 = hasKnownPurchasePeriod
        ? `?period_id=${Number(activePeriod)}&page_no=1&team=${teamFilter}&unit=lakh`
        : `?page_no=1&team=${teamFilter}&unit=lakh`;
      const qs2 = hasKnownPurchasePeriod
        ? `?period_id=${Number(activePeriod)}&team=${teamFilter}&unit=lakh`
        : `?team=${teamFilter}&unit=lakh`;
      const [res1, res2] = await Promise.all([
        fetch(`/api/purchase/summary1${qs1}`),
        fetch(`/api/purchase/summary2${qs2}`)
      ]);
      if (res1.ok) {
        const data = await res1.json();
        const serverPeriods = Array.isArray(data.periods) ? data.periods : [];
        if (serverPeriods.length > 0) setApiPeriods(serverPeriods);

        const targetId = (!isAllMonths && serverPeriods.some(p => String(p.id) === String(activePeriod)))
          ? String(activePeriod)
          : (data.period_id ? String(data.period_id) : '');

        if (!isAllMonths && activePeriod && serverPeriods.length > 0 && !serverPeriods.some(p => String(p.id) === String(activePeriod)) && data.period_id) {
          setActivePeriod?.(String(data.period_id));
        }

        const all1Raw = data.all_rows && typeof data.all_rows === 'object' ? data.all_rows : {};
        const all1 = normalizePurchaseAllRowsMap(all1Raw, 'qty_value', 'po released value', teamFilter);
        if (Object.keys(all1).length > 0) setAllSummary1Rows(all1);

        const resolvedRows1 = (!hasKnownPurchasePeriod && targetId && Array.isArray(all1[targetId]))
          ? all1[targetId]
          : normalizePurchaseRowsToLakhs(Array.isArray(data.rows) ? data.rows : [], 'qty_value', 'po released value', teamFilter);
        setSummaryRows(resolvedRows1);

        if (targetId && serverPeriods.length > 0 && Object.keys(all1).length > 0 && targetId !== String(data.period_id)) {
          const idx = serverPeriods.findIndex(p => String(p.id) === targetId);
          const prevP = idx > 0 ? serverPeriods[idx - 1] : null;
          setPreviousPeriod(prevP || null);
          setPreviousRows(prevP && Array.isArray(all1[String(prevP.id)]) ? all1[String(prevP.id)] : []);
        } else {
          setPreviousPeriod(data.previous_period || null);
          setPreviousRows(normalizePurchaseRowsToLakhs(Array.isArray(data.previous_rows) ? data.previous_rows : [], 'qty_value', 'po released value', teamFilter));
        }

        const matched = (serverPeriods.length > 0 ? serverPeriods : periods).find(p => String(p.id) === targetId);
        setResolvedPeriodLabel(matched?.period_label || activePeriodObj?.period_label || '');
      }
      if (res2.ok) {
        const data2 = await res2.json();
        const serverPeriods2 = Array.isArray(data2.periods) ? data2.periods : apiPeriods;
        const targetId2 = (!isAllMonths && serverPeriods2.some(p => String(p.id) === String(activePeriod)))
          ? String(activePeriod)
          : (data2.period_id ? String(data2.period_id) : '');
        const all2Raw = data2.all_rows && typeof data2.all_rows === 'object' ? data2.all_rows : {};
        const all2 = normalizePurchaseAllRowsMap(all2Raw, 'po_value_lakh', null, teamFilter);
        if (Object.keys(all2).length > 0) setAllSummary2Rows(all2);

        const resolvedRows2 = (!hasKnownPurchasePeriod && targetId2 && Array.isArray(all2[targetId2]))
          ? all2[targetId2]
          : normalizePurchaseRowsToLakhs(Array.isArray(data2.rows) ? data2.rows : [], 'po_value_lakh', null, teamFilter);
        setSummary2Rows(resolvedRows2);

        if (targetId2 && serverPeriods2.length > 0 && Object.keys(all2).length > 0 && targetId2 !== String(data2.period_id)) {
          const idx = serverPeriods2.findIndex(p => String(p.id) === targetId2);
          const prevP = idx > 0 ? serverPeriods2[idx - 1] : null;
          setPreviousSummary2Rows(prevP && Array.isArray(all2[String(prevP.id)]) ? all2[String(prevP.id)] : []);
        } else {
          setPreviousSummary2Rows(normalizePurchaseRowsToLakhs(Array.isArray(data2.previous_rows) ? data2.previous_rows : [], 'po_value_lakh', null, teamFilter));
        }
      }
    } catch (err) {
      console.warn('Purchase Summary load notice:', err);
    } finally {
      setLoading(false);
    }
  }, [activePeriod, isAllMonths, hasKnownPurchasePeriod, teamFilter, periods, apiPeriods, activePeriodObj, setActivePeriod]);

  useEffect(() => {
    fetchSummary1();
  }, [fetchSummary1]);

  const chartSummaryRows = isAllMonths
    ? (() => {
        const aggregated = new Map();
        Object.values(allSummary1Rows || {}).forEach((mRows) => {
          (mRows || []).forEach((mr) => {
            const key = String(mr.description || '').trim().toLowerCase().replace(/\s+/g, ' ');
            if (!key) return;
            const parsed = parseFloat(mr?.qty_value);
            const numericVal = Number.isNaN(parsed) ? 0 : parsed;
            if (!aggregated.has(key)) {
              aggregated.set(key, { ...mr, qty_value: numericVal });
            } else {
              const prev = aggregated.get(key);
              prev.qty_value = prev.qty_value + numericVal;
              if (!prev.remarks && mr.remarks) prev.remarks = mr.remarks;
            }
          });
        });
        return Array.from(aggregated.values()).map((r) => ({
          ...r,
          qty_value: String(Number.isInteger(r.qty_value) ? r.qty_value : Number(r.qty_value.toFixed(2)))
        }));
      })()
    : summaryRows;

  const chartSummary2Rows = isAllMonths
    ? (() => {
        const aggregated = new Map();
        Object.values(allSummary2Rows || {}).forEach((mRows) => {
          (mRows || []).forEach((mr) => {
            const key = String(mr.department || '').trim().toLowerCase().replace(/\s+/g, ' ');
            if (!key) return;
            const cnt = Number(mr?.po_count || 0);
            const val = Number(mr?.po_value_lakh || 0);
            if (!aggregated.has(key)) {
              aggregated.set(key, { ...mr, po_count: cnt, po_value_lakh: val });
            } else {
              const prev = aggregated.get(key);
              prev.po_count = prev.po_count + cnt;
              prev.po_value_lakh = Number((prev.po_value_lakh + val).toFixed(2));
            }
          });
        });
        return Array.from(aggregated.values());
      })()
    : summary2Rows;

  const tableSourceRows1 = isAllMonths && chartSummaryRows.length > 0 ? chartSummaryRows : summaryRows;
  const tableSourceRows2 = isAllMonths && chartSummary2Rows.length > 0 ? chartSummary2Rows : summary2Rows;

  const filteredRows = tableSourceRows1.filter((r) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.description || '').toLowerCase().includes(q) ||
      String(r.uom || '').toLowerCase().includes(q) ||
      String(r.remarks || '').toLowerCase().includes(q) ||
      String(r.s_no || '').toLowerCase().includes(q)
    );
  });

  const filteredSummary2Rows = tableSourceRows2.filter((r) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.department || '').toLowerCase().includes(q) ||
      String(r.sl || '').toLowerCase().includes(q)
    );
  });

  const summary2TotalCount = filteredSummary2Rows.reduce((acc, r) => acc + (Number(r.po_count) || 0), 0);
  const summary2TotalVal = filteredSummary2Rows.reduce((acc, r) => acc + (Number(r.po_value_lakh) || 0), 0);

  const getPrevVal = (row, idx) => {
    if (!previousRows || previousRows.length === 0) return null;
    const descNorm = String(row.description || '').trim().toLowerCase();
    const match = descNorm
      ? previousRows.find(pr => String(pr.description || '').trim().toLowerCase() === descNorm)
      : null;
    return (match || previousRows[idx])?.qty_value ?? null;
  };

  const getPrevS2 = (row, idx) => {
    if (!previousSummary2Rows || previousSummary2Rows.length === 0) return null;
    const deptNorm = String(row.department || '').trim().toLowerCase();
    const match = deptNorm
      ? previousSummary2Rows.find(pr => String(pr.department || '').trim().toLowerCase() === deptNorm)
      : null;
    return match || previousSummary2Rows[idx] || null;
  };

  const getS1Metric = (list, descSubstr) => {
    const targetNorm = String(descSubstr || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const matches = (list || []).filter((r) =>
      String(r.description || '').trim().toLowerCase().replace(/\s+/g, ' ').includes(targetNorm)
    );
    const nonEmpty = matches.filter((r) => String(r?.qty_value ?? '').trim() !== '');
    const pool = nonEmpty.length > 0 ? nonEmpty : matches;
    const found = pool.length > 0 ? pool[pool.length - 1] : null;
    return {
      val: found ? (parseFloat(found.qty_value) || 0) : 0,
      raw: found?.qty_value ?? '0',
      remarks: found?.remarks || ''
    };
  };

  const chartSummary2TotalVal = chartSummary2Rows.reduce((acc, r) => acc + (Number(r.po_value_lakh) || 0), 0);

  const prReceived = getS1Metric(chartSummaryRows, 'no. of pr received');
  const prClosed = getS1Metric(chartSummaryRows, 'no. of pr closed');
  const prPendingMetric = getS1Metric(chartSummaryRows, 'no. of pr pending');
  const prPendingRemark = isAllMonths ? `${matrixPeriods.length} months total` : prPendingMetric.remarks;
  const prPendingVal = (prReceived.val > 0 || prClosed.val > 0) ? (prReceived.val - prClosed.val) : prPendingMetric.val;
  const prClosurePct = prReceived.val > 0 ? Math.round((prClosed.val / prReceived.val) * 1000) / 10 : 0;
  const poReleased = getS1Metric(chartSummaryRows, "no. of po's released");
  const supplyPendingPo = getS1Metric(chartSummaryRows, 'supply pending po');
  const waitingApprovalPo = getS1Metric(chartSummaryRows, 'waiting for approval po');
  const poReleasedValue = getS1Metric(chartSummaryRows, 'po released value');

  // Previous month PR flow values (read from existing previousRows; hidden/zero in All months)
  const prevPrReceived = isAllMonths ? 0 : getS1Metric(previousRows, 'no. of pr received').val;
  const prevPrClosed = isAllMonths ? 0 : getS1Metric(previousRows, 'no. of pr closed').val;
  const prevPrPending = prevPrReceived - prevPrClosed;

  // PO Status Mix (display-only subtraction of existing values)
  const poOnTrack = Math.max(0, poReleased.val - supplyPendingPo.val - waitingApprovalPo.val);

  // Active departments & ranking (respects PO value / PO count switch)
  const activeDepartments = [...chartSummary2Rows]
    .filter((r) => Number(r.po_count || 0) > 0 || Number(r.po_value_lakh || 0) > 0)
    .sort((a, b) =>
      rankMetric === 'value'
        ? Number(b.po_value_lakh || 0) - Number(a.po_value_lakh || 0)
        : Number(b.po_count || 0) - Number(a.po_count || 0)
    );

  const top10Departments = activeDepartments.slice(0, 10);
  const maxRankMetric = top10Departments.length > 0
    ? Math.max(
        ...top10Departments.map((d) =>
          rankMetric === 'value' ? Number(d.po_value_lakh || 0) : Number(d.po_count || 0)
        ),
        1
      )
    : 1;

  // Top 5 PO value share + Other departments
  const byValueDesc = [...chartSummary2Rows]
    .filter((r) => Number(r.po_value_lakh || 0) > 0)
    .sort((a, b) => Number(b.po_value_lakh || 0) - Number(a.po_value_lakh || 0));
  const totalDeptValAll = byValueDesc.reduce((acc, d) => acc + Number(d.po_value_lakh || 0), 0);
  const top5Share = byValueDesc.slice(0, 5);
  const otherShareVal = byValueDesc.slice(5).reduce((acc, d) => acc + Number(d.po_value_lakh || 0), 0);
  const shareSegments = [
    ...top5Share.map((d, i) => ({
      label: d.department,
      value: Number(d.po_value_lakh || 0),
      pct: totalDeptValAll > 0 ? Math.round((Number(d.po_value_lakh || 0) / totalDeptValAll) * 1000) / 10 : 0,
      color: SERIES_COLORS[i]
    })),
    ...(otherShareVal > 0 ? [{
      label: 'Other departments',
      value: otherShareVal,
      pct: totalDeptValAll > 0 ? Math.round((otherShareVal / totalDeptValAll) * 1000) / 10 : 0,
      color: '#8A94B8'
    }] : [])
  ];

  const isEmptyMonth = !loading && (
    isAllMonths
      ? (chartSummaryRows.length === 0 && chartSummary2Rows.length === 0)
      : (summaryRows.length === 0 && summary2Rows.length === 0)
  );

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '20px',
      width: '100%',
      backgroundColor: '#F3F5FA',
      padding: '4px 0 24px 0',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      color: '#10183A'
    }}>
      {/* STICKY TOP BAR — ALL FILTERS LIVE HERE */}
      <div
        className="sticky-dashboard-master-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 80,
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          border: '1px solid #E1E6F2',
          padding: '16px 22px',
          boxShadow: '0 4px 18px rgba(20, 36, 92, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        {/* Row 1: Title + Search + Segmented Metric Switch + Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ModuleHeaderBadge module="purchase" title="Purchase & Procurement Operations" />
            <div>
              <h1 style={{ fontSize: '19px', fontWeight: '800', color: '#14245C', margin: 0, letterSpacing: '-0.02em' }}>
                Purchase Operations · {viewMode === 'chart' ? 'Chart view' : 'Table view'}
              </h1>
              <p style={{ fontSize: '12.5px', color: '#5A6590', margin: '2px 0 0 0', fontWeight: '600' }}>
                {isAllMonths
                  ? `All months (${matrixPeriods.length} months total)`
                  : `${activePeriodObj?.period_label || resolvedPeriodLabel || 'Selected month'}${previousPeriod ? ` · Compared with ${previousPeriod.period_label}` : ''}`}
                {' · '}
                <strong style={{ color: '#14245C' }}>
                  {teamFilter === 'all' ? 'Combined Total (Team A + Team B)' : `Team ${teamFilter} Only`}
                </strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Department search (240px) */}
            <div className="responsive-search-wrap" style={{ position: 'relative', width: '240px' }}>
              <Search size={14} color="#5A6590" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search department or metric..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search department or metric"
                style={{
                  width: '100%',
                  minHeight: '40px',
                  padding: '8px 12px 8px 34px',
                  borderRadius: '10px',
                  border: '1px solid #E1E6F2',
                  backgroundColor: '#F3F5FA',
                  color: '#10183A',
                  fontSize: '12.5px',
                  fontWeight: '600',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Segmented switch: Chart | Table */}
            <div
              role="group"
              aria-label="Dashboard view mode"
              style={{
                display: 'inline-flex',
                backgroundColor: '#F3F5FA',
                border: '1px solid #E1E6F2',
                borderRadius: '10px',
                padding: '3px',
                gap: '3px'
              }}
            >
              {[
                { id: 'chart', label: 'Chart' },
                { id: 'table', label: 'Tables' }
              ].map((opt) => {
                const active = viewMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setViewMode(opt.id)}
                    style={{
                      minHeight: '34px',
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: active ? '#14245C' : 'transparent',
                      color: active ? '#FFFFFF' : '#5A6590',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => { fetchSummary1(); onRefreshAttachments?.(); }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '40px',
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: '700',
                backgroundColor: '#FFFFFF',
                color: '#14245C',
                border: '1px solid #E1E6F2',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '40px',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: '800',
                backgroundColor: '#F5A524',
                color: '#14245C',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              <span>Open data entry</span>
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>

        {/* Row 2: TEAM & MONTH chips */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          borderTop: '1px solid #EDF0F8',
          paddingTop: '12px'
        }}>
          <YearMonthFilter
            periods={matrixPeriods}
            activePeriod={activePeriod}
            setActivePeriod={setActivePeriod}
            allLabel="All months"
          />

          <div
            role="group"
            aria-label="Purchase team filter"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#F3F5FA',
              border: '1px solid #E1E6F2',
              borderRadius: '10px',
              padding: '3px'
            }}
          >
            {[
              { id: 'all', label: 'Total (A + B)' },
              { id: 'A', label: 'Team A', subtitle: 'Sivakumar' },
              { id: 'B', label: 'Team B', subtitle: 'Sathishkumar' }
            ].map((t) => {
              const isT = teamFilter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTeamFilter(t.id)}
                  style={{
                    minHeight: '40px',
                    padding: '4px 12px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: isT ? (t.id === 'all' ? '#047857' : '#14245C') : 'transparent',
                    color: isT ? '#FFFFFF' : '#5A6590',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '1px',
                    lineHeight: 1.15,
                    whiteSpace: 'nowrap'
                  }}
                >
                  {t.label}
                  {t.subtitle && (
                    <span style={{ fontSize: '9px', fontWeight: '600', opacity: 0.85 }}>
                      {t.subtitle}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* EMPTY STATE */}
      {isEmptyMonth ? (
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          border: '2px dashed #E1E6F2',
          padding: '44px 24px',
          textAlign: 'center'
        }}>
          <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#14245C', margin: '0 0 6px 0' }}>
            No Purchase entries recorded for this month
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6590', margin: '0 0 16px 0' }}>
            Open Data Entry to add Summary 1 and Summary 2 records for the selected month.
          </p>
          <button
            type="button"
            onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
            style={{
              minHeight: '40px',
              padding: '8px 18px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#14245C',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: '800',
              cursor: 'pointer'
            }}
          >
            Open Data Entry
          </button>
        </div>
      ) : (
        <>
          {viewMode === 'chart' && (
          <>
          {/* ROW 1 · HERO (3 wrapping cards) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
            {/* Card 1: PO RELEASED VALUE */}
            <div style={{
              flex: '1 1 300px',
              backgroundColor: '#14245C',
              color: '#FFFFFF',
              borderRadius: '18px',
              padding: '22px',
              border: '1px solid #14245C',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px'
            }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.08em', color: '#CBD5E1', textTransform: 'uppercase' }}>
                  PO RELEASED VALUE
                </div>
                <div className="hero-big-num-xl" style={{ fontSize: '44px', fontWeight: '800', color: '#F5A524', lineHeight: 1.1, marginTop: '8px', letterSpacing: '-0.02em' }}>
                  {(() => {
                    const heroValLakh = poReleasedValue.val || chartSummary2TotalVal;
                    const primary = formatUnitValue(heroValLakh);
                    return (
                      <>
                        ₹{primary.numText} <span style={{ fontSize: '18px', fontWeight: '700' }}>{primary.unit}</span>
                      </>
                    );
                  })()}
                </div>
                <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '4px', fontWeight: '700' }}>
                  {(() => {
                    const heroValLakh = poReleasedValue.val || chartSummary2TotalVal;
                    return heroValLakh >= 100
                      ? `₹${formatLakh(heroValLakh)} Lakh · ₹${formatRupeesFromLakhs(heroValLakh)}`
                      : `₹${formatCrore(heroValLakh)} Cr · ₹${formatRupeesFromLakhs(heroValLakh)}`;
                  })()}
                </div>
                <p style={{ fontSize: '12.5px', color: '#E2E8F0', margin: '8px 0 0 0', fontWeight: '600' }}>
                  Across {formatCount(poReleased.val)} purchase orders from {activeDepartments.length} active departments
                </p>
              </div>
            </div>

            {/* Card 2: PR CLOSURE RATE */}
            <div style={{
              flex: '1 1 280px',
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              padding: '20px 22px',
              border: '1px solid #E1E6F2',
              display: 'flex',
              alignItems: 'center',
              gap: '18px'
            }}>
              <SvgDonut
                size={136}
                radius={54}
                strokeWidth={16}
                centerTop={`${prClosurePct}%`}
                centerBottom="Closed"
                ariaLabel={`PR closure rate ${prClosurePct} percent, ${prClosed.val} closed of ${prReceived.val} received`}
                segments={[
                  { label: 'Closed', value: prClosed.val, color: '#2F4BB8' },
                  { label: 'Pending', value: Math.max(0, prPendingVal), color: '#EDF0F8' }
                ]}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.08em', color: '#5A6590', textTransform: 'uppercase' }}>
                  PR CLOSURE RATE
                </div>
                <div style={{ fontSize: '14px', fontWeight: '800', color: '#10183A' }}>
                  {formatCount(prClosed.val)} closed of {formatCount(prReceived.val)} received
                </div>
                <span style={{
                  display: 'inline-block',
                  width: 'fit-content',
                  fontSize: '12px',
                  fontWeight: '700',
                  padding: '5px 11px',
                  borderRadius: '9999px',
                  backgroundColor: '#FFF1DD',
                  color: '#8A4A00'
                }}>
                  {formatCount(prPendingVal)} pending{prPendingRemark ? ` · ${prPendingRemark}` : ''}
                </span>
              </div>
            </div>

            {/* Card 3: PO STATUS MIX */}
            <div style={{
              flex: '1 1 300px',
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              padding: '20px 22px',
              border: '1px solid #E1E6F2',
              display: 'flex',
              alignItems: 'center',
              gap: '18px'
            }}>
              <SvgDonut
                size={136}
                radius={54}
                strokeWidth={16}
                centerTop={formatCount(poReleased.val)}
                centerBottom="POs"
                ariaLabel={`PO status mix: ${poOnTrack} released and on track, ${supplyPendingPo.val} supply pending, ${waitingApprovalPo.val} waiting for approval`}
                segments={[
                  { label: 'Released and on track', value: poOnTrack, color: '#18A058' },
                  { label: 'Supply pending', value: supplyPendingPo.val, color: '#E5A100' },
                  { label: 'Waiting for approval', value: waitingApprovalPo.val, color: '#2F4BB8' }
                ]}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.08em', color: '#5A6590', textTransform: 'uppercase' }}>
                  PO STATUS MIX
                </div>
                {[
                  { label: 'Released and on track', count: poOnTrack, color: '#18A058' },
                  { label: 'Supply pending', count: supplyPendingPo.val, color: '#E5A100' },
                  { label: 'Waiting for approval', count: waitingApprovalPo.val, color: '#2F4BB8' }
                ].map((item) => (
                  <div key={item.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12.5px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: '600', color: '#10183A' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '9999px', backgroundColor: item.color, flexShrink: 0 }} />
                      {item.label}
                    </span>
                    <strong style={{ fontWeight: '800', color: '#10183A' }}>{formatCount(item.count)}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ROW 2 · FLOW AND SHARE (2 cards) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
            {/* PR flow, this month vs last month */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              padding: '20px 22px',
              border: '1px solid #E1E6F2',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div>
                <h2 style={{ fontSize: '15px', fontWeight: '800', color: '#10183A', margin: 0 }}>
                  PR flow, this month vs last month
                </h2>
                <p style={{ fontSize: '12px', color: '#5A6590', margin: '3px 0 0 0', fontWeight: '600' }}>
                  Bars scaled to PRs received {previousPeriod ? `(comparing with ${previousPeriod.period_label})` : ''}
                </p>
              </div>
              {(() => {
                const scaleMax = Math.max(prReceived.val, prevPrReceived, 1);
                const flowRows = [
                  { label: 'PRs received', curr: prReceived.val, prev: prevPrReceived, color: '#2F4BB8' },
                  { label: 'PRs closed', curr: prClosed.val, prev: prevPrClosed, color: '#18A058' },
                  { label: 'PR pending', curr: Math.max(0, prPendingVal), prev: Math.max(0, prevPrPending), color: '#E5A100' }
                ];
                return flowRows.map((fr) => {
                  const currPct = fr.curr > 0 ? Math.max(3, Math.round((fr.curr / scaleMax) * 100)) : 0;
                  const prevPct = fr.prev > 0 ? Math.max(3, Math.round((fr.prev / scaleMax) * 100)) : 0;
                  return (
                    <div key={fr.label} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                        <span style={{ fontWeight: '700', color: '#10183A' }}>{fr.label}</span>
                        <strong style={{ fontWeight: '800', color: '#10183A' }}>{formatCount(fr.curr)}</strong>
                      </div>
                      <div style={{ height: '14px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                        <div style={{ width: `${currPct}%`, height: '100%', borderRadius: '9999px', backgroundColor: fr.color }} />
                      </div>
                      <div style={{ height: '6px', borderRadius: '9999px', backgroundColor: '#F3F5FA', overflow: 'hidden' }}>
                        <div style={{ width: `${prevPct}%`, height: '100%', borderRadius: '9999px', backgroundColor: '#8A94B8' }} />
                      </div>
                      <div style={{ fontSize: '11px', fontWeight: '600', color: '#5A6590' }}>
                        Last month {previousPeriod ? formatCount(fr.prev) : '—'}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Share of PO value, top 5 departments */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              padding: '20px 22px',
              border: '1px solid #E1E6F2',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div>
                <h2 style={{ fontSize: '15px', fontWeight: '800', color: '#10183A', margin: 0 }}>
                  Share of PO value, top 5 departments
                </h2>
                <p style={{ fontSize: '12px', color: '#5A6590', margin: '3px 0 0 0', fontWeight: '600' }}>
                  Distribution across {totalDeptValAll >= 100 ? `${formatUnitValue(totalDeptValAll).full} (₹${formatLakh(totalDeptValAll)} Lakh)` : `₹${formatLakh(totalDeptValAll)} Lakh`} total PO value
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                {(() => {
                  const donutCenter = formatUnitValue(totalDeptValAll);
                  return (
                    <SvgDonut
                      size={156}
                      radius={54}
                      strokeWidth={16}
                      centerTop={`₹${donutCenter.numText}`}
                      centerBottom={donutCenter.unit}
                      ariaLabel="Share of PO value across top 5 departments and other departments"
                      segments={shareSegments}
                    />
                  );
                })()}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '190px' }}>
                  {shareSegments.length === 0 ? (
                    <span style={{ fontSize: '12.5px', color: '#5A6590' }}>No active department PO values</span>
                  ) : shareSegments.map((seg) => (
                    <div key={seg.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', fontSize: '12.5px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: '700', color: '#10183A', minWidth: 0 }}>
                        <span style={{ width: '9px', height: '9px', borderRadius: '9999px', backgroundColor: seg.color, flexShrink: 0 }} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{seg.label}</span>
                      </span>
                      <span style={{ fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>
                        {seg.pct}% <span style={{ color: '#5A6590', fontWeight: '600' }}>({formatUnitValue(seg.value, { compact: true }).full})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ROW 3 · DEPARTMENT RANKING (full width vertical column chart) */}
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            padding: '20px 22px',
            border: '1px solid #E1E6F2',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h2 style={{ fontSize: '15.5px', fontWeight: '800', color: '#10183A', margin: 0 }}>
                  Department ranking
                </h2>
                <p style={{ fontSize: '12px', color: '#5A6590', margin: '2px 0 0 0', fontWeight: '600' }}>
                  Top 10 departments by {rankMetric === 'value' ? 'PO value (INR Lakh)' : 'PO count'}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div
                  role="group"
                  aria-label="Rank departments by"
                  style={{
                    display: 'inline-flex',
                    backgroundColor: '#F3F5FA',
                    border: '1px solid #E1E6F2',
                    borderRadius: '10px',
                    padding: '3px',
                    gap: '3px'
                  }}
                >
                  {[
                    { id: 'value', label: 'PO value' },
                    { id: 'count', label: 'PO count' }
                  ].map((opt) => {
                    const active = rankMetric === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRankMetric(opt.id)}
                        style={{
                          minHeight: '34px',
                          padding: '6px 13px',
                          borderRadius: '8px',
                          border: 'none',
                          backgroundColor: active ? '#14245C' : 'transparent',
                          color: active ? '#FFFFFF' : '#5A6590',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{
                  fontSize: '12px',
                  fontWeight: '800',
                  padding: '5px 12px',
                  borderRadius: '9999px',
                  backgroundColor: '#EAF0FF',
                  color: '#2F4BB8'
                }}>
                  {activeDepartments.length} active of {chartSummary2Rows.length}
                </span>
              </div>
            </div>

            {top10Departments.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: '#5A6590', fontSize: '13px' }}>
                No active departments for this month.
              </div>
            ) : (
              <div style={{ overflowX: 'auto', paddingBottom: '4px' }}>
                <div
                  role="img"
                  aria-label={`Top 10 departments column chart ranked by ${rankMetric === 'value' ? 'PO value in Lakh' : 'PO count'}`}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-around',
                    gap: '14px',
                    minWidth: '640px',
                    height: '240px',
                    paddingTop: '24px',
                    borderBottom: '2px solid #E1E6F2'
                  }}
                >
                  {top10Departments.map((dept, i) => {
                    const metricVal = rankMetric === 'value' ? Number(dept.po_value_lakh || 0) : Number(dept.po_count || 0);
                    const barHeight = Math.max(10, Math.round((metricVal / maxRankMetric) * 165));
                    const barColor = SERIES_COLORS[i % SERIES_COLORS.length];
                    return (
                      <div
                        key={dept.id || dept.department || i}
                        style={{
                          flex: '1 1 0',
                          maxWidth: '92px',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#10183A', whiteSpace: 'nowrap' }}>
                          {rankMetric === 'value' ? formatUnitValue(metricVal, { compact: true }).full : formatCount(metricVal)}
                        </span>
                        <div
                          title={`${dept.department}: ${dept.po_count} PO · ${formatUnitValue(dept.po_value_lakh).full}`}
                          style={{
                            width: '100%',
                            maxWidth: '54px',
                            height: `${barHeight}px`,
                            backgroundColor: barColor,
                            borderRadius: '8px 8px 0 0'
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  gap: '14px',
                  minWidth: '640px',
                  paddingTop: '10px'
                }}>
                  {top10Departments.map((dept, i) => (
                    <div
                      key={`lbl-${dept.id || i}`}
                      title={dept.department}
                      style={{
                        flex: '1 1 0',
                        maxWidth: '92px',
                        textAlign: 'center',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        color: '#5A6590',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {dept.department}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          </>
          )}

          {/* TABS (Summary 1 | Summary 2) — Table View */}
          {viewMode === 'table' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {[
                { id: 'summary1', label: 'PR and PO metrics' },
                { id: 'summary2', label: 'All departments' }
              ].map((t) => {
                const isSel = activeTableTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTableTab(t.id)}
                    style={{
                      minHeight: '40px',
                      padding: '8px 18px',
                      borderRadius: '10px',
                      border: isSel ? '1px solid #14245C' : '1px solid #E1E6F2',
                      backgroundColor: isSel ? '#14245C' : '#FFFFFF',
                      color: isSel ? '#FFFFFF' : '#10183A',
                      fontSize: '13px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Summary 1 Table */}
            {activeTableTab === 'summary1' && (
              <div style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E1E6F2',
                overflow: 'hidden'
              }}>
                <div style={{ overflowX: 'auto' }}>
                  {isAllMonths && matrixPeriods.length > 0 ? (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '820px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '65px', fontWeight: '800' }}>S.No</th>
                          <th style={{ padding: '12px 14px', textAlign: 'left', minWidth: '240px', fontWeight: '800' }}>Description</th>
                          <th style={{ padding: '12px 10px', textAlign: 'center', width: '75px', fontWeight: '800' }}>UOM</th>
                          {matrixPeriods.map((mp, mIdx) => {
                            const isLatest = mIdx === matrixPeriods.length - 1;
                            return (
                              <th
                                key={mp.id}
                                onClick={() => setActivePeriod(String(mp.id))}
                                style={{
                                  padding: '10px 14px',
                                  textAlign: 'center',
                                  minWidth: '105px',
                                  fontWeight: '800',
                                  backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                  borderLeft: '1px solid rgba(255,255,255,0.1)',
                                  borderBottom: isLatest ? '2px solid #3B82F6' : 'none',
                                  cursor: 'pointer'
                                }}
                                title={`Click to view ${mp.period_label}`}
                              >
                                <div>{mp.period_label}</div>
                                {isLatest && (
                                  <span style={{
                                    display: 'inline-block',
                                    marginTop: '3px',
                                    padding: '1px 7px',
                                    borderRadius: '4px',
                                    backgroundColor: '#3B82F6',
                                    color: '#FFFFFF',
                                    fontSize: '9.5px',
                                    fontWeight: '800',
                                    letterSpacing: '0.05em'
                                  }}>
                                    ACTIVE
                                  </span>
                                )}
                              </th>
                            );
                          })}
                          <th style={{ padding: '12px 14px', textAlign: 'center', minWidth: '110px', fontWeight: '800', backgroundColor: '#10183A', color: '#F5A524' }}>
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRows.map((row, idx) => {
                          const isPrPending = String(row.description || '').trim().toLowerCase() === 'no. of pr pending';
                          let rowTotal = 0;
                          return (
                            <tr
                              key={row.id || idx}
                              style={{
                                borderBottom: '1px solid #E1E6F2',
                                backgroundColor: isPrPending ? '#EAF0FF' : (idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC')
                              }}
                            >
                              <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.s_no || idx + 1}
                              </td>
                              <td style={{ padding: '10px 14px', fontWeight: '700', color: '#10183A' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <span>{row.description}</span>
                                  {isPrPending && (
                                    <span style={{ fontSize: '10.5px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px', backgroundColor: '#EFE9FB', color: '#5B34B5' }}>
                                      fx
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ padding: '10px 10px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.uom || '—'}
                              </td>
                              {matrixPeriods.map((mp, mIdx) => {
                                const mRows = allSummary1Rows[String(mp.id)] || [];
                                const match = mRows.find((mr) => String(mr.description || '').trim().toLowerCase() === String(row.description || '').trim().toLowerCase()) || mRows[idx];
                                const valStr = match?.qty_value ?? '—';
                                const numVal = parseFloat(valStr);
                                if (!Number.isNaN(numVal)) rowTotal += numVal;
                                const isLatest = mIdx === matrixPeriods.length - 1;
                                return (
                                  <td
                                    key={`${mp.id}-${idx}`}
                                    style={{
                                      padding: '10px 12px',
                                      textAlign: 'center',
                                      fontWeight: isLatest ? '800' : '700',
                                      color: '#10183A',
                                      backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                      borderLeft: '1px solid #E1E6F2'
                                    }}
                                  >
                                    {valStr !== '' ? valStr : '—'}
                                  </td>
                                );
                              })}
                              <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '800', color: '#14245C', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2' }}>
                                {Number.isInteger(rowTotal) ? formatCount(rowTotal) : formatLakh(rowTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '720px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '75px', fontWeight: '800' }}>S.No</th>
                          <th style={{ padding: '12px 14px', textAlign: 'left', fontWeight: '800' }}>Description</th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '140px', fontWeight: '800' }}>
                            Last Month{previousPeriod ? ` (${previousPeriod.period_label})` : ''}
                          </th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '130px', fontWeight: '800' }}>Qty/value</th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '100px', fontWeight: '800' }}>UOM</th>
                          <th style={{ padding: '12px 14px', textAlign: 'left', width: '210px', fontWeight: '800' }}>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading && filteredRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#5A6590' }}>
                              Loading Summary 1...
                            </td>
                          </tr>
                        ) : filteredRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#5A6590' }}>
                              No Summary 1 rows match your search.
                            </td>
                          </tr>
                        ) : filteredRows.map((row, idx) => {
                          const prevVal = getPrevVal(row, idx);
                          const isPrPending = String(row.description || '').trim().toLowerCase() === 'no. of pr pending';
                          return (
                            <tr
                              key={row.id || idx}
                              style={{
                                borderBottom: '1px solid #E1E6F2',
                                backgroundColor: isPrPending ? '#EAF0FF' : (idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC')
                              }}
                            >
                              <td style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.s_no || idx + 1}
                              </td>
                              <td style={{ padding: '11px 14px', fontWeight: '700', color: '#10183A' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <span>{row.description}</span>
                                  {isPrPending && (
                                    <span style={{
                                      fontSize: '10.5px',
                                      fontWeight: '800',
                                      padding: '2px 7px',
                                      borderRadius: '6px',
                                      backgroundColor: '#EFE9FB',
                                      color: '#5B34B5'
                                    }}>
                                      fx
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '600', color: '#5A6590' }}>
                                {prevVal !== null && prevVal !== '' ? prevVal : '—'}
                              </td>
                              <td style={{ padding: '11px 14px', textAlign: 'center', fontSize: '14px', fontWeight: '800', color: '#10183A' }}>
                                {row.qty_value !== '' && row.qty_value !== null && row.qty_value !== undefined ? row.qty_value : '—'}
                              </td>
                              <td style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.uom || '—'}
                              </td>
                              <td style={{ padding: '11px 14px' }}>
                                {row.remarks ? (
                                  <span style={{
                                    display: 'inline-block',
                                    fontSize: '11.5px',
                                    fontWeight: '700',
                                    padding: '3px 10px',
                                    borderRadius: '9999px',
                                    backgroundColor: '#FFF1DD',
                                    color: '#8A4A00'
                                  }}>
                                    {row.remarks}
                                  </span>
                                ) : (
                                  <span style={{ color: '#5A6590' }}>—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* Summary 2 Table */}
            {activeTableTab === 'summary2' && (
              <div style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E1E6F2',
                overflow: 'hidden'
              }}>
                <div style={{
                  padding: '12px 18px',
                  borderBottom: '1px solid #E1E6F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#F8FAFC'
                }}>
                  <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#14245C' }}>
                    Showing {filteredSummary2Rows.length} of {summary2Rows.length} departments{isAllMonths ? ` across ${matrixPeriods.length} months` : ''}
                  </span>
                </div>
                <div style={{ overflowX: 'auto', maxHeight: '480px', overflowY: 'auto' }}>
                  {isAllMonths && matrixPeriods.length > 0 ? (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '860px' }}>
                      <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                          <th style={{ padding: '12px 12px', textAlign: 'center', width: '60px', fontWeight: '800' }}>SL</th>
                          <th style={{ padding: '12px 14px', textAlign: 'left', minWidth: '180px', fontWeight: '800' }}>Department</th>
                          {matrixPeriods.map((mp, mIdx) => {
                            const isLatest = mIdx === matrixPeriods.length - 1;
                            return (
                              <th
                                key={mp.id}
                                onClick={() => setActivePeriod(String(mp.id))}
                                style={{
                                  padding: '10px 12px',
                                  textAlign: 'center',
                                  minWidth: '120px',
                                  fontWeight: '800',
                                  backgroundColor: isLatest ? '#1E3A8A' : '#14245C',
                                  borderLeft: '1px solid rgba(255,255,255,0.1)',
                                  borderBottom: isLatest ? '2px solid #3B82F6' : 'none',
                                  cursor: 'pointer'
                                }}
                                title={`Click to view ${mp.period_label}`}
                              >
                                <div>{mp.period_label}</div>
                                {isLatest && (
                                  <span style={{
                                    display: 'inline-block',
                                    marginTop: '3px',
                                    padding: '1px 7px',
                                    borderRadius: '4px',
                                    backgroundColor: '#3B82F6',
                                    color: '#FFFFFF',
                                    fontSize: '9.5px',
                                    fontWeight: '800',
                                    letterSpacing: '0.05em'
                                  }}>
                                    ACTIVE
                                  </span>
                                )}
                              </th>
                            );
                          })}
                          <th style={{ padding: '12px 14px', textAlign: 'center', minWidth: '130px', fontWeight: '800', backgroundColor: '#10183A', color: '#F5A524' }}>
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSummary2Rows.map((row, idx) => {
                          let rowCntTotal = 0;
                          let rowValTotal = 0;
                          return (
                            <tr
                              key={row.id || `all-s2-${idx}`}
                              style={{
                                borderBottom: '1px solid #E1E6F2',
                                backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'
                              }}
                            >
                              <td style={{ padding: '9px 12px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.sl || idx + 1}
                              </td>
                              <td style={{ padding: '9px 14px', fontWeight: '700', color: '#10183A' }}>
                                {row.department}
                              </td>
                              {matrixPeriods.map((mp, mIdx) => {
                                const mRows = allSummary2Rows[String(mp.id)] || [];
                                const match = mRows.find((mr) => String(mr.department || '').trim().toLowerCase() === String(row.department || '').trim().toLowerCase()) || mRows[idx];
                                const cnt = Number(match?.po_count || 0);
                                const val = Number(match?.po_value_lakh || 0);
                                rowCntTotal += cnt;
                                rowValTotal += val;
                                const isLatest = mIdx === matrixPeriods.length - 1;
                                return (
                                  <td
                                    key={`${mp.id}-s2-${idx}`}
                                    style={{
                                      padding: '8px 10px',
                                      textAlign: 'center',
                                      fontWeight: cnt > 0 ? '800' : '600',
                                      color: cnt > 0 ? '#14245C' : '#8A94B8',
                                      backgroundColor: isLatest ? 'rgba(234, 240, 255, 0.45)' : 'transparent',
                                      borderLeft: '1px solid #E1E6F2',
                                      whiteSpace: 'nowrap'
                                    }}
                                  >
                                    {cnt > 0 || val > 0 ? `${formatCount(cnt)} · ₹${formatLakh(val)}` : '0 · ₹0.00'}
                                  </td>
                                );
                              })}
                              <td style={{ padding: '9px 12px', textAlign: 'center', fontWeight: '800', color: '#14245C', backgroundColor: '#F3F5FA', borderLeft: '1px solid #E1E6F2', whiteSpace: 'nowrap' }}>
                                {formatCount(rowCntTotal)} · ₹{formatLakh(rowValTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF', fontWeight: '800' }}>
                          <td colSpan={2} style={{ padding: '12px 14px', textAlign: 'left', fontSize: '13.5px' }}>
                            Grand Total
                          </td>
                          {(() => {
                            let grandAllCnt = 0;
                            let grandAllVal = 0;
                            const cells = matrixPeriods.map((mp) => {
                              const mRows = allSummary2Rows[String(mp.id)] || [];
                              const filteredIds = new Set(filteredSummary2Rows.map((fr) => String(fr.department || '').trim().toLowerCase()));
                              const matching = mRows.filter((mr) => filteredIds.has(String(mr.department || '').trim().toLowerCase()));
                              const mCnt = matching.reduce((a, r) => a + Number(r.po_count || 0), 0);
                              const mVal = matching.reduce((a, r) => a + Number(r.po_value_lakh || 0), 0);
                              grandAllCnt += mCnt;
                              grandAllVal += mVal;
                              return (
                                <td key={`tot-${mp.id}`} style={{ padding: '11px 10px', textAlign: 'center', color: '#F5A524', borderLeft: '1px solid rgba(255,255,255,0.12)', whiteSpace: 'nowrap' }}>
                                  {formatCount(mCnt)} · ₹{formatLakh(mVal)}
                                </td>
                              );
                            });
                            cells.push(
                              <td key="tot-all" style={{ padding: '11px 12px', textAlign: 'center', color: '#F5A524', backgroundColor: '#10183A', borderLeft: '1px solid rgba(255,255,255,0.15)', whiteSpace: 'nowrap' }}>
                                {formatCount(grandAllCnt)} · ₹{formatLakh(grandAllVal)}
                              </td>
                            );
                            return cells;
                          })()}
                        </tr>
                      </tfoot>
                    </table>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '640px' }}>
                      <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '75px', fontWeight: '800' }}>SL</th>
                          <th style={{ padding: '12px 14px', textAlign: 'left', fontWeight: '800' }}>Department</th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '175px', fontWeight: '800' }}>
                            Last Month{previousPeriod ? ` (${previousPeriod.period_label})` : ''}
                          </th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '130px', fontWeight: '800' }}>PO Count</th>
                          <th style={{ padding: '12px 14px', textAlign: 'center', width: '165px', fontWeight: '800' }}>
                            PO Value in Lakh
                            {teamFilter === 'B' ? ' (from ₹)' : (teamFilter === 'all' ? ' (A + B)' : '')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading && filteredSummary2Rows.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#5A6590' }}>
                              Loading Summary 2...
                            </td>
                          </tr>
                        ) : filteredSummary2Rows.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#5A6590' }}>
                              No departments match your search.
                            </td>
                          </tr>
                        ) : filteredSummary2Rows.map((row, idx) => {
                          const prev = getPrevS2(row, idx);
                          const cnt = Number(row.po_count || 0);
                          const val = Number(row.po_value_lakh || 0);
                          return (
                            <tr
                              key={row.id || `d-s2-${idx}`}
                              style={{
                                borderBottom: '1px solid #E1E6F2',
                                backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'
                              }}
                            >
                              <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>
                                {row.sl || idx + 1}
                              </td>
                              <td style={{ padding: '9px 14px', fontWeight: '700', color: '#10183A' }}>
                                {row.department}
                              </td>
                              <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '600', color: '#5A6590', fontSize: '12px' }}>
                                {prev ? `${formatCount(prev.po_count)} PO · ₹${formatLakh(prev.po_value_lakh)}` : '—'}
                              </td>
                              <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '800', color: cnt > 0 ? '#14245C' : '#5A6590' }}>
                                {formatCount(cnt)}
                              </td>
                              <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '800', color: val > 0 ? '#14245C' : '#5A6590' }}>
                                {formatLakh(val)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 5 }}>
                        <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF', fontWeight: '800' }}>
                          <td colSpan={2} style={{ padding: '12px 14px', textAlign: 'left', fontSize: '13.5px' }}>
                            Grand Total
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'center', fontSize: '12px', color: '#CBD5E1' }}>
                            {previousPeriod
                              ? `${formatCount(previousSummary2Rows.reduce((a, r) => a + Number(r.po_count || 0), 0))} PO · ₹${formatLakh(previousSummary2Rows.reduce((a, r) => a + Number(r.po_value_lakh || 0), 0))}`
                              : '—'}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'center', fontSize: '14px', color: '#F5A524' }}>
                            {formatCount(summary2TotalCount)}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'center', fontSize: '14px', color: '#F5A524' }}>
                            ₹{formatLakh(summary2TotalVal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              </div>
            )}
          </div>
          )}
        </>
      )}

      {/* Attachments, Master Sheet & Presentation Studio */}
      <DepartmentQuickLinksDock
        module="purchase"
        activePeriod={isAllMonths ? 'all' : (activePeriodObj?.id || activePeriod)}
        activePeriodObj={activePeriodObj}
        periods={periods}
        currentUser={null}
        onRefresh={onRefreshAttachments}
      />
    </div>
  );
}
