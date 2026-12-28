import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft, SlidersHorizontal, Bus, Search, Download, Printer,
  X, Check, BarChart2, Table, Calendar, Bookmark, RotateCcw,
  RefreshCw, TrendingDown, Award
} from 'lucide-react';
import { formatINR, formatPeriodLabel } from '../../../utils/formatters';

const PRESET_STORAGE_KEY = 'transport_bus_compare_preset_v1';

const BRANCH_META = {
  University: { label: 'University Fleet', color: '#dc2626', bg: '#fee2e2', border: '#fecaca' },
  RPS: { label: 'RPS Branch', color: '#7c3aed', bg: '#f3e8ff', border: '#e9d5ff' },
  KPM: { label: 'KPM Branch', color: '#059669', bg: '#d1fae5', border: '#a7f3d0' },
  Common: { label: 'Common Fleet', color: '#d97706', bg: '#fef3c7', border: '#fde68a' }
};

const SERIES_COLORS = [
  '#14245C', '#2F4BB8', '#0FA3A3', '#18A058', '#E5A100',
  '#C2304F', '#7A4DE0', '#E8590C', '#0284c7', '#475569'
];

const METRIC_GROUPS = [
  {
    id: 'info',
    label: 'Vehicle Details',
    metrics: [
      { key: 'branch', label: 'Fleet / Branch', type: 'text' },
      { key: 'make', label: 'Make', type: 'text' },
      { key: 'model', label: 'Model / Year', type: 'text' },
      { key: 'route', label: 'Route', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'text' }
    ]
  },
  {
    id: 'expenses',
    label: 'Expenses (₹)',
    metrics: [
      { key: 'fuel_expenses', label: 'Fuel Expenses', type: 'currency', best: 'low' },
      { key: 'fc_cost', label: 'FC Cost', type: 'currency', best: 'low' },
      { key: 'statutory_cost', label: 'Statutory Cost', type: 'currency', best: 'low' },
      { key: 'repair_maintenance', label: 'Repair & Maintenance', type: 'currency', best: 'low' },
      { key: 'cctv_replacement', label: 'CCTV Replacement', type: 'currency', best: 'low' },
      { key: 'parking_fastag', label: 'Parking & Fastag', type: 'currency', best: 'low' },
      { key: 'employee_cost', label: 'Employee / Driver Cost', type: 'currency', best: 'low' },
      { key: 'other_cost', label: 'Other Cost', type: 'currency', best: 'low' },
      { key: 'emi_cost', label: 'EMI Cost', type: 'currency', best: 'low' },
      { key: 'total_excl_emi', label: 'Total (Excl. EMI)', type: 'currency', best: 'low', highlight: true },
      { key: 'total_expenses', label: 'Total Expenses', type: 'currency', best: 'low', highlight: true }
    ]
  },
  {
    id: 'operations',
    label: 'Operations & Efficiency',
    metrics: [
      { key: 'km_run', label: 'KM Run', type: 'number', unit: 'km', best: 'high' },
      { key: 'diesel_litres', label: 'Diesel Consumed', type: 'number', unit: 'L', best: 'low' },
      { key: 'mileage', label: 'Mileage', type: 'decimal', unit: 'km/L', best: 'high', highlight: true },
      { key: 'cost_per_km', label: 'Cost per KM', type: 'currencyDec', unit: '/km', best: 'low' },
      { key: 'fuel_per_km', label: 'Fuel Cost per KM', type: 'currencyDec', unit: '/km', best: 'low' },
      { key: 'avg_fuel_price', label: 'Avg Fuel Price', type: 'currencyDec', unit: '/L', best: 'low' }
    ]
  }
];

const ALL_METRICS = METRIC_GROUPS.flatMap((g) => g.metrics.map((m) => ({ ...m, group: g.label })));
const DEFAULT_METRIC_KEYS = [
  'branch', 'make', 'model', 'route',
  'fuel_expenses', 'repair_maintenance', 'employee_cost', 'statutory_cost', 'emi_cost', 'total_expenses',
  'km_run', 'diesel_litres', 'mileage', 'cost_per_km', 'fuel_per_km'
];

const EXPENSE_KEYS = [
  'fuel_expenses', 'fc_cost', 'statutory_cost', 'repair_maintenance',
  'cctv_replacement', 'parking_fastag', 'employee_cost', 'other_cost',
  'emi_cost', 'total_expenses'
];

const toNum = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(String(v).replace(/,/g, '').replace(/₹/g, '').trim());
  return Number.isFinite(n) ? n : 0;
};

const normBusId = (branch, vehicleNo) =>
  `${String(branch || '').trim().toUpperCase()}__${String(vehicleNo || '').toUpperCase().replace(/\s+/g, '')}`;

