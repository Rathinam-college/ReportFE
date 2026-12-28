import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ClipboardList, ArrowUpRight, RefreshCw, Search, BarChart3, PieChart as PieIcon,
  Table2, Building2, Tags, PackageCheck, Sticker, CheckCircle2, Layers
} from 'lucide-react';
import DepartmentQuickLinksDock from '../../../components/attachments/DepartmentQuickLinksDock';
import YearMonthFilter from '../../../components/common/YearMonthFilter';
import ModuleHeaderBadge from '../../../components/common/ModuleHeaderBadge';
import AssetAuditObservationPanel from '../../data_entry/AssetAuditObservationPanel';

const PALETTE = [
  '#14245C', '#2F4BB8', '#0FA3A3', '#18A058', '#F5A524',
  '#7A4DE0', '#E8590C', '#C2304F', '#0284C7', '#64748B'
];

const fmtCount = (v) => {
  const n = Number(v || 0);
  return Number.isFinite(n) ? n.toLocaleString('en-IN') : '0';
};

function SvgDonutChart({ items = [], total = 0, centerLabel = 'Total', size = 190 }) {
  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = total > 0 ? total : items.reduce((a, b) => a + Math.max(0, Number(b.value) || 0), 0);
  let cumulative = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EDF0F8" strokeWidth={strokeWidth} />
      {safeTotal > 0 && items.map((it, idx) => {
        const val = Math.max(0, Number(it.value) || 0);
        if (val <= 0) return null;
        const dashLen = (val / safeTotal) * circumference;
        const dashOffset = -(cumulative / safeTotal) * circumference;
        cumulative += val;
        return (
          <circle
            key={it.label || idx}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={it.color || PALETTE[idx % PALETTE.length]}
            strokeWidth={strokeWidth}
            strokeDasharray={`${dashLen} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap={items.length === 1 ? 'round' : 'butt'}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
      })}
      <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fill="#14245C" fontSize="18" fontWeight="900" fontFamily="'Plus Jakarta Sans', sans-serif">
        {fmtCount(safeTotal)}
      </text>
      <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fill="#64748b" fontSize="10.5" fontWeight="700" fontFamily="'Plus Jakarta Sans', sans-serif">
        {centerLabel}
      </text>
    </svg>
  );
}

function MultiViewChartCard({
  title,
  subtitle,
  items = [],
  total = 0,
  totalLabel = 'Total',
  chartStyle = 'column',
  onStyleChange,
  showLocalToggle = true
}) {
  const [localStyle, setLocalStyle] = useState(null);
  useEffect(() => {
    setLocalStyle(null);
  }, [chartStyle]);
  const activeStyle = localStyle || chartStyle;
  const maxVal = Math.max(...items.map(it => Number(it.value || 0)), 1);

  const handleStylePick = (st) => {
    setLocalStyle(st);
    onStyleChange?.(st);
  };

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '18px',
      border: '1px solid #E1E6F2',
      padding: '20px 22px',
      boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)',
      display: 'flex',
      flexDirection: 'column',
      gap: '14px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>{title}</h3>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
            {subtitle} • <strong>{fmtCount(total)} {totalLabel}</strong>
          </p>
        </div>

        {showLocalToggle && (
          <div style={{ display: 'inline-flex', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2', borderRadius: '9px', padding: '3px', gap: '3px' }}>
            {[
              { id: 'column', label: 'Column' },
              { id: 'bar', label: 'Horizontal Bar' },
              { id: 'donut', label: 'Donut Share' },
              { id: 'grid', label: 'Summary Tiles' }
            ].map(opt => {
              const isSel = activeStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStylePick(opt.id)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: isSel ? '#14245C' : 'transparent',
                    color: isSel ? '#ffffff' : '#5A6590',
                    fontSize: '11px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div style={{ padding: '26px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          No entries recorded for this section.
        </div>
      ) : activeStyle === 'column' ? (
        <div style={{ overflowX: 'auto', paddingBottom: '4px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            gap: '12px',
            minWidth: `${Math.max(460, items.length * 76)}px`,
            height: '220px',
            paddingTop: '24px',
            borderBottom: '2px solid #E1E6F2'
          }}>
            {items.map((it, i) => {
              const val = Number(it.value || 0);
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              const h = Math.max(8, Math.round((val / maxVal) * 155));
              const col = it.color || PALETTE[i % PALETTE.length];
              return (
                <div key={it.label + i} style={{ flex: '1 1 0', maxWidth: '94px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>
                    {fmtCount(val)}
                  </span>
                  <div
                    title={`${it.label}: ${fmtCount(val)} (${pct}%)`}
                    style={{
                      width: '100%',
                      maxWidth: '48px',
                      height: `${h}px`,
                      backgroundColor: col,
                      borderRadius: '8px 8px 0 0',
                      boxShadow: '0 2px 6px rgba(20, 36, 92, 0.12)'
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', gap: '12px', minWidth: `${Math.max(460, items.length * 76)}px`, paddingTop: '8px' }}>
            {items.map((it, i) => (
              <div key={`lbl-${it.label}-${i}`} title={it.sub ? `${it.label} (${it.sub})` : it.label} style={{ flex: '1 1 0', maxWidth: '94px', textAlign: 'center' }}>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {it.label}
                </div>
                {it.sub && (
                  <div style={{ fontSize: '9.5px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {it.sub}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : activeStyle === 'bar' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {items.map((it, i) => {
            const val = Number(it.value || 0);
            const sharePct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
            const barW = Math.max(2, Math.round((val / maxVal) * 100));
            const col = it.color || PALETTE[i % PALETTE.length];
            return (
              <div key={`hbar-${it.label}-${i}`} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', fontSize: '12.5px' }}>
                  <span style={{ fontWeight: '700', color: '#10183A' }}>
                    {it.label}
                    {it.sub && <span style={{ color: '#64748b', fontWeight: '600', fontSize: '11px', marginLeft: '6px' }}>({it.sub})</span>}
                  </span>
                  <span style={{ fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>
                    {fmtCount(val)} <span style={{ color: '#64748b', fontWeight: '600', fontSize: '11px' }}>({sharePct}%)</span>
                  </span>
                </div>
                <div style={{ height: '13px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                  <div style={{ width: `${barW}%`, height: '100%', borderRadius: '9999px', backgroundColor: col }} />
                </div>
              </div>
            );
          })}
        </div>
      ) : activeStyle === 'donut' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
          <SvgDonutChart items={items} total={total} centerLabel={totalLabel} size={188} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '220px' }}>
            {items.map((it, i) => {
              const val = Number(it.value || 0);
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              const col = it.color || PALETTE[i % PALETTE.length];
              return (
                <div key={`dleg-${it.label}-${i}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', fontSize: '12.5px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: '700', color: '#10183A' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: col, flexShrink: 0 }} />
                    <span>{it.label}</span>
                  </span>
                  <span style={{ fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>
                    {pct}% <span style={{ color: '#64748b', fontWeight: '600' }}>({fmtCount(val)})</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '10px' }}>
          {items.map((it, i) => {
            const val = Number(it.value || 0);
            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
            const col = it.color || PALETTE[i % PALETTE.length];
            return (
              <div key={`tile-${it.label}-${i}`} style={{
                borderRadius: '12px',
                border: '1px solid #E1E6F2',
                borderTop: `4px solid ${col}`,
                backgroundColor: '#F8FAFC',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>{it.label}</div>
                <div style={{ fontSize: '20px', fontWeight: '900', color: '#14245C' }}>{fmtCount(val)}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', fontWeight: '700' }}>
                  <span>{pct}% share</span>
                  {it.sub && <span>{it.sub}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AssetAuditOperationsDashboard({
  periods = [],
  activePeriod,
  setActivePeriod,
  onOpenDataEntry,
  onRefreshAttachments
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'table'
  const [globalChartStyle, setGlobalChartStyle] = useState('column'); // 'column' | 'bar' | 'donut' | 'grid'
  const [activeChartSection, setActiveChartSection] = useState('all'); // 'all' | 'category_summary' | 'it_office_dept' | 'main_store_code' | 'tenant_master_entry' | 'sticker_work'

  const [apiPeriods, setApiPeriods] = useState([]);
  const [sections, setSections] = useState([]);
  const [entriesBySection, setEntriesBySection] = useState({});
  const [prevEntriesBySection, setPrevEntriesBySection] = useState({});
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [allEntriesByPeriod, setAllEntriesByPeriod] = useState({});
  const [loading, setLoading] = useState(false);

  const matrixPeriods = apiPeriods.length > 0 ? apiPeriods : periods;
  const activePeriodObj = matrixPeriods.find(p => String(p.id) === String(activePeriod)) || null;
  const isAllMonths = !activePeriod || activePeriod === 'all';
  const hasKnownPeriod = !isAllMonths && apiPeriods.some(p => String(p.id) === String(activePeriod));

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = hasKnownPeriod ? `?period_id=${Number(activePeriod)}` : '';
      const res = await fetch(`/api/asset-audit/entries${qs}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const srvPeriods = Array.isArray(data.periods) ? data.periods : [];
      if (srvPeriods.length > 0) setApiPeriods(srvPeriods);
      setSections(Array.isArray(data.sections) ? data.sections : []);

      const targetId = (!isAllMonths && srvPeriods.some(p => String(p.id) === String(activePeriod)))
        ? String(activePeriod)
        : (data.period_id ? String(data.period_id) : '');

      if (!isAllMonths && activePeriod && srvPeriods.length > 0 && !srvPeriods.some(p => String(p.id) === String(activePeriod)) && data.period_id) {
        setActivePeriod?.(String(data.period_id));
      }

      const allMap = data.all_entries_by_period && typeof data.all_entries_by_period === 'object' ? data.all_entries_by_period : {};
      if (Object.keys(allMap).length > 0) setAllEntriesByPeriod(allMap);

      if (!hasKnownPeriod && targetId && allMap[targetId]) {
        setEntriesBySection(allMap[targetId]);
        const idx = srvPeriods.findIndex(p => String(p.id) === targetId);
        const prevP = idx > 0 ? srvPeriods[idx - 1] : null;
        setPreviousPeriod(prevP || null);
        setPrevEntriesBySection(prevP && allMap[String(prevP.id)] ? allMap[String(prevP.id)] : {});
      } else {
        setEntriesBySection(data.entries_by_section || {});
        setPreviousPeriod(data.previous_period || null);
        setPrevEntriesBySection(data.previous_entries_by_section || {});
      }
    } catch (err) {
      console.warn('[AssetAuditDashboard] Fetch notice:', err);
    } finally {
      setLoading(false);
    }
  }, [activePeriod, isAllMonths, hasKnownPeriod, setActivePeriod]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Aggregate All Months when activePeriod === 'all'
  const effectiveSections = useMemo(() => {
    if (!isAllMonths || Object.keys(allEntriesByPeriod).length === 0) {
      return entriesBySection;
    }
    const merged = {};
    const sectionKeys = sections.length > 0 ? sections.map(s => s.key) : Object.keys(entriesBySection);
    sectionKeys.forEach((secKey) => {
      const rowMap = new Map();
      Object.values(allEntriesByPeriod).forEach((perSecMap) => {
        (perSecMap?.[secKey] || []).forEach((row) => {
          const mapKey = `${row.row_kind || 'count'}::${String(row.label_primary || '').trim().toLowerCase()}`;
          if (!rowMap.has(mapKey)) {
            rowMap.set(mapKey, { ...row, count_value: Number(row.count_value || 0) });
          } else {
            const existing = rowMap.get(mapKey);
            if (row.row_kind !== 'meta' && row.row_kind !== 'bill_category') {
              existing.count_value = Number(existing.count_value || 0) + Number(row.count_value || 0);
            }
          }
        });
      });
      merged[secKey] = Array.from(rowMap.values());
    });
    return merged;
  }, [isAllMonths, allEntriesByPeriod, entriesBySection, sections]);

  const filteredSectionsMap = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return effectiveSections;
    const out = {};
    Object.keys(effectiveSections).forEach((k) => {
      out[k] = (effectiveSections[k] || []).filter(r =>
        String(r.label_primary || '').toLowerCase().includes(q) ||
        String(r.label_secondary || '').toLowerCase().includes(q) ||
        String(r.details_text || '').toLowerCase().includes(q)
      );
    });
    return out;
  }, [effectiveSections, searchTerm]);

  const catItems = useMemo(() => (filteredSectionsMap.category_summary || []).map((r, i) => ({
    label: r.label_primary,
    value: Number(r.count_value || 0),
    color: PALETTE[i % PALETTE.length]
  })), [filteredSectionsMap]);
  const catTotal = catItems.reduce((a, b) => a + b.value, 0);

  const itItems = useMemo(() => (filteredSectionsMap.it_office_dept || []).map((r, i) => ({
    label: r.label_primary,
    sub: r.label_secondary,
    value: Number(r.count_value || 0),
    color: PALETTE[i % PALETTE.length]
  })), [filteredSectionsMap]);
  const itTotal = itItems.reduce((a, b) => a + b.value, 0);

  const itLocationBreakdown = useMemo(() => {
    const locMap = new Map();
    (filteredSectionsMap.it_office_dept || []).forEach(r => {
      const loc = r.label_secondary || 'Other Location';
      locMap.set(loc, (locMap.get(loc) || 0) + Number(r.count_value || 0));
    });
    return Array.from(locMap.entries()).map(([label, value], i) => ({ label, value, color: PALETTE[(i + 2) % PALETTE.length] }));
  }, [filteredSectionsMap]);

  const mainStoreMeta = (filteredSectionsMap.main_store_code || []).filter(r => r.row_kind === 'meta');
  const mainStoreBillCats = (filteredSectionsMap.main_store_code || []).filter(r => r.row_kind === 'bill_category');
  const mainStoreTotalRow = (effectiveSections.main_store_code || []).find(r => r.row_kind === 'total_codes');
  const mainStoreTotalCodes = mainStoreTotalRow ? Number(mainStoreTotalRow.count_value || 0) : 0;

  const tenantItems = useMemo(() => (filteredSectionsMap.tenant_master_entry || []).map((r, i) => ({
    label: r.label_primary,
    value: Number(r.count_value || 0),
    color: PALETTE[i % PALETTE.length]
  })), [filteredSectionsMap]);
  const tenantTotal = tenantItems.reduce((a, b) => a + b.value, 0);

  const stickerItems = useMemo(() => (filteredSectionsMap.sticker_work || []).map((r, i) => ({
    label: r.label_primary,
    sub: r.label_secondary,
    value: Number(r.count_value || 0),
    color: PALETTE[(i + 1) % PALETTE.length]
  })), [filteredSectionsMap]);
  const stickerTotal = stickerItems.reduce((a, b) => a + b.value, 0);

  const auditProgramItems = [
    { label: 'New Asset Entries', value: tenantTotal, sub: `${tenantItems.length} locations`, color: '#14245C' },
    { label: 'Main Store Asset Codes', value: mainStoreTotalCodes, sub: `${mainStoreBillCats.length} categories`, color: '#F5A524' },
    { label: 'Asset Sticker Work', value: stickerTotal, sub: `${stickerItems.length} blocks`, color: '#18A058' },
    { label: 'IT Office Companies', value: itTotal, sub: `${itItems.length} companies`, color: '#0FA3A3' }
  ];
  const auditProgramSum = auditProgramItems.reduce((a, b) => a + b.value, 0);

  const hasAnyData = catItems.length > 0 || itItems.length > 0 || tenantItems.length > 0 || stickerItems.length > 0 || mainStoreTotalCodes > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Sticky Header */}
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
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <ModuleHeaderBadge module="asset_audit" title="Asset Audit & Verification Operations" />
            <div>
              <h1 style={{ fontSize: '19.5px', fontWeight: '800', color: '#14245C', margin: 0, letterSpacing: '-0.02em' }}>
                Asset Audit &amp; Verification · {viewMode === 'chart' ? 'Chart Views' : 'Data Tables'}
              </h1>
              <p style={{ fontSize: '12.5px', color: '#5A6590', margin: '2px 0 0 0', fontWeight: '600' }}>
                {isAllMonths
                  ? `All months (${matrixPeriods.length} months combined)`
                  : `${activePeriodObj?.period_label || 'Selected Month'}${previousPeriod ? ` · Compared with ${previousPeriod.period_label}` : ''}`}
                {' · '}
                Asset Categories · IT Office Companies · Main Store Processing · Audited Entries · Sticker Work
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="responsive-search-wrap" style={{ position: 'relative', width: '215px' }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search category, company, block..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%', minHeight: '38px', padding: '7px 12px 7px 32px',
                  borderRadius: '10px', border: '1px solid #E1E6F2', backgroundColor: '#F3F5FA',
                  color: '#14245C', fontSize: '12px', fontWeight: '600', boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Chart | Table Segmented Toggle */}
            <div style={{ display: 'inline-flex', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2', borderRadius: '10px', padding: '3px', gap: '3px' }}>
              {[
                { id: 'chart', label: 'Charts', Icon: BarChart3 },
                { id: 'table', label: 'Tables', Icon: Table2 }
              ].map(({ id, label, Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '5px', minHeight: '32px',
                      padding: '5px 12px', borderRadius: '7px', border: 'none',
                      backgroundColor: active ? '#14245C' : 'transparent',
                      color: active ? '#ffffff' : '#5A6590', fontSize: '12px', fontWeight: '800', cursor: 'pointer'
                    }}
                  >
                    <Icon size={13} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => { fetchDashboardData(); onRefreshAttachments?.(); }}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '38px',
                padding: '7px 13px', borderRadius: '10px', fontSize: '12px', fontWeight: '700',
                backgroundColor: '#ffffff', color: '#14245C', border: '1px solid #E1E6F2', cursor: 'pointer'
              }}
            >
              <RefreshCw size={13} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '38px',
                padding: '7px 15px', borderRadius: '10px', fontSize: '12px', fontWeight: '800',
                backgroundColor: '#F5A524', color: '#14245C', border: 'none', cursor: 'pointer'
              }}
            >
              <span>Open data entry</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </div>

        {/* Filter & Chart View Style Strip */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px',
          borderTop: '1px solid #EDF0F8', paddingTop: '10px'
        }}>
          <YearMonthFilter
            periods={matrixPeriods}
            activePeriod={activePeriod}
            setActivePeriod={setActivePeriod}
            allLabel="All months"
          />

          {viewMode === 'chart' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#5A6590' }}>All Charts Style:</span>
              <div style={{ display: 'inline-flex', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2', borderRadius: '9px', padding: '3px', gap: '3px' }}>
                {[
                  { id: 'column', label: 'Column Bars' },
                  { id: 'bar', label: 'Horizontal Bars' },
                  { id: 'donut', label: 'Donut Charts' },
                  { id: 'grid', label: 'Summary Tiles' }
                ].map(st => {
                  const active = globalChartStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setGlobalChartStyle(st.id)}
                      style={{
                        padding: '4px 11px', borderRadius: '7px', border: 'none',
                        backgroundColor: active ? '#2F4BB8' : 'transparent',
                        color: active ? '#ffffff' : '#5A6590',
                        fontSize: '11.5px', fontWeight: '800', cursor: 'pointer'
                      }}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KPI Hero Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        {[
          { label: 'TOTAL CAMPUS ASSETS', val: catTotal, sub: `${catItems.length} categories`, bg: '#14245C', text: '#ffffff', accent: '#F5A524', Icon: Layers },
          { label: 'NEW ASSET ENTRIES', val: tenantTotal, sub: `${tenantItems.length} audited sites`, bg: '#ffffff', text: '#14245C', accent: '#2F4BB8', Icon: CheckCircle2 },
          { label: 'MAIN STORE ASSET CODES', val: mainStoreTotalCodes, sub: `${mainStoreBillCats.length} bill categories`, bg: '#ffffff', text: '#14245C', accent: '#0FA3A3', Icon: PackageCheck },
          { label: 'STICKER WORK COMPLETED', val: stickerTotal, sub: `${stickerItems.length} work sites`, bg: '#ffffff', text: '#14245C', accent: '#18A058', Icon: Sticker },
          { label: 'IT OFFICE TENANT ASSETS', val: itTotal, sub: `${itItems.length} companies`, bg: '#ffffff', text: '#14245C', accent: '#7A4DE0', Icon: Building2 }
        ].map((card) => {
          const CIcon = card.Icon;
          const isDark = card.bg === '#14245C';
          return (
            <div key={card.label} style={{
              backgroundColor: card.bg,
              color: card.text,
              borderRadius: '16px',
              padding: '18px 20px',
              border: isDark ? '1px solid #14245C' : '1px solid #E1E6F2',
              boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.07em', color: isDark ? '#CBD5E1' : '#5A6590' }}>
                  {card.label}
                </span>
                <CIcon size={16} color={card.accent} />
              </div>
              <div style={{ fontSize: '30px', fontWeight: '900', color: card.accent, lineHeight: 1.1 }}>
                {fmtCount(card.val)}
              </div>
              <div style={{ fontSize: '12px', fontWeight: '700', color: isDark ? '#E2E8F0' : '#475569' }}>
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>

      {!loading && !hasAnyData ? (
        <div style={{
          backgroundColor: '#ffffff', borderRadius: '18px', border: '2px dashed #E1E6F2',
          padding: '44px 24px', textAlign: 'center'
        }}>
          <ClipboardList size={34} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
          <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#14245C', margin: '0 0 6px 0' }}>
            No Asset Audit entries recorded for this month
          </h2>
          <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 14px 0' }}>
            Open Data Entry to load Master Data rows or record figures for this billing period.
          </p>
          <button
            type="button"
            onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
            style={{
              padding: '8px 18px', borderRadius: '10px', border: 'none',
              backgroundColor: '#14245C', color: '#ffffff', fontSize: '13px', fontWeight: '800', cursor: 'pointer'
            }}
          >
            Open Asset Audit Entry
          </button>
        </div>
      ) : viewMode === 'chart' ? (
        <>
          {/* Section Focus Filter inside Charts */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: 'All Chart Views' },
              { id: 'category_summary', label: 'Asset Categories Chart' },
              { id: 'it_office_dept', label: 'IT Office Companies Chart' },
              { id: 'tenant_master_entry', label: 'New Asset Entries Chart' },
              { id: 'sticker_work', label: 'Sticker Work Chart' },
              { id: 'main_store_code', label: 'Main Store & Summary Mix' },
              { id: 'observation_tracker', label: 'Observation Tracker (Mail Log)' }
            ].map(f => {
              const active = activeChartSection === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveChartSection(f.id)}
                  style={{
                    padding: '6px 13px', borderRadius: '9999px',
                    border: active ? '1px solid #14245C' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#14245C' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '12px', fontWeight: '800', cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* 1. Asset Category Chart */}
          {(activeChartSection === 'all' || activeChartSection === 'category_summary') && (
            <MultiViewChartCard
              key={`cat-${globalChartStyle}`}
              title="Asset Category Distribution"
              subtitle={`${catItems.length} active campus asset categories`}
              items={catItems}
              total={catTotal}
              totalLabel="Total Assets"
              chartStyle={globalChartStyle}
            />
          )}

          {/* 2. Side-by-Side: IT Office Companies + Location Split */}
          {(activeChartSection === 'all' || activeChartSection === 'it_office_dept') && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
              <MultiViewChartCard
                key={`it-co-${globalChartStyle}`}
                title="Department / Company Assets (IT Office)"
                subtitle={`${itItems.length} IT Office departments/companies`}
                items={itItems}
                total={itTotal}
                totalLabel="Assets"
                chartStyle={globalChartStyle}
              />
              <MultiViewChartCard
                key={`it-loc-${globalChartStyle}`}
                title="IT Office Building / Wing Split"
                subtitle="Admin – IT Office vs SEZ – IT Office"
                items={itLocationBreakdown}
                total={itTotal}
                totalLabel="Assets"
                chartStyle={globalChartStyle === 'column' ? 'donut' : globalChartStyle}
              />
            </div>
          )}

          {/* 3. Side-by-Side: Audited Tenant Entries + Sticker Work */}
          {(activeChartSection === 'all' || activeChartSection === 'tenant_master_entry' || activeChartSection === 'sticker_work') && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
              {(activeChartSection === 'all' || activeChartSection === 'tenant_master_entry') && (
                <MultiViewChartCard
                  key={`ten-${globalChartStyle}`}
                  title="Physical Asset Audited Tenant Master Entry"
                  subtitle={`${tenantItems.length} verified locations`}
                  items={tenantItems}
                  total={tenantTotal}
                  totalLabel="Assets Entered"
                  chartStyle={globalChartStyle === 'column' ? 'bar' : globalChartStyle}
                />
              )}
              {(activeChartSection === 'all' || activeChartSection === 'sticker_work') && (
                <MultiViewChartCard
                  key={`stk-${globalChartStyle}`}
                  title="Asset Sticker Work – Summary"
                  subtitle={`${stickerItems.length} blocks & stores completed`}
                  items={stickerItems}
                  total={stickerTotal}
                  totalLabel="Asset Stickers"
                  chartStyle={globalChartStyle}
                />
              )}
            </div>
          )}

          {/* 4. Main Store Processing + Audit Operations Comparison Mix */}
          {(activeChartSection === 'all' || activeChartSection === 'main_store_code') && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
              <div style={{
                backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2',
                padding: '20px 22px', boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)',
                display: 'flex', flexDirection: 'column', gap: '14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>
                      Main Store – Asset Code Processing
                    </h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
                      New purchase bill processing &amp; code issuance
                    </p>
                  </div>
                  <div style={{
                    padding: '6px 14px', borderRadius: '10px', backgroundColor: '#FFF4DB',
                    border: '1px solid #FDE68A', textAlign: 'right'
                  }}>
                    <div style={{ fontSize: '10px', fontWeight: '800', color: '#8A4A00', textTransform: 'uppercase' }}>Total Codes Created</div>
                    <div style={{ fontSize: '20px', fontWeight: '900', color: '#14245C' }}>{fmtCount(mainStoreTotalCodes)}</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                  {mainStoreMeta.map((m, idx) => (
                    <div key={`m-meta-${idx}`} style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>{m.label_primary}</div>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#14245C', marginTop: '2px' }}>{m.details_text || '—'}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#475569', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Tags size={14} color="#2F4BB8" /> New Purchase Bills Categories ({mainStoreBillCats.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {mainStoreBillCats.map((bc, idx) => (
                      <span key={`bc-${idx}`} style={{
                        padding: '6px 12px', borderRadius: '9999px', backgroundColor: '#EFF6FF',
                        border: '1px solid #BFDBFE', color: '#1E3A8A', fontSize: '12px', fontWeight: '800'
                      }}>
                        {bc.label_primary}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <MultiViewChartCard
                key={`prog-${globalChartStyle}`}
                title="Audit Workstream Volume Comparison"
                subtitle="New Asset Entries · Main Store Codes · Sticker Work · IT Office"
                items={auditProgramItems}
                total={auditProgramSum}
                totalLabel="Audited Units"
                chartStyle={globalChartStyle === 'column' ? 'donut' : globalChartStyle}
              />
            </div>
          )}
        </>
      ) : (
        /* TABLES VIEW — ALL 5 STRUCTURED REPORT TABLES */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {sections.map((sec) => {
            const rows = filteredSectionsMap[sec.key] || [];
            if (sec.key === 'main_store_code') {
              const metaR = rows.filter(r => r.row_kind === 'meta');
              const catR = rows.filter(r => r.row_kind === 'bill_category');
              return (
                <div key={`tbl-${sec.key}`} style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
                  <div style={{ padding: '13px 18px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>{sec.title}</h3>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                          <th style={{ padding: '10px 14px', textAlign: 'center', width: '70px' }}>S.No</th>
                          <th style={{ padding: '10px 14px', textAlign: 'left' }}>Particulars</th>
                          <th style={{ padding: '10px 14px', textAlign: 'left' }}>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metaR.map((r, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: i % 2 === 0 ? '#fff' : '#F8FAFC' }}>
                            <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>{r.s_no || i + 1}</td>
                            <td style={{ padding: '9px 14px', fontWeight: '700', color: '#10183A' }}>{r.label_primary}</td>
                            <td style={{ padding: '9px 14px', fontWeight: '600', color: '#334155' }}>{r.details_text || '—'}</td>
                          </tr>
                        ))}
                        {catR.map((c, idx) => (
                          <tr key={`t-bc-${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                            {idx === 0 && (
                              <td rowSpan={catR.length + 1} style={{ padding: '12px 14px', fontWeight: '800', color: '#14245C', backgroundColor: '#EFF6FF', borderRight: '1px solid #E2E8F0' }}>
                                New Purchase Bills Categories
                              </td>
                            )}
                            <td style={{ padding: '8px 14px', fontWeight: '600', color: '#10183A' }}>{c.label_primary}</td>
                            {idx === 0 && (
                              <td rowSpan={catR.length + 1} style={{ padding: '14px', textAlign: 'center', fontSize: '20px', fontWeight: '900', color: '#14245C', backgroundColor: '#FFF8EB', borderLeft: '1px solid #E2E8F0' }}>
                                {fmtCount(mainStoreTotalCodes)}
                              </td>
                            )}
                          </tr>
                        ))}
                        <tr style={{ backgroundColor: '#10183A', color: '#F5A524', fontWeight: '900' }}>
                          <td style={{ padding: '10px 14px' }}>Total Asset Codes Created</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            }

            const countRows = rows.filter(r => r.row_kind === 'count');
            const secTotal = countRows.reduce((a, r) => a + Number(r.count_value || 0), 0);
            const hasCol2 = countRows.some(r => r.label_secondary) || sec.col2 !== '';

            return (
              <div key={`tbl-${sec.key}`} style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
                <div style={{ padding: '13px 18px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>{sec.title}</h3>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: '#2F4BB8' }}>{fmtCount(secTotal)} {sec.value_label}</span>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '10px 14px', textAlign: 'center', width: '70px' }}>S.No</th>
                        <th style={{ padding: '10px 14px', textAlign: 'left' }}>{sec.col1}</th>
                        {hasCol2 && <th style={{ padding: '10px 14px', textAlign: 'left' }}>{sec.col2 || 'Details'}</th>}
                        <th style={{ padding: '10px 14px', textAlign: 'right', width: '150px' }}>{sec.value_label}</th>
                        <th style={{ padding: '10px 14px', textAlign: 'right', width: '100px' }}>Share %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {countRows.map((r, i) => {
                        const val = Number(r.count_value || 0);
                        const pct = secTotal > 0 ? ((val / secTotal) * 100).toFixed(1) : '0.0';
                        return (
                          <tr key={i} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: i % 2 === 0 ? '#fff' : '#F8FAFC' }}>
                            <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>{r.s_no || i + 1}</td>
                            <td style={{ padding: '9px 14px', fontWeight: '700', color: '#10183A' }}>{r.label_primary}</td>
                            {hasCol2 && <td style={{ padding: '9px 14px', fontWeight: '600', color: '#334155' }}>{r.label_secondary || '—'}</td>}
                            <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C' }}>{fmtCount(val)}</td>
                            <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: '700', color: '#5A6590' }}>{pct}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ backgroundColor: '#10183A', color: '#ffffff', fontWeight: '900' }}>
                        <td colSpan={hasCol2 ? 3 : 2} style={{ padding: '11px 14px' }}>{sec.total_label}</td>
                        <td style={{ padding: '11px 14px', textAlign: 'right', color: '#F5A524', fontSize: '14.5px' }}>{fmtCount(secTotal)}</td>
                        <td style={{ padding: '11px 14px', textAlign: 'right', color: '#CBD5E1' }}>100%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Asset Audit Point Observation Tracker (Mail Communication Log) */}
      {(viewMode === 'table' || activeChartSection === 'all' || activeChartSection === 'observation_tracker' || !hasAnyData) && (
        <AssetAuditObservationPanel
          mode="dashboard"
          onOpenEntry={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
        />
      )}

      <DepartmentQuickLinksDock
        module="asset_audit"
        activePeriod={isAllMonths ? 'all' : (activePeriodObj?.id || activePeriod)}
        activePeriodObj={activePeriodObj}
        periods={matrixPeriods}
        currentUser={null}
        onRefresh={onRefreshAttachments}
      />
    </div>
  );
}