const enrichVehicleMetrics = (v) => {
  const fuel = toNum(v.fuel_expenses);
  const fc = toNum(v.fc_cost);
  const stat = toNum(v.statutory_cost);
  const rep = toNum(v.repair_maintenance);
  const cctv = toNum(v.cctv_replacement);
  const park = toNum(v.parking_fastag);
  const emp = toNum(v.employee_cost);
  const oth = toNum(v.other_cost);
  const emi = toNum(v.emi_cost);
  const rawTotal = toNum(v.total_expenses);
  const computedTotal = fuel + fc + stat + rep + cctv + park + emp + oth + emi;
  const total = rawTotal > 0 ? rawTotal : computedTotal;
  const totalExclEmi = Math.max(0, total - emi);
  const diesel = toNum(v.diesel_litres);
  const km = toNum(v.km_run);
  const mileage = diesel > 0 ? km / diesel : toNum(v.mileage);
  const costPerKm = km > 0 ? total / km : 0;
  const fuelPerKm = km > 0 ? fuel / km : 0;
  const avgFuelPrice = diesel > 0 ? fuel / diesel : 0;

  return {
    ...v,
    busId: normBusId(v.branch, v.vehicle_no),
    fuel_expenses: fuel,
    fc_cost: fc,
    statutory_cost: stat,
    repair_maintenance: rep,
    cctv_replacement: cctv,
    parking_fastag: park,
    employee_cost: emp,
    other_cost: oth,
    emi_cost: emi,
    total_expenses: total,
    total_excl_emi: totalExclEmi,
    diesel_litres: diesel,
    km_run: km,
    mileage: Number(mileage.toFixed(2)),
    cost_per_km: Number(costPerKm.toFixed(2)),
    fuel_per_km: Number(fuelPerKm.toFixed(2)),
    avg_fuel_price: Number(avgFuelPrice.toFixed(2))
  };
};

const formatMetricValue = (metric, val) => {
  if (metric.type === 'text') return String(val || '').trim() || '—';
  const n = toNum(val);
  if (n <= 0) return '—';
  if (metric.type === 'currency') return formatINR(n);
  if (metric.type === 'currencyDec') {
    return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${metric.unit || ''}`;
  }
  if (metric.type === 'decimal') {
    return `${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${metric.unit || ''}`.trim();
  }
  return `${Math.round(n).toLocaleString('en-IN')} ${metric.unit || ''}`.trim();
};

const formatMetricCsvValue = (metric, val) => {
  if (metric.type === 'text') return `"${String(val || '').replace(/"/g, '""')}"`;
  const n = toNum(val);
  if (metric.type === 'number') return String(Math.round(n));
  return n.toFixed(2);
};

export default function TransportBusComparisonSheet({
  isOpen,
  onClose,
  periods = [],
  initialPeriodId = null,
  initialBranch = 'all'
}) {
  const [periodMode, setPeriodMode] = useState(initialPeriodId ? String(initialPeriodId) : 'all');
  const [branchFilter, setBranchFilter] = useState(initialBranch || 'all');
  const [makeFilter, setMakeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('matrix'); // 'matrix' | 'charts' | 'monthly'
  const [monthlyMetricKey, setMonthlyMetricKey] = useState('total_expenses');
  const [selectedBusIds, setSelectedBusIds] = useState([]);
  const [selectedMetricKeys, setSelectedMetricKeys] = useState(DEFAULT_METRIC_KEYS);
  const [showFilters, setShowFilters] = useState(true);
  const [showMetricPicker, setShowMetricPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [byPeriodMap, setByPeriodMap] = useState({}); // { [pid]: enriched[] }
  const [presetMsg, setPresetMsg] = useState(null);
  const cacheRef = useRef({});
  const initSelectionDoneRef = useRef(false);

  // Sync defaults when opened
  useEffect(() => {
    if (!isOpen) return;
    initSelectionDoneRef.current = false;
    setPeriodMode(initialPeriodId ? String(initialPeriodId) : 'all');
    setBranchFilter(initialBranch || 'all');
    // Load local saved preset if present
    try {
      const savedRaw = localStorage.getItem(PRESET_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (Array.isArray(parsed.selectedMetricKeys) && parsed.selectedMetricKeys.length > 0) {
          setSelectedMetricKeys(parsed.selectedMetricKeys);
        }
        if (Array.isArray(parsed.selectedBusIds) && parsed.selectedBusIds.length > 0) {
          setSelectedBusIds(parsed.selectedBusIds);
          initSelectionDoneRef.current = true;
        }
        if (parsed.viewMode) setViewMode(parsed.viewMode);
      }
    } catch {
      // ignore corrupted localStorage preset
    }
  }, [isOpen, initialPeriodId, initialBranch]);

  // Escape key & scroll lock
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const sortedPeriods = useMemo(() => (Array.isArray(periods) ? periods : []), [periods]);

  // Fetch all periods' buses (cached per period id) for instant cross-branch & multi-month comparison
  useEffect(() => {
    if (!isOpen || sortedPeriods.length === 0) return;
    const missingPeriods = sortedPeriods.filter((p) => !cacheRef.current[String(p.id)]);
    if (missingPeriods.length === 0) {
      setByPeriodMap({ ...cacheRef.current });
      return;
    }

    let cancelled = false;
    setLoading(true);
    Promise.all(
      missingPeriods.map((p) =>
        fetch(`/api/transport/vehicles?period_id=${p.id}&branch=all`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => ({
            pid: String(p.id),
            list: Array.isArray(d?.vehicles) ? d.vehicles.map(enrichVehicleMetrics) : []
          }))
          .catch(() => ({ pid: String(p.id), list: [] }))
      )
    ).then((results) => {
      if (cancelled) return;
      results.forEach(({ pid, list }) => {
        cacheRef.current[pid] = list;
      });
      setByPeriodMap({ ...cacheRef.current });
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, sortedPeriods]);

  const handleRefreshData = () => {
    cacheRef.current = {};
    setByPeriodMap({});
    if (sortedPeriods.length === 0) return;
    setLoading(true);
    Promise.all(
      sortedPeriods.map((p) =>
        fetch(`/api/transport/vehicles?period_id=${p.id}&branch=all`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => ({
            pid: String(p.id),
            list: Array.isArray(d?.vehicles) ? d.vehicles.map(enrichVehicleMetrics) : []
          }))
          .catch(() => ({ pid: String(p.id), list: [] }))
      )
    ).then((results) => {
      results.forEach(({ pid, list }) => {
        cacheRef.current[pid] = list;
      });
      setByPeriodMap({ ...cacheRef.current });
      setLoading(false);
    });
  };

  // Aggregated or single-period bus roster
  const allBuses = useMemo(() => {
    if (periodMode !== 'all') {
      return byPeriodMap[periodMode] || [];
    }
    const agg = new Map();
    sortedPeriods.forEach((p) => {
      const list = byPeriodMap[String(p.id)] || [];
      list.forEach((v) => {
        if (!v.vehicle_no) return;
        const id = v.busId;
        if (!agg.has(id)) {
          agg.set(id, {
            ...v,
            months_recorded: (v.total_expenses > 0 || v.km_run > 0 || v.diesel_litres > 0) ? 1 : 0,
            remarksSet: new Set(v.remarks ? [v.remarks] : [])
          });
        } else {
          const prev = agg.get(id);
          EXPENSE_KEYS.forEach((k) => {
            prev[k] = toNum(prev[k]) + toNum(v[k]);
          });
          prev.diesel_litres = toNum(prev.diesel_litres) + toNum(v.diesel_litres);
          prev.km_run = toNum(prev.km_run) + toNum(v.km_run);
          if (!prev.make && v.make) prev.make = v.make;
          if (!prev.model && v.model) prev.model = v.model;
          if (!prev.route && v.route) prev.route = v.route;
          if (v.remarks) prev.remarksSet.add(v.remarks);
          if (v.total_expenses > 0 || v.km_run > 0 || v.diesel_litres > 0) {
            prev.months_recorded += 1;
          }
        }
      });
    });
    return Array.from(agg.values()).map((b) =>
      enrichVehicleMetrics({
        ...b,
        remarks: b.remarksSet ? Array.from(b.remarksSet).join(' | ') : (b.remarks || '')
      })
    );
  }, [periodMode, byPeriodMap, sortedPeriods]);

  const availableMakes = useMemo(() => {
    const set = new Set();
    allBuses.forEach((b) => {
      if (branchFilter !== 'all' && b.branch !== branchFilter) return;
      const m = String(b.make || '').trim();
      if (m) set.add(m);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allBuses, branchFilter]);

  const filteredPickerBuses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allBuses
      .filter((b) => {
        if (branchFilter !== 'all' && b.branch !== branchFilter) return false;
        if (makeFilter !== 'all' && String(b.make || '').trim() !== makeFilter) return false;
        if (!q) return true;
        return (
          String(b.vehicle_no || '').toLowerCase().includes(q) ||
          String(b.make || '').toLowerCase().includes(q) ||
          String(b.model || '').toLowerCase().includes(q) ||
          String(b.route || '').toLowerCase().includes(q) ||
          String(b.branch || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.total_expenses - a.total_expenses);
  }, [allBuses, branchFilter, makeFilter, searchQuery]);

  // Pre-select up to 3 active buses on first load if no saved preset exists
  useEffect(() => {
    if (!isOpen || initSelectionDoneRef.current || filteredPickerBuses.length === 0) return;
    const top3 = filteredPickerBuses.slice(0, 3).map((b) => b.busId);
    setSelectedBusIds(top3);
    initSelectionDoneRef.current = true;
  }, [isOpen, filteredPickerBuses]);

  const selectedBuses = useMemo(() => {
    const map = new Map(allBuses.map((b) => [b.busId, b]));
    return selectedBusIds.map((id) => map.get(id)).filter(Boolean);
  }, [allBuses, selectedBusIds]);

  const activeMetrics = useMemo(
    () => ALL_METRICS.filter((m) => selectedMetricKeys.includes(m.key)),
    [selectedMetricKeys]
  );

  const activePeriodLabel = useMemo(() => {
    if (periodMode === 'all') return `All Months (${sortedPeriods.length} cycles)`;
    const p = sortedPeriods.find((x) => String(x.id) === periodMode);
    return p ? (p.period_label || formatPeriodLabel(p)) : 'Selected Month';
  }, [periodMode, sortedPeriods]);

  const toggleBus = (busId) => {
    setSelectedBusIds((prev) =>
      prev.includes(busId) ? prev.filter((id) => id !== busId) : [...prev, busId]
    );
  };

  const toggleMetric = (key) => {
    setSelectedMetricKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const selectPresetTop = (mode) => {
    const pool = [...filteredPickerBuses];
    if (mode === 'top_expense') {
      pool.sort((a, b) => b.total_expenses - a.total_expenses);
      setSelectedBusIds(pool.slice(0, 3).map((b) => b.busId));
    } else if (mode === 'top_mileage') {
      pool.sort((a, b) => b.mileage - a.mileage);
      setSelectedBusIds(pool.filter((b) => b.mileage > 0).slice(0, 3).map((b) => b.busId));
    } else if (mode === 'low_mileage') {
      pool.sort((a, b) => a.mileage - b.mileage);
      setSelectedBusIds(pool.filter((b) => b.mileage > 0).slice(0, 3).map((b) => b.busId));
    }
  };

  const handleSavePreset = () => {
    try {
      localStorage.setItem(
        PRESET_STORAGE_KEY,
        JSON.stringify({ selectedBusIds, selectedMetricKeys, viewMode })
      );
      setPresetMsg('Custom comparison sheet saved locally in your browser.');
      setTimeout(() => setPresetMsg(null), 3000);
    } catch {
      setPresetMsg('Could not save preset in browser storage.');
    }
  };

  const handleResetPreset = () => {
    try {
      localStorage.removeItem(PRESET_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSelectedMetricKeys(DEFAULT_METRIC_KEYS);
    setBranchFilter('all');
    setMakeFilter('all');
    setSearchQuery('');
    setViewMode('matrix');
    setSelectedBusIds(allBuses.slice(0, 3).map((b) => b.busId));
    setPresetMsg('Reset to default comparison sheet.');
    setTimeout(() => setPresetMsg(null), 2500);
  };

  const handleExportCSV = () => {
    if (selectedBuses.length === 0) return;
    const headers = [
      '"Metric"',
      ...selectedBuses.map((b) => `"${b.vehicle_no} (${b.branch})"`),
      '"Average"',
      '"Total"'
    ];
    const csvRows = activeMetrics.map((m) => {
      const vals = selectedBuses.map((b) => b[m.key]);
      let avgCell = '""';
      let totCell = '""';
      if (m.type !== 'text') {
        const nums = vals.map(toNum);
        const tot = nums.reduce((a, c) => a + c, 0);
        const nonZero = nums.filter((n) => n > 0);
        const avg = nonZero.length > 0 ? nonZero.reduce((a, c) => a + c, 0) / nonZero.length : 0;
        avgCell = avg.toFixed(2);
        totCell = m.type === 'currencyDec' || m.type === 'decimal' ? '""' : tot.toFixed(2);
      }
      return [`"${m.label}"`, ...vals.map((v) => formatMetricCsvValue(m, v)), avgCell, totCell].join(',');
    });
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...csvRows].join('\n');
    const a = document.createElement('a');
    a.setAttribute('href', encodeURI(csv));
    a.setAttribute('download', `Bus_Comparison_Sheet_${periodMode === 'all' ? 'All_Months' : activePeriodLabel.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!isOpen) return null;

  const monthlyMetricObj = ALL_METRICS.find((m) => m.key === monthlyMetricKey) || ALL_METRICS.find((m) => m.key === 'total_expenses');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bus Comparison Sheet - Advanced Filter"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: '#F3F5FA',
        overflowY: 'auto',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Top Sticky Page Header */}
      <div className="bus-compare-header" style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        backgroundColor: '#14245C',
        color: '#ffffff',
        padding: '14px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        borderBottom: '3px solid #F5A524',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.18)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '7px 12px', borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff', fontSize: '12px', fontWeight: '800', cursor: 'pointer'
            }}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <div style={{
            width: '38px', height: '38px', borderRadius: '10px',
            backgroundColor: '#F5A524', color: '#14245C',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <SlidersHorizontal size={18} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', letterSpacing: '-0.01em' }}>
              Bus Comparison Sheet — Advanced Filter
            </h1>
            <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#cbd5e1', fontWeight: '600' }}>
              {activePeriodLabel} · {selectedBuses.length} bus{selectedBuses.length === 1 ? '' : 'es'} selected · {activeMetrics.length} metrics · Local Custom Sheet
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleRefreshData}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 11px',
              borderRadius: '8px', border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff',
              fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleSavePreset}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px',
              borderRadius: '8px', border: '1px solid rgba(245,165,36,0.5)',
              backgroundColor: 'rgba(245,165,36,0.16)', color: '#FCD34D',
              fontSize: '12px', fontWeight: '800', cursor: 'pointer'
            }}
            title="Save selected buses & custom columns locally in this browser"
          >
            <Bookmark size={13} />
            <span>Save Preset</span>
          </button>
          <button
            type="button"
            onClick={handleResetPreset}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 11px',
              borderRadius: '8px', border: '1px solid rgba(255,255,255,0.25)',
              backgroundColor: 'transparent', color: '#e2e8f0',
              fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px',
              borderRadius: '8px', border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.14)', color: '#ffffff',
              fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <Printer size={13} />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={selectedBuses.length === 0}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 14px',
              borderRadius: '8px', border: 'none',
              backgroundColor: selectedBuses.length === 0 ? '#64748b' : '#F5A524',
              color: '#14245C', fontSize: '12px', fontWeight: '800',
              cursor: selectedBuses.length === 0 ? 'not-allowed' : 'pointer'
            }}
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Body Container */}
      <div style={{ padding: '18px 24px 36px 24px', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1600px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
        {presetMsg && (
          <div style={{
            padding: '9px 14px', borderRadius: '10px',
            backgroundColor: '#E4F6EC', border: '1px solid #a7f3d0', color: '#0F6B3A',
            fontSize: '12.5px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '7px'
          }}>
            <Check size={15} />
            <span>{presetMsg}</span>
          </div>
        )}

        {/* Filters & Bus Selection Card */}
        <div style={{
          backgroundColor: '#ffffff', borderRadius: '16px',
          border: '1px solid #E1E6F2', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '12px 18px', backgroundColor: '#F8FAFC', borderBottom: showFilters ? '1px solid #E1E6F2' : 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Bus size={15} /> Select Buses to Compare ({selectedBuses.length} selected / {filteredPickerBuses.length} shown)
              </span>
              <button
                type="button"
                onClick={() => selectPresetTop('top_expense')}
                style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#14245C', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
              >
                Top 3 Expense
              </button>
              <button
                type="button"
                onClick={() => selectPresetTop('top_mileage')}
                style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #bbf7d0', backgroundColor: '#f0fdf4', color: '#166534', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
              >
                Top 3 Mileage
              </button>
              <button
                type="button"
                onClick={() => selectPresetTop('low_mileage')}
                style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
              >
                Lowest 3 Mileage
              </button>
              {selectedBuses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedBusIds([])}
                  style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #fecaca', backgroundColor: '#fff', color: '#b91c1c', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                >
                  Clear Buses
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setShowMetricPicker((p) => !p)}
                style={{
                  padding: '5px 11px', borderRadius: '8px',
                  border: showMetricPicker ? '1px solid #14245C' : '1px solid #cbd5e1',
                  backgroundColor: showMetricPicker ? '#14245C' : '#ffffff',
                  color: showMetricPicker ? '#ffffff' : '#14245C',
                  fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
                }}
              >
                Custom Columns ({activeMetrics.length}/{ALL_METRICS.length})
              </button>
              <button
                type="button"
                onClick={() => setShowFilters((p) => !p)}
                style={{
                  padding: '5px 11px', borderRadius: '8px',
                  border: '1px solid #cbd5e1', backgroundColor: '#ffffff',
                  color: '#475569', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
                }}
              >
                {showFilters ? 'Hide Picker' : 'Show Picker'}
              </button>
            </div>
          </div>

          {showFilters && (
            <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Controls Row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={14} color="#64748b" />
                  <select
                    value={periodMode}
                    onChange={(e) => setPeriodMode(e.target.value)}
                    style={{
                      padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1',
                      fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#fff'
                    }}
                  >
                    <option value="all">All Months (Cumulative)</option>
                    {sortedPeriods.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.period_label || formatPeriodLabel(p)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Branch Chips */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                  {['all', 'University', 'RPS', 'KPM', 'Common'].map((b) => {
                    const active = branchFilter === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => { setBranchFilter(b); setMakeFilter('all'); }}
                        style={{
                          padding: '5px 11px', borderRadius: '999px',
                          border: active ? '1px solid #14245C' : '1px solid #cbd5e1',
                          backgroundColor: active ? '#14245C' : '#F8FAFC',
                          color: active ? '#ffffff' : '#334155',
                          fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
                        }}
                      >
                        {b === 'all' ? 'All Fleets' : b}
                      </button>
                    );
                  })}
                </div>

                {/* Make Dropdown */}
                <select
                  value={makeFilter}
                  onChange={(e) => setMakeFilter(e.target.value)}
                  style={{
                    padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1',
                    fontSize: '12px', fontWeight: '600', color: '#334155', backgroundColor: '#fff'
                  }}
                >
                  <option value="all">All Makes ({availableMakes.length})</option>
                  {availableMakes.map((mk) => (
                    <option key={mk} value={mk}>{mk}</option>
                  ))}
                </select>

                {/* Bus Search */}
                <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '280px' }}>
                  <Search size={13} color="#64748b" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    placeholder="Search reg no, make, model..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%', padding: '6px 10px 6px 30px', borderRadius: '8px',
                      border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600',
                      color: '#0f172a', boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              {/* Bus Checkbox Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
                gap: '8px',
                maxHeight: '190px',
                overflowY: 'auto',
                padding: '4px 2px'
              }}>
                {loading && filteredPickerBuses.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: '#64748b', padding: '14px' }}>Loading buses from database...</div>
                ) : filteredPickerBuses.length === 0 ? (
                  <div style={{ fontSize: '12.5px', color: '#64748b', padding: '14px' }}>No buses match the current filter.</div>
                ) : filteredPickerBuses.map((bus) => {
                  const isSel = selectedBusIds.includes(bus.busId);
                  const bMeta = BRANCH_META[bus.branch] || { label: bus.branch, color: '#334155', bg: '#f1f5f9', border: '#cbd5e1' };
                  return (
                    <button
                      key={bus.busId}
                      type="button"
                      onClick={() => toggleBus(bus.busId)}
                      style={{
                        display: 'flex', flexDirection: 'column', gap: '3px',
                        padding: '8px 10px', borderRadius: '10px', textAlign: 'left',
                        border: isSel ? '2px solid #14245C' : '1px solid #e2e8f0',
                        backgroundColor: isSel ? '#EEF2FF' : '#ffffff',
                        cursor: 'pointer', transition: 'all 0.12s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', width: '100%' }}>
                        <span style={{ fontSize: '12px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {bus.vehicle_no || '—'}
                        </span>
                        <span style={{
                          padding: '1px 6px', borderRadius: '999px', fontSize: '9.5px', fontWeight: '800',
                          backgroundColor: bMeta.bg, color: bMeta.color, border: `1px solid ${bMeta.border}`, flexShrink: 0
                        }}>
                          {bus.branch}
                        </span>
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {[bus.make, bus.model].filter(Boolean).join(' · ') || '—'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: '700', color: '#334155', marginTop: '2px' }}>
                        <span>{bus.total_expenses > 0 ? formatINR(bus.total_expenses) : '₹0'}</span>
                        <span style={{ color: '#0F6B3A' }}>{bus.mileage > 0 ? `${bus.mileage.toFixed(2)} km/L` : '—'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom Metric / Column Picker */}
          {showMetricPicker && (
            <div style={{ padding: '14px 18px', borderTop: '1px solid #E1E6F2', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#14245C' }}>Choose Custom Comparison Details</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setSelectedMetricKeys(ALL_METRICS.map((m) => m.key))} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>All Details</button>
                  <button type="button" onClick={() => setSelectedMetricKeys(METRIC_GROUPS[1].metrics.map((m) => m.key))} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>Expenses Only</button>
                  <button type="button" onClick={() => setSelectedMetricKeys(['branch', 'make', 'model', 'fuel_expenses', 'km_run', 'diesel_litres', 'mileage', 'cost_per_km', 'fuel_per_km', 'avg_fuel_price'])} style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>Fuel &amp; Mileage</button>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {METRIC_GROUPS.map((grp) => (
                  <div key={grp.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#475569', minWidth: '150px' }}>{grp.label}:</span>
                    {grp.metrics.map((m) => {
                      const on = selectedMetricKeys.includes(m.key);
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => toggleMetric(m.key)}
                          style={{
                            padding: '4px 10px', borderRadius: '999px',
                            border: on ? '1px solid #14245C' : '1px solid #cbd5e1',
                            backgroundColor: on ? '#14245C' : '#ffffff',
                            color: on ? '#ffffff' : '#475569',
                            fontSize: '11px', fontWeight: '700', cursor: 'pointer'
                          }}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* View Switcher Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'inline-flex', backgroundColor: '#ffffff', border: '1px solid #E1E6F2', borderRadius: '10px', padding: '3px', gap: '3px' }}>
            {[
              { id: 'matrix', label: 'Comparison Matrix Sheet', Icon: Table },
              { id: 'charts', label: 'Visual Comparison Charts', Icon: BarChart2 },
              { id: 'monthly', label: 'Month-by-Month Trend', Icon: Calendar }
            ].map(({ id, label, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                    padding: '7px 14px', borderRadius: '8px', border: 'none',
                    backgroundColor: active ? '#14245C' : 'transparent',
                    color: active ? '#ffffff' : '#475569',
                    fontSize: '12px', fontWeight: '800', cursor: 'pointer'
                  }}
                >
                  <Icon size={14} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {viewMode === 'monthly' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>Metric:</span>
              <select
                value={monthlyMetricKey}
                onChange={(e) => setMonthlyMetricKey(e.target.value)}
                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#fff' }}
              >
                {ALL_METRICS.filter((m) => m.type !== 'text').map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </select>
            </div>
          )}

          {viewMode === 'matrix' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Award size={13} color="#0F6B3A" /> Best (Lowest cost / Highest mileage &amp; km)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <TrendingDown size={13} color="#A32626" /> Highest cost / Lowest mileage
              </span>
            </div>
          )}
        </div>

        {/* Empty State */}
        {selectedBuses.length === 0 ? (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1.5px dashed #cbd5e1', padding: '48px 24px', textAlign: 'center' }}>
            <Bus size={34} color="#94a3b8" style={{ marginBottom: '10px' }} />
            <h3 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: '800', color: '#14245C' }}>Select at least one bus to compare</h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Use the bus picker above or click &quot;Top 3 Expense&quot; / &quot;Top 3 Mileage&quot; to build your custom comparison sheet.</p>
          </div>
        ) : (
          <>
            {/* VIEW 1: MATRIX SHEET */}
            {viewMode === 'matrix' && (
              <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', overflow: 'hidden', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: `${340 + selectedBuses.length * 170 + 230}px` }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '12px 16px', textAlign: 'left', position: 'sticky', left: 0, backgroundColor: '#14245C', zIndex: 10, minWidth: '215px', borderRight: '1px solid rgba(255,255,255,0.12)' }}>
                          Metric / Detail
                        </th>
                        {selectedBuses.map((bus, bi) => {
                          const bMeta = BRANCH_META[bus.branch] || { bg: '#f1f5f9', color: '#334155' };
                          return (
                            <th key={bus.busId} style={{ padding: '10px 14px', textAlign: 'right', minWidth: '165px', borderRight: '1px solid rgba(255,255,255,0.1)', borderTop: `4px solid ${SERIES_COLORS[bi % SERIES_COLORS.length]}` }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                <span style={{ padding: '1px 7px', borderRadius: '999px', fontSize: '9.5px', fontWeight: '800', backgroundColor: bMeta.bg, color: bMeta.color }}>
                                  {bus.branch}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleBus(bus.busId)}
                                  style={{ background: 'rgba(255,255,255,0.14)', border: 'none', borderRadius: '4px', color: '#fff', cursor: 'pointer', padding: '2px 4px', display: 'inline-flex' }}
                                  title="Remove bus from sheet"
                                >
                                  <X size={11} />
                                </button>
                              </div>
                              <div style={{ fontSize: '13px', fontWeight: '800', color: '#F5A524', marginTop: '4px' }}>
                                {bus.vehicle_no}
                              </div>
                              <div style={{ fontSize: '10px', fontWeight: '600', color: '#cbd5e1', marginTop: '1px' }}>
                                {[bus.make, bus.model].filter(Boolean).join(' · ') || '—'}
                              </div>
                            </th>
                          );
                        })}
                        <th style={{ padding: '12px 14px', textAlign: 'right', minWidth: '115px', backgroundColor: '#1E3A8A', color: '#93c5fd', borderLeft: '2px solid rgba(255,255,255,0.2)' }}>
                          Average
                        </th>
                        <th style={{ padding: '12px 14px', textAlign: 'right', minWidth: '120px', backgroundColor: '#0F172A', color: '#F5A524' }}>
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeMetrics.map((m, mi) => {
                        const isNum = m.type !== 'text';
                        const vals = selectedBuses.map((b) => toNum(b[m.key]));
                        const posVals = vals.filter((n) => n > 0);
                        const minV = posVals.length > 1 ? Math.min(...posVals) : null;
                        const maxV = posVals.length > 1 ? Math.max(...posVals) : null;
                        const allEqual = minV !== null && maxV !== null && minV === maxV;
                        const avgV = posVals.length > 0 ? posVals.reduce((a, c) => a + c, 0) / posVals.length : 0;
                        const totV = vals.reduce((a, c) => a + c, 0);
                        const isAdditive = m.type === 'currency' || m.type === 'number';

                        return (
                          <tr
                            key={m.key}
                            style={{
                              backgroundColor: m.highlight ? '#F8FAFC' : (mi % 2 === 0 ? '#ffffff' : '#fcfcfd'),
                              borderBottom: m.highlight ? '2px solid #cbd5e1' : '1px solid #e2e8f0'
                            }}
                          >
                            <td style={{
                              padding: m.highlight ? '11px 16px' : '9px 16px',
                              fontWeight: m.highlight ? '900' : '700',
                              color: m.highlight ? '#14245C' : '#334155',
                              position: 'sticky', left: 0,
                              backgroundColor: m.highlight ? '#F8FAFC' : (mi % 2 === 0 ? '#ffffff' : '#fcfcfd'),
                              zIndex: 5, borderRight: '1px solid #e2e8f0'
                            }}>
                              <div>{m.label}</div>
                              <div style={{ fontSize: '9.5px', fontWeight: '600', color: '#94a3b8' }}>{m.group}</div>
                            </td>
                            {selectedBuses.map((bus) => {
                              const rawVal = bus[m.key];
                              const nv = toNum(rawVal);
                              const isBest = isNum && !allEqual && nv > 0 && ((m.best === 'low' && nv === minV) || (m.best === 'high' && nv === maxV));
                              const isWorst = isNum && !allEqual && nv > 0 && ((m.best === 'low' && nv === maxV) || (m.best === 'high' && nv === minV));
                              const cellBg = isBest ? '#E4F6EC' : (isWorst ? '#FDE8EC' : 'transparent');
                              const cellColor = isBest ? '#0F6B3A' : (isWorst ? '#A32626' : (m.highlight ? '#14245C' : '#0f172a'));
                              return (
                                <td
                                  key={`${m.key}-${bus.busId}`}
                                  style={{
                                    padding: m.highlight ? '11px 14px' : '9px 14px',
                                    textAlign: m.type === 'text' ? 'left' : 'right',
                                    fontWeight: m.highlight || isBest || isWorst ? '800' : '600',
                                    backgroundColor: cellBg,
                                    color: nv <= 0 && isNum ? '#94a3b8' : cellColor,
                                    borderRight: '1px solid #f1f5f9',
                                    whiteSpace: m.key === 'remarks' ? 'normal' : 'nowrap'
                                  }}
                                >
                                  {formatMetricValue(m, rawVal)}
                                </td>
                              );
                            })}
                            <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: '700', color: '#1E3A8A', backgroundColor: '#EFF6FF', borderLeft: '2px solid #cbd5e1', whiteSpace: 'nowrap' }}>
                              {isNum && avgV > 0 ? formatMetricValue(m, avgV) : '—'}
                            </td>
                            <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C', backgroundColor: '#F1F5F9', whiteSpace: 'nowrap' }}>
                              {isAdditive && totV > 0 ? formatMetricValue(m, totV) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* VIEW 2: VISUAL CHARTS */}
            {viewMode === 'charts' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '16px' }}>
                {['total_expenses', 'fuel_expenses', 'repair_maintenance', 'mileage', 'km_run', 'cost_per_km'].map((mk) => {
                  const metric = ALL_METRICS.find((x) => x.key === mk);
                  if (!metric) return null;
                  const maxVal = Math.max(...selectedBuses.map((b) => toNum(b[mk])), 1);
                  return (
                    <div key={mk} style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                        <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>{metric.label}</h3>
                        <span style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b' }}>
                          {metric.best === 'high' ? 'Higher is better' : 'Lower is better'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {selectedBuses.map((bus, bi) => {
                          const v = toNum(bus[mk]);
                          const pct = Math.max(0, Math.min(100, (v / maxVal) * 100));
                          return (
                            <div key={`${mk}-${bus.busId}`} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', color: '#0f172a' }}>
                                <span>{bus.vehicle_no} <span style={{ color: '#64748b', fontWeight: '600', fontSize: '10.5px' }}>({bus.branch})</span></span>
                                <span>{formatMetricValue(metric, v)}</span>
                              </div>
                              <div style={{ height: '10px', borderRadius: '999px', backgroundColor: '#EEF2F7', overflow: 'hidden' }}>
                                <div style={{ width: `${pct}%`, height: '100%', borderRadius: '999px', backgroundColor: SERIES_COLORS[bi % SERIES_COLORS.length], transition: 'width 0.25s ease' }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* VIEW 3: MONTH-BY-MONTH TREND */}
            {viewMode === 'monthly' && monthlyMetricObj && (
              <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', overflow: 'hidden', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
                <div style={{ padding: '12px 18px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2', fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
                  {monthlyMetricObj.label} — Month-by-Month Comparison ({sortedPeriods.length} months)
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '820px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '11px 14px', textAlign: 'left', minWidth: '185px' }}>Bus / Vehicle</th>
                        <th style={{ padding: '11px 10px', textAlign: 'center', width: '95px' }}>Fleet</th>
                        {sortedPeriods.map((p) => (
                          <th key={p.id} style={{ padding: '11px 12px', textAlign: 'right', minWidth: '105px' }}>
                            {p.period_label || formatPeriodLabel(p)}
                          </th>
                        ))}
                        <th style={{ padding: '11px 12px', textAlign: 'right', minWidth: '115px', backgroundColor: '#1E3A8A', color: '#93c5fd' }}>Average</th>
                        <th style={{ padding: '11px 14px', textAlign: 'right', minWidth: '120px', backgroundColor: '#0F172A', color: '#F5A524' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedBuses.map((bus, bi) => {
                        const monthVals = sortedPeriods.map((p) => {
                          const match = (byPeriodMap[String(p.id)] || []).find((x) => x.busId === bus.busId);
                          return match ? toNum(match[monthlyMetricObj.key]) : 0;
                        });
                        const nonZero = monthVals.filter((n) => n > 0);
                        const avgV = nonZero.length > 0 ? nonZero.reduce((a, c) => a + c, 0) / nonZero.length : 0;
                        const totV = monthVals.reduce((a, c) => a + c, 0);
                        const isAdditive = monthlyMetricObj.type === 'currency' || monthlyMetricObj.type === 'number';
                        return (
                          <tr key={`mo-${bus.busId}`} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: bi % 2 === 0 ? '#fff' : '#f8fafc' }}>
                            <td style={{ padding: '10px 14px', fontWeight: '800', color: '#0f172a' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: SERIES_COLORS[bi % SERIES_COLORS.length], flexShrink: 0 }} />
                                <span>{bus.vehicle_no}</span>
                              </div>
                            </td>
                            <td style={{ padding: '10px', textAlign: 'center', fontWeight: '700', color: '#475569' }}>{bus.branch}</td>
                            {monthVals.map((mv, mi) => (
                              <td key={`${bus.busId}-${sortedPeriods[mi].id}`} style={{ padding: '10px 12px', textAlign: 'right', fontWeight: mv > 0 ? '600' : '400', color: mv > 0 ? '#0f172a' : '#94a3b8' }}>
                                {formatMetricValue(monthlyMetricObj, mv)}
                              </td>
                            ))}
                            <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: '700', color: '#1E3A8A', backgroundColor: '#EFF6FF' }}>
                              {avgV > 0 ? formatMetricValue(monthlyMetricObj, avgV) : '—'}
                            </td>
                            <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C', backgroundColor: '#F1F5F9' }}>
                              {isAdditive && totV > 0 ? formatMetricValue(monthlyMetricObj, totV) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
