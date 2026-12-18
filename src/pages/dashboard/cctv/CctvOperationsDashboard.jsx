import React, { useState, useEffect, useMemo } from 'react';
import { formatINR } from '../../../utils/formatters';
import {
  Download, RefreshCw,
  Search, Layers, ArrowRight, ArrowLeft,
  Wifi, ShieldCheck, VideoOff, AlertTriangle,
  Server, Fingerprint, X
} from 'lucide-react';
import { CANONICAL_CCTV_PARAMETERS } from '../../data_entry/CctvSpreadsheetEntry';
import MonthlyAttachmentsDashboardSection from '../../../components/attachments/MonthlyAttachmentsDashboardSection';
import YearMonthFilter from '../../../components/common/YearMonthFilter';
import ModuleHeaderBadge from '../../../components/common/ModuleHeaderBadge';
import './CctvOperationsDashboard.css';

const DOMAIN_COLORS = {
  Projects: { hex: '#2F4BB8', bg: '#EAF0FF' },
  Complaints: { hex: '#C2304F', bg: '#FDECEF' },
  'Service request': { hex: '#0FA3A3', bg: '#E6F7F7' },
  PPM: { hex: '#18A058', bg: '#E4F6EC' },
  'Quality Issues': { hex: '#7A4DE0', bg: '#EFE9FB' },
  Expenses: { hex: '#F5A524', bg: '#14245C' },
  'Budget Tracking': { hex: '#E8590C', bg: '#FFF0E6' }
};

function SvgDonut({ segments, size = 138, radius = 50, strokeWidth = 14, centerTop, centerBottom, ariaLabel }) {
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
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EDF0F8" strokeWidth={strokeWidth} />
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
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        );
      })}
      {centerTop && (
        <text
          x={size / 2}
          y={centerBottom ? size / 2 - 2 : size / 2 + 5}
          textAnchor="middle"
          fill="#10183A"
          fontSize="16"
          fontWeight="800"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          {centerTop}
        </text>
      )}
      {centerBottom && (
        <text
          x={size / 2}
          y={size / 2 + 15}
          textAnchor="middle"
          fill="#5A6590"
          fontSize="10"
          fontWeight="800"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          {centerBottom}
        </text>
      )}
    </svg>
  );
}

function CctvCameraGlyph({ size = 26, color = '#FFFFFF', style = {} }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flexShrink: 0, ...style }}>
      <path d="M5 10.5L23.5 5.5L26 13.5L9.5 18.5L5 10.5Z" fill={color} />
      <path d="M24.2 8.5L29 7.2L29.8 11.4L25.5 12.6L24.2 8.5Z" fill={color} opacity="0.88" />
      <path d="M12.5 17.6V22.5H7V26.5H10V24.5H15V16.8L12.5 17.6Z" fill={color} opacity="0.9" />
      <circle cx="9.2" cy="13.2" r="1.4" fill="#14245C" />
    </svg>
  );
}

function CardWatermarkCamera({ color = '#FFFFFF', opacity = 0.14 }) {
  return (
    <svg
      width="86"
      height="78"
      viewBox="0 0 96 86"
      fill="none"
      aria-hidden="true"
      style={{
        position: 'absolute',
        right: '14px',
        bottom: '8px',
        pointerEvents: 'none',
        opacity
      }}
    >
      <path d="M14 29L68 13L76 35L25 51L14 29Z" fill={color} />
      <path d="M68 18L84 14L88 28L74 32L68 18Z" fill={color} />
      <ellipse cx="19" cy="40" rx="8" ry="12" transform="rotate(-18 19 40)" fill={color} />
      <path d="M40 46V64H25V76H33V70H48V44L40 46Z" fill={color} />
      <rect x="20" y="61" width="12" height="17" rx="3" fill={color} />
    </svg>
  );
}

function CardWatermarkBars() {
  return (
    <svg
      width="88"
      height="70"
      viewBox="0 0 88 70"
      fill="none"
      aria-hidden="true"
      style={{
        position: 'absolute',
        right: '16px',
        bottom: '12px',
        pointerEvents: 'none',
        opacity: 0.34
      }}
    >
      <rect x="6" y="46" width="10" height="18" rx="4" fill="#22C55E" opacity="0.35" />
      <rect x="21" y="38" width="10" height="26" rx="4" fill="#22C55E" opacity="0.5" />
      <rect x="36" y="29" width="10" height="35" rx="4" fill="#22C55E" opacity="0.68" />
      <rect x="51" y="19" width="10" height="45" rx="4" fill="#22C55E" opacity="0.82" />
      <rect x="66" y="8" width="10" height="56" rx="4" fill="#16A34A" opacity="0.95" />
    </svg>
  );
}

function CardWatermarkLock() {
  return (
    <svg
      width="74"
      height="78"
      viewBox="0 0 74 78"
      fill="none"
      aria-hidden="true"
      style={{
        position: 'absolute',
        right: '18px',
        bottom: '10px',
        pointerEvents: 'none',
        opacity: 0.28
      }}
    >
      <path
        d="M22 33V23C22 14.7 28.7 8 37 8C45.3 8 52 14.7 52 23V33"
        stroke="#6366F1"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <rect x="13" y="32" width="48" height="38" rx="10" fill="#818CF8" />
      <circle cx="37" cy="49" r="4.5" fill="#EEF2FF" />
      <rect x="34.8" y="51" width="4.4" height="9" rx="2.2" fill="#EEF2FF" />
    </svg>
  );
}

const getHeatmapColor = (isHoliday, offline, total) => {
  if (isHoliday) return '#E1E6F2';
  const tot = Number(total || 0);
  const off = Number(offline || 0);
  if (off <= 0 || tot <= 0) return '#CDEFD9';
  const pct = (off / tot) * 100;
  if (pct < 2) return '#FFE3BD';
  if (pct <= 5) return '#F9B66B';
  return '#E8574A';
};

export default function CctvOperationsDashboard({
  computedMatrix,
  periods = [],
  activePeriod,
  setActivePeriod,
  onOpenDataEntry,
  handleExportReport,
  attachmentsSummary = {},
  onRefreshAttachments
}) {
  const [entriesMap, setEntriesMap] = useState({});
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [masterParams, setMasterParams] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSection, setSelectedSection] = useState('ALL');
  const [viewMode, setViewMode] = useState('charts');

  const [periodAttachments, setPeriodAttachments] = useState([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);

  const [cameraStatusData, setCameraStatusData] = useState({
    locations: [],
    incidents: [],
    all_incidents: [],
    incident_counts_by_period: {},
    daily_matrix: [],
    period: null
  });
  const [showCameraDetailsPage, setShowCameraDetailsPage] = useState(false);

  const [checklistsSummary, setChecklistsSummary] = useState({ period: null, checklists: {} });
  const [activeChecklistModal, setActiveChecklistModal] = useState(null); // null | 'nvr' | 'warden' | 'zkteco'
  const [checklistSearch, setChecklistSearch] = useState('');

  const fetchChecklistsSummary = () => {
    const qs = activePeriod && activePeriod !== 'all' ? `?period_id=${Number(activePeriod)}` : '';
    fetch(`/api/cctv/checklists/summary${qs}`)
      .then((res) => res.json())
      .then((d) => {
        if (d?.status === 'ok') {
          setChecklistsSummary({ period: d.period || null, checklists: d.checklists || {} });
        }
      })
      .catch((err) => console.warn('[CctvDash] Checklists summary fetch notice:', err));
  };

  const fetchCameraStatus = () => {
    const qs = activePeriod && activePeriod !== 'all' ? `?period_id=${Number(activePeriod)}` : '';
    fetch(`/api/cctv/camera-status${qs}`)
      .then((res) => res.json())
      .then((d) => {
        if (d?.status === 'ok') {
          setCameraStatusData({
            locations: d.locations || [],
            incidents: d.incidents || [],
            all_incidents: d.all_incidents || [],
            incident_counts_by_period: d.incident_counts_by_period || {},
            daily_matrix: d.daily_matrix || [],
            period: d.period || null
          });
        }
      })
      .catch((err) => console.warn('[CctvDash] Camera status fetch notice:', err));
  };

  useEffect(() => {
    fetchCameraStatus();
    fetchChecklistsSummary();
  }, [activePeriod]);

  useEffect(() => {
    fetch('/api/cctv/parameters')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setMasterParams(data);
        }
      })
      .catch(err => console.warn('[CctvDash] Parameters fetch error:', err));
  }, []);

  const parameters = useMemo(() => {
    return masterParams.length > 0 ? masterParams : CANONICAL_CCTV_PARAMETERS;
  }, [masterParams]);

  const fetchAllEntries = async () => {
    try {
      setLoadingEntries(true);
      const res = await fetch('/api/cctv/entries');
      const data = await res.json();
      if (data && data.status === 'success' && Array.isArray(data.data)) {
        const map = {};
        data.data.forEach(item => {
          map[item.period_id] = item;
        });
        setEntriesMap(map);
      }
    } catch (err) {
      console.error('[CctvDash] Fetch entries error:', err);
    } finally {
      setLoadingEntries(false);
    }
  };

  useEffect(() => {
    fetchAllEntries();
  }, []);

  const fetchPeriodAttachments = async () => {
    try {
      setLoadingAttachments(true);
      const url = (activePeriod && activePeriod !== 'all')
        ? `/api/attachments?module=cctv&period_id=${activePeriod}`
        : `/api/attachments?module=cctv`;
      const res = await fetch(url);
      const data = await res.json();
      if (data && data.status === 'success' && Array.isArray(data.attachments)) {
        setPeriodAttachments(data.attachments);
      } else {
        setPeriodAttachments([]);
      }
    } catch (err) {
      console.error('[CctvDash] Attachments fetch error:', err);
    } finally {
      setLoadingAttachments(false);
    }
  };

  useEffect(() => {
    fetchPeriodAttachments();
  }, [activePeriod]);

  const activeEntry = useMemo(() => {
    if (!activePeriod || activePeriod === 'all') {
      const pIds = Object.keys(entriesMap).map(Number);
      if (pIds.length > 0) {
        const maxId = Math.max(...pIds);
        return entriesMap[maxId] || {};
      }
      return {};
    }
    return entriesMap[Number(activePeriod)] || {};
  }, [activePeriod, entriesMap]);

  const activePeriodObj = useMemo(() => {
    if (!activePeriod || activePeriod === 'all') return null;
    return periods.find(p => String(p.id) === String(activePeriod)) || null;
  }, [activePeriod, periods]);

  const formatCellValue = (val, param) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return String(val);
    if (param.input_type === 'cost') return formatINR(num);
    if (param.input_type === 'decimal') return num.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return num.toLocaleString('en-IN');
  };

  const getParamCumulative = (paramKey) => {
    let sum = 0;
    let count = 0;
    periods.forEach(p => {
      const entry = entriesMap[p.id];
      if (entry && entry[paramKey] !== undefined && entry[paramKey] !== null) {
        sum += Number(entry[paramKey]) || 0;
        count++;
      }
    });
    if (paramKey.startsWith('tat_')) {
      return count > 0 ? (sum / count).toFixed(1) : '0.0';
    }
    if (paramKey === 'approved_budget' || paramKey === 'balance') {
      return activeEntry[paramKey] !== undefined ? activeEntry[paramKey] : sum;
    }
    return sum;
  };

  const filteredParameters = useMemo(() => {
    return parameters.filter(param => {
      const matchesSearch =
        (param.param_name && param.param_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (param.section && param.section.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesSection = selectedSection === 'ALL' || param.section === selectedSection;
      return matchesSearch && matchesSection;
    });
  }, [parameters, searchTerm, selectedSection]);

  // Existing derived KPI values (unchanged)
  const completedProjects = Number(activeEntry.projects_completed || 0);
  const inProgressProjects = Number(activeEntry.projects_in_progress || 0);
  const totalProjects = completedProjects + inProgressProjects || Number(activeEntry.projects_total || 0);

  const complaintsCctv = Number(activeEntry.complaints_cctv || 0);
  const complaintsBio = Number(activeEntry.complaints_biometric || 0);
  const complaintsFlap = Number(activeEntry.complaints_flapbarrier || 0);
  const totalComplaints = Number(activeEntry.complaints_total || (complaintsCctv + complaintsBio + complaintsFlap));
  const complaintsTimeHrs = Number(activeEntry.time_taken_complaints_hrs || 0);
  const tatComplaints = totalComplaints > 0
    ? Number((complaintsTimeHrs / totalComplaints).toFixed(1))
    : Number(Number(activeEntry.tat_complaints_hrs || 0).toFixed(1));
  const repeatedComplaints = Number(activeEntry.repeated_complaints || 0);

  const serviceCctv = Number(activeEntry.service_cctv || 0);
  const serviceBio = Number(activeEntry.service_biometric || 0);
  const serviceFlap = Number(activeEntry.service_flapbarrier || 0);
  const totalServices = Number(activeEntry.service_total || (serviceCctv + serviceBio + serviceFlap));
  const serviceTimeHrs = Number(activeEntry.time_taken_service_hrs || 0);
  const tatServices = totalServices > 0
    ? Number((serviceTimeHrs / totalServices).toFixed(1))
    : Number(Number(activeEntry.tat_service_hrs || 0).toFixed(1));
  const repeatedServices = Number(activeEntry.repeated_work || 0);

  const ppmCount = Number(activeEntry.ppm_count || 0);

  const qualityReceived = Number(activeEntry.quality_issues_received || 0);
  const qualityClosed = Number(activeEntry.quality_issues_closed || 0);
  const qualityOpen = qualityReceived - qualityClosed;

  const materialExpenses = Number(activeEntry.material_expenses || 0);
  const labourExpenses = Number(activeEntry.labour_expenses || 0);
  const totalExpenses = Number(activeEntry.total_expenses || (materialExpenses + labourExpenses));

  const approvedBudget = Number(activeEntry.approved_budget || 1634120);
  const cumulativeBudgetSpent = Number(activeEntry.cumulative_budget_spent || 83000);
  const budgetBalance = approvedBudget - cumulativeBudgetSpent;
  const spentPercent = approvedBudget > 0 ? ((cumulativeBudgetSpent / approvedBudget) * 100).toFixed(1) : '0.0';

  const domainConfigs = [
    { section: 'Projects', num: '01', title: 'PROJECTS' },
    { section: 'Complaints', num: '02', title: 'COMPLAINTS & TAT' },
    { section: 'Service request', num: '03', title: 'SERVICE REQUESTS & TAT' },
    { section: 'PPM', num: '04', title: 'PPM · PREVENTIVE MAINTENANCE' },
    { section: 'Quality Issues', num: '05', title: 'QUALITY ISSUES' },
    { section: 'Expenses', num: '06', title: 'EXPENSES' },
    { section: 'Budget Tracking', num: '07', title: 'BUDGET TRACKING' }
  ];

  const isAllMonths = !activePeriod || activePeriod === 'all';
  const hasAnyMonthlyEntries = Object.keys(entriesMap).length > 0;
  const periodDisplayLabel = isAllMonths ? 'All months' : (activePeriodObj?.period_label || 'Selected period');

  // Derived map for displaying merged card row values using existing derived metrics cleanly
  const derivedRowValues = {
    projects_completed: completedProjects,
    projects_in_progress: inProgressProjects,
    projects_total: totalProjects,
    complaints_cctv: complaintsCctv,
    complaints_biometric: complaintsBio,
    complaints_flapbarrier: complaintsFlap,
    complaints_total: totalComplaints,
    repeated_complaints: repeatedComplaints,
    time_taken_complaints_hrs: complaintsTimeHrs,
    tat_complaints_hrs: tatComplaints,
    service_cctv: serviceCctv,
    service_biometric: serviceBio,
    service_flapbarrier: serviceFlap,
    service_total: totalServices,
    repeated_work: repeatedServices,
    time_taken_service_hrs: serviceTimeHrs,
    tat_service_hrs: tatServices,
    ppm_count: ppmCount,
    quality_issues_received: qualityReceived,
    quality_issues_closed: qualityClosed,
    quality_issues_open: qualityOpen,
    material_expenses: materialExpenses,
    labour_expenses: labourExpenses,
    total_expenses: totalExpenses,
    approved_budget: approvedBudget,
    cumulative_budget_spent: cumulativeBudgetSpent,
    balance: budgetBalance
  };

  // Preserve unused prop / fetched summary bindings without altering hooks or state
  void computedMatrix;
  void attachmentsSummary;
  void periodAttachments;
  void loadingAttachments;
  void setViewMode;

  return (
    <div className="cctv-dash-root">
      {/* ========================================================================= */}
      {/* STICKY TOP BAR — ALL FILTERS LIVE HERE                                    */}
      {/* ========================================================================= */}
      <header
        className="sticky-dashboard-master-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 80,
          backgroundColor: 'var(--card)',
          borderRadius: '22px',
          border: '1px solid var(--line)',
          padding: '18px 24px',
          boxShadow: '0 4px 18px rgba(20, 36, 92, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        {/* Row 1: Icon + Title + Period + Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {showCameraDetailsPage && (
              <button
                type="button"
                onClick={() => setShowCameraDetailsPage(false)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  minHeight: '40px',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  border: '1px solid var(--line)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--nav)',
                  fontSize: '13px',
                  fontWeight: '800'
                }}
              >
                <ArrowLeft size={15} />
                <span>← Back to dashboard</span>
              </button>
            )}
            <ModuleHeaderBadge module="cctv" title="CCTV & Surveillance Operations" />
            <div>
              <h1 style={{ fontSize: '19px', fontWeight: '800', color: 'var(--nav)', margin: 0, letterSpacing: '-0.02em' }}>
                {showCameraDetailsPage
                  ? 'CCTV Camera Details & Offline Tracker'
                  : 'CCTV, Biometric and Surveillance Operations Dashboard'}
              </h1>
              <p style={{ fontSize: '12.5px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                Active period: <strong style={{ color: 'var(--nav)' }}>{activePeriodObj?.period_label || 'All months (spreadsheet view)'}</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => { fetchAllEntries(); fetchPeriodAttachments(); fetchCameraStatus(); onRefreshAttachments?.(); }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '40px',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: '700',
                backgroundColor: 'var(--card)',
                color: 'var(--nav)',
                border: '1px solid var(--line)'
              }}
            >
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportReport?.()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: '40px',
                padding: '8px 16px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: '700',
                backgroundColor: 'var(--card)',
                color: 'var(--nav)',
                border: '1px solid var(--line)'
              }}
            >
              <Download size={14} />
              <span>Export report</span>
            </button>
          </div>
        </div>

        {/* Row 2: Year -> Month filter */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          borderTop: '1px solid #EDF0F8',
          paddingTop: '12px'
        }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={activePeriod}
            setActivePeriod={setActivePeriod}
            allLabel="All months (spreadsheet view)"
            getPeriodBadge={(p) => {
              const entryForMonth = entriesMap[p.id];
              return entryForMonth?.total_expenses ? formatINR(entryForMonth.total_expenses) : '₹0';
            }}
          />
        </div>

        {/* Row 3: Search, Section, Charts/Tables View (single page) */}
        {!showCameraDetailsPage && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            borderTop: '1px solid #EDF0F8',
            paddingTop: '12px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', width: '240px', maxWidth: '100%' }}>
                <Search size={14} color="#5A6590" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                <input
                  type="text"
                  aria-label="Search parameter"
                  placeholder="Search parameter…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '40px',
                    padding: '8px 12px 8px 34px',
                    borderRadius: '10px',
                    border: '1px solid var(--line)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                    fontSize: '13px',
                    fontWeight: '600',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: '800', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  SECTION
                </span>
                <select
                  aria-label="Filter section"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  style={{
                    minHeight: '40px',
                    padding: '7px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--line)',
                    backgroundColor: '#FFFFFF',
                    color: 'var(--ink)',
                    fontSize: '13px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  <option value="ALL">All Sections</option>
                  <option value="Projects">Projects</option>
                  <option value="Complaints">Complaints</option>
                  <option value="Service request">Service request</option>
                  <option value="PPM">PPM</option>
                  <option value="Quality Issues">Quality Issues</option>
                  <option value="Expenses">Expenses</option>
                  <option value="Budget Tracking">Budget Tracking</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ========================================================================= */}
      {/* SECTION 1 · CAMERA ONLINE & OFFLINE TOTAL SUMMARY OR DETAILS PAGE         */}
      {/* ========================================================================= */}
      {(() => {
        const locs = cameraStatusData.locations || [];
        const baseTotalCams = locs.reduce((a, l) => a + Number(l.total_cameras || 0), 0);
        const daily = cameraStatusData.daily_matrix || [];
        const workingDays = daily.filter((d) => !d.is_holiday && d.total_status);
        const overrideDays = workingDays.filter((d) => d.has_daily_override);
        const latestDay = overrideDays.length > 0
          ? overrideDays[overrideDays.length - 1]
          : (workingDays.length > 0 ? workingDays[workingDays.length - 1] : null);
        const totalCams = latestDay ? Number(latestDay.total_status?.total ?? baseTotalCams) : baseTotalCams;
        const latestOnline = latestDay ? Number(latestDay.total_status?.online ?? totalCams) : totalCams;
        const latestOffline = latestDay ? Number(latestDay.total_status?.offline ?? 0) : 0;
        const totalSumAcrossDays = workingDays.reduce((acc, d) => acc + Number(d.total_status?.total || 0), 0);
        const onlineSumAcrossDays = workingDays.reduce((acc, d) => acc + Number(d.total_status?.online || 0), 0);
        const avgUptimePct = totalSumAcrossDays > 0
          ? Number(((onlineSumAcrossDays / totalSumAcrossDays) * 100).toFixed(1))
          : 100.0;
        const operationalPct = totalCams > 0 ? ((latestOnline / totalCams) * 100).toFixed(1) : '100.0';

        const displayedIncidents = isAllMonths && cameraStatusData.all_incidents.length > 0
          ? cameraStatusData.all_incidents
          : cameraStatusData.incidents;
        const resolvedInc = displayedIncidents.filter((x) => !!x.online_back_date).length;
        const ongoingInc = displayedIncidents.length - resolvedInc;

        if (locs.length === 0) {
          return (
            <section
              aria-label="Camera Online and Offline Total Summary"
              className="cctv-dash-card"
              style={{
                borderStyle: 'dashed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px'
              }}
            >
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: '800', color: 'var(--nav)', margin: '0 0 4px 0' }}>
                  No CCTV Camera Status recorded for this period
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--muted)', margin: 0 }}>
                  Open Camera Log (Page 2) to update daily camera counts and offline incidents.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
                style={{
                  minHeight: '42px',
                  padding: '8px 20px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--nav)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: '800'
                }}
              >
                Update Camera Log
              </button>
            </section>
          );
        }

        if (!showCameraDetailsPage) {
          return (
            <section aria-label="Camera Online and Offline Total Summary" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Heading Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--nav)', margin: 0, letterSpacing: '-0.01em' }}>
                    Camera Online &amp; Offline Total Summary
                  </h2>
                  <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '3px 0 0 0', fontWeight: '600' }}>
                    {cameraStatusData.period?.period_label || periodDisplayLabel} · {locs.length} campus locations monitored
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCameraDetailsPage(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    minHeight: '42px',
                    padding: '9px 20px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--nav)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: '800',
                    boxShadow: '0 4px 12px rgba(20, 36, 92, 0.2)'
                  }}
                >
                  <span>Details</span>
                  <ArrowRight size={16} color="#F5A524" />
                </button>
              </div>

              {/* Cards Row — Clean Icon Cards matching mockup */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px' }}>
                {/* A. Total Cameras Card */}
                <div style={{
                  position: 'relative',
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, #0E1F5C 0%, #152B75 55%, #1E3B96 100%)',
                  color: '#FFFFFF',
                  borderRadius: '20px',
                  padding: '20px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  boxShadow: '0 8px 24px rgba(20, 36, 92, 0.18)',
                  minHeight: '122px'
                }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(59, 130, 246, 0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    filter: 'drop-shadow(0 0 10px rgba(59, 130, 246, 0.75))',
                    position: 'relative',
                    zIndex: 1
                  }}>
                    <CctvCameraGlyph size={26} color="#FFFFFF" />
                  </div>
                  <div style={{ position: 'relative', zIndex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', color: '#E2E8F0', textTransform: 'uppercase' }}>
                      TOTAL CAMERAS
                    </div>
                    <div style={{ fontSize: '34px', fontWeight: '800', color: 'var(--accent)', lineHeight: 1.1, marginTop: '4px' }}>
                      {totalCams.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '5px', fontWeight: '600' }}>
                      Across {workingDays.length} working days · {avgUptimePct.toFixed(1)}% uptime
                    </div>
                  </div>
                  <CardWatermarkCamera color="#93C5FD" opacity={0.18} />
                </div>

                {/* B. Online Cameras Card */}
                <div style={{
                  position: 'relative',
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, #EEFBF4 0%, #E3F7EC 100%)',
                  borderRadius: '20px',
                  border: '1px solid #C5EDD6',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '8px',
                  minHeight: '122px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative', zIndex: 1 }}>
                    <Wifi size={20} color="#15803D" strokeWidth={2.5} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', color: 'var(--good)', textTransform: 'uppercase' }}>
                      ONLINE CAMERAS
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative', zIndex: 1 }}>
                    <ShieldCheck size={22} color="#16A34A" fill="#DCFCE7" style={{ flexShrink: 0 }} />
                    <div style={{ fontSize: '30px', fontWeight: '800', color: 'var(--good)', lineHeight: 1.1 }}>
                      {latestOnline.toLocaleString('en-IN')}{' '}
                      <span style={{ fontSize: '15px', fontWeight: '700', color: '#1F7A49' }}>/ {totalCams.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: '700', color: '#15803D', position: 'relative', zIndex: 1, paddingLeft: '32px' }}>
                    {operationalPct}% operational
                  </div>
                  <CardWatermarkBars />
                </div>

                {/* C. Offline Cameras Card */}
                <div style={{
                  position: 'relative',
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, #FFF7EC 0%, #FFEED6 100%)',
                  borderRadius: '20px',
                  border: '1px solid #FAD9AF',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '8px',
                  minHeight: '122px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative', zIndex: 1 }}>
                    <VideoOff size={19} color="#8A4A00" strokeWidth={2.4} style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', color: 'var(--warn)', textTransform: 'uppercase' }}>
                      OFFLINE CAMERAS
                    </span>
                  </div>
                  <div style={{
                    fontSize: '32px',
                    fontWeight: '800',
                    color: latestOffline > 0 ? 'var(--bad)' : '#9A4A00',
                    lineHeight: 1.1,
                    position: 'relative',
                    zIndex: 1,
                    paddingLeft: '29px'
                  }}>
                    {latestOffline.toLocaleString('en-IN')}
                  </div>
                  <div style={{
                    fontSize: '12px',
                    fontWeight: '700',
                    color: latestOffline > 0 ? 'var(--bad)' : '#7C4D12',
                    position: 'relative',
                    zIndex: 1,
                    paddingLeft: '29px'
                  }}>
                    {latestOffline.toLocaleString('en-IN')} offline cameras
                  </div>
                  <CardWatermarkCamera color="#FDBA74" opacity={0.34} />
                </div>

                {/* D. Offline Incidents Card */}
                <div style={{
                  position: 'relative',
                  overflow: 'hidden',
                  background: 'linear-gradient(135deg, #F6F7FF 0%, #ECEEFF 100%)',
                  borderRadius: '20px',
                  border: '1px solid #DCE0F5',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '8px',
                  minHeight: '122px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px', position: 'relative', zIndex: 1 }}>
                    <span style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '6px',
                      backgroundColor: '#EDE9FE',
                      color: '#5B21B6',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <AlertTriangle size={14} strokeWidth={2.5} />
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', color: '#475569', textTransform: 'uppercase' }}>
                      OFFLINE INCIDENTS LOGGED
                    </span>
                  </div>
                  <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--nav)', lineHeight: 1.1, position: 'relative', zIndex: 1 }}>
                    {displayedIncidents.length}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
                    <span style={{
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      backgroundColor: 'var(--good-bg)',
                      color: 'var(--good)',
                      fontSize: '11.5px',
                      fontWeight: '800'
                    }}>
                      {resolvedInc} resolved
                    </span>
                    <span style={{
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      backgroundColor: ongoingInc > 0 ? 'var(--warn-bg)' : '#E2E8F0',
                      color: ongoingInc > 0 ? 'var(--warn)' : '#475569',
                      fontSize: '11.5px',
                      fontWeight: '800'
                    }}>
                      {ongoingInc} still offline
                    </span>
                  </div>
                  <CardWatermarkLock />
                </div>
              </div>
            </section>
          );
        }

        // =========================================================================
        // SEPARATE CAMERA DETAILS PAGE (opened by "Details →")
        // =========================================================================
        return (
          <section aria-label="CCTV Camera Details Page" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* 1. Location-by-day availability heatmap card */}
            <div className="cctv-dash-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: 'var(--nav)' }}>
                    Location-by-day availability heatmap
                  </h2>
                  <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: 'var(--muted)', fontWeight: '600' }}>
                    Hover any day square for daily offline count · {cameraStatusData.period?.period_label || periodDisplayLabel}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '12px', fontWeight: '700', color: 'var(--muted)' }}>
                  {[
                    { color: '#CDEFD9', label: 'All online' },
                    { color: '#FFE3BD', label: '<2% offline' },
                    { color: '#F9B66B', label: '2–5%' },
                    { color: '#E8574A', label: '>5%' },
                    { color: '#E1E6F2', label: 'Sunday or holiday' }
                  ].map((lg) => (
                    <span key={lg.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '13px', height: '13px', borderRadius: '4px', backgroundColor: lg.color, border: '1px solid rgba(16,24,58,0.08)' }} />
                      <span>{lg.label}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="cctv-heatmap-scroll">
                <div className="cctv-heatmap-table">
                  {locs.map((loc, li) => {
                    const tot = Number(loc.total_cameras || 0);
                    const latestLoc = latestDay?.locations?.find((x) => x.location_name === loc.location_name);
                    const latestTot = latestLoc ? Number(latestLoc.total || tot) : tot;
                    const latestOn = latestLoc ? latestLoc.online : Math.max(0, tot - Number(loc.base_offline || 0));
                    const latestOff = latestLoc ? latestLoc.offline : Number(loc.base_offline || 0);
                    const accent = loc.header_color || '#14245C';

                    let locWorkingSumOn = 0;
                    let locWorkingSumTot = 0;
                    workingDays.forEach((wd) => {
                      const dl = (wd.locations || []).find((x) => x.location_name === loc.location_name);
                      if (dl) {
                        locWorkingSumOn += Number(dl.online || 0);
                        locWorkingSumTot += Number(dl.total || 0);
                      }
                    });
                    const locUptime = locWorkingSumTot > 0
                      ? Number(((locWorkingSumOn / locWorkingSumTot) * 100).toFixed(1))
                      : (latestTot > 0 ? Number(((latestOn / latestTot) * 100).toFixed(1)) : 100.0);
                    const upColor = locUptime >= 99 ? 'var(--good)' : (locUptime >= 97 ? 'var(--warn)' : 'var(--bad)');
                    const upBg = locUptime >= 99 ? 'var(--good-bg)' : (locUptime >= 97 ? 'var(--warn-bg)' : 'var(--bad-bg)');

                    return (
                      <div
                        key={loc.id || `hm-${li}`}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '190px 1fr 115px 90px 85px',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '10px 14px',
                          borderRadius: '14px',
                          backgroundColor: '#FAFBFD',
                          border: '1px solid var(--line)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: accent, flexShrink: 0 }} />
                          <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {loc.location_name}
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'nowrap', gap: '4px' }}>
                          {daily.map((d, di) => {
                            const dayNum = d.date ? Number(String(d.date).split('-')[2]) : di + 1;
                            const dl = !d.is_holiday
                              ? (d.locations || []).find((x) => x.location_name === loc.location_name)
                              : null;
                            const dOff = dl ? Number(dl.offline || 0) : 0;
                            const dTot = dl ? Number(dl.total || tot) : tot;
                            const bg = getHeatmapColor(d.is_holiday, dOff, dTot);
                            const isDarkBg = !d.is_holiday && dTot > 0 && (dOff / dTot) > 0.05;
                            const tip = d.is_holiday
                              ? `Day ${dayNum} · ${d.holiday_label}`
                              : `Day ${dayNum} · ${dOff} offline of ${dTot}`;
                            return (
                              <div
                                key={`${li}-${di}`}
                                title={tip}
                                aria-label={tip}
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '7px',
                                  backgroundColor: bg,
                                  color: d.is_holiday ? '#5A6590' : (isDarkBg ? '#FFFFFF' : '#14245C'),
                                  fontSize: '10.5px',
                                  fontWeight: '800',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  border: '1px solid rgba(16,24,58,0.06)',
                                  flexShrink: 0
                                }}
                              >
                                {dayNum}
                              </div>
                            );
                          })}
                        </div>

                        <div style={{ textAlign: 'right', fontSize: '12.5px', fontWeight: '800', color: 'var(--nav)' }}>
                          {latestOn.toLocaleString('en-IN')} / {latestTot.toLocaleString('en-IN')}
                        </div>

                        <div style={{ textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: '800',
                            backgroundColor: latestOff > 0 ? 'var(--bad-bg)' : 'var(--good-bg)',
                            color: latestOff > 0 ? 'var(--bad)' : 'var(--good)'
                          }}>
                            {latestOff} off
                          </span>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '3px 10px',
                            borderRadius: '9999px',
                            fontSize: '11.5px',
                            fontWeight: '800',
                            backgroundColor: upBg,
                            color: upColor
                          }}>
                            {locUptime.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. Offline camera incident and remark history table */}
            <div style={{ backgroundColor: 'var(--card)', borderRadius: '22px', border: '1px solid var(--line)', overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', backgroundColor: '#F8FAFC', borderBottom: '1px solid var(--line)', fontSize: '15px', fontWeight: '800', color: 'var(--nav)' }}>
                Offline camera incident and remark history ({displayedIncidents.length})
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '760px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--nav)', color: '#FFFFFF' }}>
                      <th style={{ padding: '12px 16px', textAlign: 'left' }}>Location</th>
                      <th style={{ padding: '12px 12px', textAlign: 'center' }}>Offline From</th>
                      <th style={{ padding: '12px 12px', textAlign: 'center' }}>Back Online</th>
                      <th style={{ padding: '12px 12px', textAlign: 'center' }}>Offline Qty</th>
                      <th style={{ padding: '12px 12px', textAlign: 'center' }}>Downtime</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left' }}>Remark</th>
                      <th style={{ padding: '12px 14px', textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedIncidents.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ padding: '26px', textAlign: 'center', color: 'var(--good)', fontWeight: '700' }}>
                          All {totalCams} cameras online — no offline incidents logged.
                        </td>
                      </tr>
                    ) : displayedIncidents.map((inc, idx) => {
                      const isResolved = !!inc.online_back_date;
                      return (
                        <tr
                          key={inc.id || idx}
                          style={{
                            borderBottom: '1px solid var(--line)',
                            backgroundColor: isResolved ? '#FFFFFF' : '#FFFBEB'
                          }}
                        >
                          <td style={{ padding: '11px 16px', fontWeight: '800', color: 'var(--ink)' }}>
                            {inc.location_name}
                            {inc.period_label && isAllMonths && (
                              <span style={{ marginLeft: '6px', fontSize: '10.5px', fontWeight: '700', color: 'var(--info)', backgroundColor: 'var(--info-bg)', padding: '2px 7px', borderRadius: '9999px' }}>
                                {inc.period_label}
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '11px 12px', textAlign: 'center', fontWeight: '600' }}>{inc.offline_from}</td>
                          <td style={{ padding: '11px 12px', textAlign: 'center', fontWeight: '600' }}>{inc.online_back_date || '—'}</td>
                          <td style={{ padding: '11px 12px', textAlign: 'center', fontWeight: '800', color: 'var(--bad)' }}>{inc.offline_count}</td>
                          <td style={{ padding: '11px 12px', textAlign: 'center', fontWeight: '700' }}>
                            {inc.days_offline !== null && inc.days_offline !== undefined ? `${inc.days_offline} d` : 'Ongoing'}
                          </td>
                          <td style={{ padding: '11px 16px', color: 'var(--ink)' }}>{inc.remark || '—'}</td>
                          <td style={{ padding: '11px 14px', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '9999px',
                              fontSize: '11.5px',
                              fontWeight: '800',
                              backgroundColor: isResolved ? 'var(--good-bg)' : 'var(--warn-bg)',
                              color: isResolved ? 'var(--good)' : 'var(--warn)'
                            }}>
                              {isResolved ? 'Resolved' : 'Still offline'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 3. 30-day daily matrix */}
            <div style={{ backgroundColor: 'var(--card)', borderRadius: '22px', border: '1px solid var(--line)', overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', backgroundColor: '#F8FAFC', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: 'var(--nav)' }}>
                    30-day daily matrix
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--muted)', fontWeight: '600' }}>
                    {daily.length} days · Total, online and offline counts by campus location
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
                  style={{
                    minHeight: '40px',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--nav)',
                    fontSize: '12.5px',
                    fontWeight: '800'
                  }}
                >
                  Open Data Entry
                </button>
              </div>
              {daily.length > 0 && (
                <div style={{ overflowX: 'auto', maxHeight: '560px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '1080px' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                      <tr>
                        <th rowSpan={2} style={{ padding: '9px', backgroundColor: '#14245C', color: '#FFFFFF', border: '1px solid #2F4BB8' }}>DATE</th>
                        {locs.map((loc, li) => (
                          <th key={li} colSpan={3} style={{ padding: '8px', backgroundColor: loc.header_color || '#14245C', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', textAlign: 'center' }}>
                            {loc.location_name}
                          </th>
                        ))}
                        <th rowSpan={2} style={{ padding: '9px', backgroundColor: '#C2304F', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)' }}>TOTAL STATUS</th>
                        <th rowSpan={2} style={{ padding: '9px', backgroundColor: '#14245C', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', minWidth: '170px' }}>REMARKS</th>
                      </tr>
                      <tr style={{ backgroundColor: '#EAF0FF', color: '#14245C' }}>
                        {locs.map((_, li) => (
                          <React.Fragment key={li}>
                            <th style={{ padding: '5px', border: '1px solid #CBD5E1' }}>total</th>
                            <th style={{ padding: '5px', border: '1px solid #CBD5E1' }}>online</th>
                            <th style={{ padding: '5px', border: '1px solid #CBD5E1' }}>offline</th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((day, di) => {
                        if (day.is_holiday) {
                          return (
                            <tr key={di} style={{ backgroundColor: '#E1E6F2', fontWeight: '700', color: '#5A6590' }}>
                              <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>{day.date}</td>
                              <td colSpan={locs.length * 3} style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>{day.holiday_label}</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>—</td>
                              <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>—</td>
                            </tr>
                          );
                        }
                        const ts = day.total_status || { total: 0, online: 0, offline: 0 };
                        const hasOff = Number(ts.offline || 0) > 0;
                        const allRemarks = [
                          ...(day.incidents || []).map((x) => `${x.location_name} (${x.offline_count} off)${x.remark ? `: ${x.remark}` : ''}`),
                          ...(day.daily_remarks || [])
                        ];
                        return (
                          <tr key={di} style={{ backgroundColor: hasOff ? '#FFFBEB' : '#FFFFFF' }}>
                            <td style={{ padding: '6px 8px', border: '1px solid #E1E6F2', textAlign: 'center', fontWeight: '700' }}>{day.date}</td>
                            {locs.map((loc, li) => {
                              const dl = (day.locations || []).find((x) => x.location_name === loc.location_name) || { total: 0, online: 0, offline: 0 };
                              return (
                                <React.Fragment key={li}>
                                  <td style={{ padding: '6px', border: '1px solid #E1E6F2', textAlign: 'center' }}>{dl.total}</td>
                                  <td style={{ padding: '6px', border: '1px solid #E1E6F2', textAlign: 'center', color: 'var(--good)', fontWeight: '700' }}>{dl.online}</td>
                                  <td style={{ padding: '6px', border: '1px solid #E1E6F2', textAlign: 'center', fontWeight: dl.offline > 0 ? '800' : '500', color: dl.offline > 0 ? 'var(--bad)' : '#5A6590', backgroundColor: dl.offline > 0 ? 'var(--bad-bg)' : 'transparent' }}>{dl.offline}</td>
                                </React.Fragment>
                              );
                            })}
                            <td style={{ padding: '6px 8px', border: '1px solid #E1E6F2', textAlign: 'center' }}>
                              <span style={{
                                display: 'inline-block',
                                padding: '2px 10px',
                                borderRadius: '9999px',
                                fontWeight: '800',
                                backgroundColor: hasOff ? 'var(--warn-bg)' : 'var(--good-bg)',
                                color: hasOff ? 'var(--warn)' : 'var(--good)'
                              }}>
                                {ts.online}/{ts.total} · {ts.offline} off
                              </span>
                            </td>
                            <td style={{ padding: '6px 10px', border: '1px solid #E1E6F2', textAlign: 'left', color: 'var(--warn)', fontWeight: '600' }}>
                              {allRemarks.length > 0 ? allRemarks.join(' | ') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* ========================================================================= */}
      {/* SECTION 1.5 · NVR, WARDEN & ZKTECO DAILY DEVICE CHECKLISTS              */}
      {/* ========================================================================= */}
      {!showCameraDetailsPage && Object.keys(checklistsSummary.checklists || {}).length > 0 && (
        <section aria-label="NVR, Warden and ZKTeco Daily Checklists" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--nav)', margin: 0, letterSpacing: '-0.01em' }}>
                NVR, Warden &amp; ZKTeco Daily Checklists
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                {checklistsSummary.period?.period_label || periodDisplayLabel} · Day-by-day device availability status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
              style={{
                minHeight: '38px',
                padding: '7px 15px',
                borderRadius: '10px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#ffffff',
                color: 'var(--nav)',
                fontSize: '12.5px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              Update Daily Checklists
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '16px' }}>
            {[
              { key: 'nvr', label: 'NVR Recorders', sub: 'Network Video Recorders', Icon: Server, accent: '#2F4BB8', soft: '#EAF0FF' },
              { key: 'warden', label: 'Warden Biometric', sub: 'Hostel & Block Biometric', Icon: Fingerprint, accent: '#0FA3A3', soft: '#E6F7F7' },
              { key: 'zkteco', label: 'ZKTeco & Hikvision', sub: 'Campus Attendance Biometric', Icon: ShieldCheck, accent: '#7A4DE0', soft: '#EFE9FB' }
            ].map(({ key, label, sub, Icon, accent, soft }) => {
              const info = checklistsSummary.checklists?.[key] || {};
              const sum = info.summary || {};
              const tot = Number(sum.total_devices || 0);
              const recDays = Number(sum.recorded_days || 0);
              const workDays = Number(sum.working_days || 0);
              const onCnt = Number(sum.latest_online || 0);
              const offCnt = Number(sum.latest_offline || 0);
              const upPct = Number(sum.avg_uptime_pct || 0);
              return (
                <div
                  key={key}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '18px',
                    border: '1px solid var(--line)',
                    padding: '18px 20px',
                    boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '14px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '40px', height: '40px', borderRadius: '11px', backgroundColor: soft, color: accent, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                        <Icon size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--nav)' }}>{label}</div>
                        <div style={{ fontSize: '11.5px', fontWeight: '600', color: 'var(--muted)' }}>{sub}</div>
                      </div>
                    </div>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '11.5px',
                      fontWeight: '800',
                      backgroundColor: recDays === 0 ? '#F1F5F9' : (upPct >= 98 ? 'var(--good-bg)' : 'var(--warn-bg)'),
                      color: recDays === 0 ? '#64748B' : (upPct >= 98 ? 'var(--good)' : 'var(--warn)')
                    }}>
                      {recDays > 0 ? `${upPct.toFixed(1)}% uptime` : 'Pending entry'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '10px 12px', border: '1px solid #EEF2F6' }}>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--muted)' }}>DEVICES</div>
                      <div style={{ fontSize: '18px', fontWeight: '900', color: 'var(--nav)' }}>{tot}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--muted)' }}>ONLINE</div>
                      <div style={{ fontSize: '18px', fontWeight: '900', color: 'var(--good)' }}>
                        {recDays > 0 ? onCnt : '—'}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: '700', color: 'var(--muted)' }}>OFFLINE</div>
                      <div style={{ fontSize: '18px', fontWeight: '900', color: offCnt > 0 ? 'var(--bad)' : '#64748B' }}>
                        {recDays > 0 ? offCnt : '—'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--muted)' }}>
                      {recDays}/{workDays} working days recorded
                    </span>
                    <button
                      type="button"
                      onClick={() => { setChecklistSearch(''); setActiveChecklistModal(key); }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: '9px',
                        border: 'none',
                        backgroundColor: '#14245C',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      <span>View Sheet</span>
                      <ArrowRight size={13} color="#F5A524" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2 · MONTHLY ENTRIES, OPERATIONS & EXPENSES (MERGED 7 CARDS)       */}
      {/* ========================================================================= */}
      {!showCameraDetailsPage && (
        <section aria-label="Monthly Entries, Operations and Expenses" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'var(--nav)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <Layers size={18} />
              </div>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '800', color: 'var(--nav)', margin: 0, letterSpacing: '-0.01em' }}>
                  Monthly Entries, Operations &amp; Expenses
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                  {activePeriodObj?.period_label || 'Latest / All Months'} · {selectedSection === 'ALL' ? 'All 7 operational sections' : selectedSection}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{
                padding: '6px 13px',
                borderRadius: '9999px',
                backgroundColor: 'var(--info-bg)',
                color: 'var(--info)',
                fontSize: '12px',
                fontWeight: '800'
              }}>
                {filteredParameters.length} metrics shown
              </span>
            </div>
          </div>

          {!loadingEntries && !hasAnyMonthlyEntries ? (
            <div className="cctv-dash-card" style={{ borderStyle: 'dashed', textAlign: 'center', padding: '44px 24px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: '800', color: 'var(--nav)', margin: '0 0 6px 0' }}>
                No monthly CCTV entries recorded for this period
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '0 0 18px 0' }}>
                Open Data Entry to enter Projects, Complaints, Service requests, PPM, Quality Issues, and Budget values.
              </p>
              <button
                type="button"
                onClick={() => onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null)}
                style={{
                  minHeight: '42px',
                  padding: '8px 20px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--nav)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: '800'
                }}
              >
                Open data entry
              </button>
            </div>
          ) : (
            <div className="cctv-domain-grid">
              {domainConfigs.map((dom) => {
                const domainParams = filteredParameters.filter((p) => p.section === dom.section);
                if (domainParams.length === 0) return null;
                const isExpensesCard = dom.section === 'Expenses';
                const theme = DOMAIN_COLORS[dom.section] || { hex: '#14245C', bg: '#F3F5FA' };

                let headlineText = '';
                let headlineUnit = '';
                let barSegments = null;
                let statusPill = null;

                if (dom.section === 'Projects') {
                  headlineText = `${totalProjects} Total`;
                  headlineUnit = 'Projects';
                  barSegments = [
                    { label: 'Completed', val: completedProjects, color: '#18A058' },
                    { label: 'In Progress', val: inProgressProjects, color: '#2F4BB8' }
                  ];
                } else if (dom.section === 'Complaints') {
                  headlineText = `${totalComplaints} Tickets · ${tatComplaints.toFixed(1)} h TAT`;
                  barSegments = [
                    { label: 'CCTV', val: complaintsCctv, color: '#C2304F' },
                    { label: 'Biometric', val: complaintsBio, color: '#2F4BB8' },
                    { label: 'Flapbarrier', val: complaintsFlap, color: '#E5A100' }
                  ];
                } else if (dom.section === 'Service request') {
                  headlineText = `${totalServices} Requests · ${tatServices.toFixed(1)} h TAT`;
                  barSegments = [
                    { label: 'CCTV', val: serviceCctv, color: '#0FA3A3' },
                    { label: 'Biometric', val: serviceBio, color: '#2F4BB8' },
                    { label: 'Flapbarrier', val: serviceFlap, color: '#18A058' }
                  ];
                } else if (dom.section === 'PPM') {
                  headlineText = `${ppmCount} Checks`;
                } else if (dom.section === 'Quality Issues') {
                  headlineText = `${qualityOpen} Open`;
                  statusPill = qualityOpen === 0
                    ? { text: 'No open quality issues', color: '#0F6B3A', bg: '#E4F6EC' }
                    : { text: `${qualityOpen} open quality issues`, color: '#8A4A00', bg: '#FFF1DD' };
                } else if (dom.section === 'Expenses') {
                  headlineText = formatINR(totalExpenses);
                  barSegments = [
                    { label: 'Material', val: materialExpenses, color: '#38BDF8' },
                    { label: 'Labour', val: labourExpenses, color: '#F5A524' }
                  ];
                } else if (dom.section === 'Budget Tracking') {
                  headlineText = `${spentPercent}% Spent`;
                  const balPos = Math.max(0, budgetBalance);
                  barSegments = [
                    { label: 'Spent', val: Math.max(0, cumulativeBudgetSpent), color: '#E8590C' },
                    { label: 'Balance', val: balPos, color: '#18A058' }
                  ];
                }

                const barTotal = barSegments ? barSegments.reduce((a, s) => a + Math.max(0, Number(s.val) || 0), 0) : 0;

                return (
                  <div
                    key={dom.section}
                    style={{
                      backgroundColor: isExpensesCard ? '#14245C' : '#FFFFFF',
                      color: isExpensesCard ? '#FFFFFF' : '#10183A',
                      borderRadius: '22px',
                      border: isExpensesCard ? '1px solid #14245C' : '1px solid var(--line)',
                      borderTop: `6px solid ${theme.hex}`,
                      padding: '22px 24px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '14px',
                      boxShadow: isExpensesCard ? '0 8px 24px rgba(20, 36, 92, 0.16)' : '0 2px 10px rgba(20, 36, 92, 0.04)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: '800',
                        letterSpacing: '0.07em',
                        textTransform: 'uppercase',
                        color: isExpensesCard ? '#F5A524' : theme.hex
                      }}>
                        {dom.num} · {dom.title}
                      </span>
                      {statusPill && (
                        <span style={{
                          padding: '3px 10px',
                          borderRadius: '9999px',
                          backgroundColor: statusPill.bg,
                          color: statusPill.color,
                          fontSize: '11.5px',
                          fontWeight: '800'
                        }}>
                          {statusPill.text}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{
                        fontSize: '30px',
                        fontWeight: '800',
                        lineHeight: 1.15,
                        color: isExpensesCard ? '#F5A524' : '#10183A'
                      }}>
                        {headlineText}
                      </div>
                      {headlineUnit && (
                        <span style={{ fontSize: '12.5px', fontWeight: '700', color: isExpensesCard ? '#CBD5E1' : 'var(--muted)' }}>
                          {headlineUnit}
                        </span>
                      )}
                    </div>

                    {barSegments && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <div style={{
                          height: '12px',
                          borderRadius: '9999px',
                          backgroundColor: isExpensesCard ? 'rgba(255,255,255,0.14)' : '#EDF0F8',
                          overflow: 'hidden',
                          display: 'flex'
                        }}>
                          {barTotal > 0 && barSegments.map((seg) => {
                            const w = (Math.max(0, Number(seg.val) || 0) / barTotal) * 100;
                            if (w <= 0) return null;
                            return (
                              <div
                                key={seg.label}
                                title={`${seg.label}: ${seg.val}`}
                                style={{ width: `${w}%`, height: '100%', backgroundColor: seg.color }}
                              />
                            );
                          })}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '11.5px', fontWeight: '700', color: isExpensesCard ? '#CBD5E1' : 'var(--muted)' }}>
                          {barSegments.map((seg) => (
                            <span key={`leg-${seg.label}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: seg.color }} />
                              <span>{seg.label}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Metric Rows */}
                    <div style={{ display: 'flex', flexDirection: 'column', marginTop: '2px' }}>
                      {domainParams.map((param) => {
                        const isFx = !!param.formula;
                        const rowRaw = derivedRowValues[param.param_key] !== undefined
                          ? derivedRowValues[param.param_key]
                          : activeEntry[param.param_key];
                        const displayVal = formatCellValue(rowRaw, param);
                        const isBalanceRow = param.param_key === 'balance';
                        return (
                          <div
                            key={param.param_key}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              padding: '8px 0',
                              borderTop: isExpensesCard ? '1px solid rgba(255,255,255,0.12)' : '1px solid #EDF0F8',
                              fontSize: '13px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap', minWidth: 0 }}>
                              <span style={{
                                color: isExpensesCard ? '#E2E8F0' : (param.is_bold || isFx ? '#10183A' : '#475569'),
                                fontWeight: param.is_bold || isFx ? '700' : '600'
                              }}>
                                {param.param_name}
                              </span>
                              <span style={{
                                fontSize: '11px',
                                fontWeight: '600',
                                color: isExpensesCard ? '#94A3B8' : 'var(--muted)'
                              }}>
                                ({param.unit || 'Nos'})
                              </span>
                              {isFx && (
                                <span style={{
                                  fontSize: '10.5px',
                                  fontWeight: '800',
                                  padding: '1px 7px',
                                  borderRadius: '6px',
                                  backgroundColor: isExpensesCard ? 'rgba(239, 233, 251, 0.18)' : 'var(--fx-bg)',
                                  color: isExpensesCard ? '#E9D5FF' : 'var(--fx)'
                                }}>
                                  fx
                                </span>
                              )}
                              {isBalanceRow && (
                                <span style={{
                                  fontSize: '11px',
                                  fontWeight: '800',
                                  padding: '2px 8px',
                                  borderRadius: '9999px',
                                  backgroundColor: 'var(--warn-bg)',
                                  color: 'var(--warn)'
                                }}>
                                  {spentPercent}% spent
                                </span>
                              )}
                            </div>

                            <strong style={{
                              fontSize: '14px',
                              fontWeight: '800',
                              color: isExpensesCard ? '#FFFFFF' : (isBalanceRow ? 'var(--good)' : '#10183A'),
                              whiteSpace: 'nowrap'
                            }}>
                              {displayVal}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* SECTION 3 · CHARTS / TABLES (DRIVEN BY viewMode)                          */}
      {/* ========================================================================= */}
      {!showCameraDetailsPage && hasAnyMonthlyEntries && (
        <section aria-label="Analytics Charts and Data Tables">
          {viewMode === 'charts' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Row A: Monthly spend and trend + Budget tracking donut */}
              <div className="cctv-chart-row">
                <div className="cctv-dash-card cctv-chart-wide" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--ink)', margin: 0 }}>
                        Monthly spend and trend
                      </h3>
                      <p style={{ fontSize: '12.5px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                        Material vs Labour stacked expenditure across billing periods
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '14px', fontSize: '12px', fontWeight: '700' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#14245C' }} /> Material
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: '#F5A524' }} /> Labour
                      </span>
                    </div>
                  </div>

                  {(() => {
                    const trendData = periods.map((p) => {
                      const e = entriesMap[p.id] || {};
                      const mat = Number(e.material_expenses || 0);
                      const lab = Number(e.labour_expenses || 0);
                      return {
                        id: p.id,
                        label: p.period_label || p.label,
                        mat,
                        lab,
                        tot: Number(e.total_expenses || (mat + lab)),
                        isSelected: String(activePeriod) === String(p.id)
                      };
                    });
                    const maxSpend = Math.max(...trendData.map((d) => d.tot), 1);
                    return (
                      <div style={{ overflowX: 'auto' }}>
                        <div
                          role="img"
                          aria-label="Monthly spend stacked column chart showing Material and Labour expenses per period"
                          style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '14px', minWidth: '500px', height: '215px', paddingTop: '24px', borderBottom: '2px solid var(--line)' }}
                        >
                          {trendData.map((d) => {
                            const matH = d.mat > 0 ? Math.max(6, Math.round((d.mat / maxSpend) * 150)) : 0;
                            const labH = d.lab > 0 ? Math.max(6, Math.round((d.lab / maxSpend) * 150)) : 0;
                            return (
                              <div key={d.id} style={{ flex: '1 1 0', maxWidth: '80px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '11.5px', fontWeight: '800', color: 'var(--ink)', whiteSpace: 'nowrap' }}>{formatINR(d.tot)}</span>
                                <div style={{
                                  width: '44px',
                                  display: 'flex',
                                  flexDirection: 'column-reverse',
                                  borderRadius: '8px 8px 0 0',
                                  overflow: 'hidden',
                                  outline: d.isSelected ? '2px solid #2F4BB8' : 'none',
                                  outlineOffset: '2px'
                                }}>
                                  <div style={{ height: `${matH}px`, backgroundColor: '#14245C' }} title={`Material: ${formatINR(d.mat)}`} />
                                  <div style={{ height: `${labH}px`, backgroundColor: '#F5A524' }} title={`Labour: ${formatINR(d.lab)}`} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-around', gap: '14px', minWidth: '500px', paddingTop: '8px' }}>
                          {trendData.map((d) => (
                            <div key={`lbl-${d.id}`} style={{ flex: '1 1 0', maxWidth: '80px', textAlign: 'center', fontSize: '12px', fontWeight: d.isSelected ? '800' : '600', color: d.isSelected ? '#2F4BB8' : 'var(--muted)' }}>
                              {d.label}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Right: Budget tracking donut card */}
                <div className="cctv-dash-card cctv-chart-side" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--ink)', margin: 0 }}>
                      Budget tracking
                    </h3>
                    <p style={{ fontSize: '12.5px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                      Spent vs Remaining balance
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                    <SvgDonut
                      size={150}
                      radius={54}
                      strokeWidth={15}
                      centerTop={`${spentPercent}%`}
                      centerBottom="SPENT"
                      ariaLabel={`Budget utilization: ${spentPercent}% spent of ${formatINR(approvedBudget)}`}
                      segments={[
                        { label: 'Spent', value: Math.max(0, cumulativeBudgetSpent), color: '#E8590C' },
                        { label: 'Balance', value: Math.max(0, budgetBalance), color: '#E1E6F2' }
                      ]}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[
                      { label: 'Approved', val: formatINR(approvedBudget), col: 'var(--ink)' },
                      { label: 'Spent', val: formatINR(cumulativeBudgetSpent), col: '#E8590C' },
                      { label: 'Balance', val: formatINR(budgetBalance), col: 'var(--good)' }
                    ].map((row) => (
                      <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '13px' }}>
                        <span style={{ color: 'var(--muted)', fontWeight: '600' }}>{row.label}</span>
                        <strong style={{ color: row.col, fontWeight: '800' }}>{row.val}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row B: PPM checks by month + Expenses Material vs Labour donut */}
              <div className="cctv-chart-row">
                <div className="cctv-dash-card cctv-chart-wide" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--ink)', margin: 0 }}>
                      PPM checks by month
                    </h3>
                    <p style={{ fontSize: '12.5px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                      Preventive maintenance completion per billing period
                    </p>
                  </div>

                  {(() => {
                    const ppmRows = periods.map((p) => ({
                      id: p.id,
                      label: p.period_label || p.label,
                      val: Number((entriesMap[p.id] || {}).ppm_count || 0),
                      isSelected: String(activePeriod) === String(p.id)
                    }));
                    const maxP = Math.max(...ppmRows.map((x) => x.val), 1);
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {ppmRows.map((pr) => (
                          <div key={pr.id || pr.label} style={{ display: 'grid', gridTemplateColumns: '125px 1fr 56px', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
                            <span style={{ fontWeight: pr.isSelected ? '800' : '600', color: pr.isSelected ? '#14245C' : 'var(--muted)' }}>
                              {pr.label}
                            </span>
                            <div style={{ height: '12px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                              <div
                                role="img"
                                aria-label={`${pr.label}: ${pr.val} PPM checks`}
                                style={{
                                  width: `${Math.round((pr.val / maxP) * 100)}%`,
                                  height: '100%',
                                  backgroundColor: pr.isSelected ? '#18A058' : '#8AD5AC',
                                  borderRadius: '9999px'
                                }}
                              />
                            </div>
                            <strong style={{ textAlign: 'right', color: pr.isSelected ? '#18A058' : 'var(--ink)', fontWeight: '800' }}>{pr.val}</strong>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Right: Expenses Material vs Labour donut card */}
                <div className="cctv-dash-card cctv-chart-side" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--ink)', margin: 0 }}>
                      Expenses: Material vs Labour
                    </h3>
                    <p style={{ fontSize: '12.5px', color: 'var(--muted)', margin: '2px 0 0 0', fontWeight: '600' }}>
                      Cost split for {periodDisplayLabel}
                    </p>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                    <SvgDonut
                      size={150}
                      radius={54}
                      strokeWidth={15}
                      centerTop={formatINR(totalExpenses)}
                      centerBottom="TOTAL"
                      ariaLabel={`Expenses donut: Material ${formatINR(materialExpenses)}, Labour ${formatINR(labourExpenses)}`}
                      segments={[
                        { label: 'Material', value: materialExpenses, color: '#14245C' },
                        { label: 'Labour', value: labourExpenses, color: '#F5A524' }
                      ]}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ padding: '10px 12px', borderRadius: '12px', backgroundColor: '#F3F5FA' }}>
                      <div style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--muted)' }}>Material</div>
                      <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--nav)', marginTop: '2px' }}>{formatINR(materialExpenses)}</div>
                    </div>
                    <div style={{ padding: '10px 12px', borderRadius: '12px', backgroundColor: 'var(--warn-bg)' }}>
                      <div style={{ fontSize: '11.5px', fontWeight: '700', color: 'var(--warn)' }}>Labour</div>
                      <div style={{ fontSize: '15px', fontWeight: '800', color: 'var(--warn)', marginTop: '2px' }}>{formatINR(labourExpenses)}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* TABLES VIEW */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {domainConfigs.map((dom) => {
                const domainParams = filteredParameters.filter((p) => p.section === dom.section);
                if (domainParams.length === 0) return null;
                return (
                  <div key={`tbl-${dom.section}`} style={{ backgroundColor: 'var(--card)', borderRadius: '22px', border: '1px solid var(--line)', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 22px', backgroundColor: '#F8FAFC', borderBottom: '1px solid var(--line)' }}>
                      <h3 style={{ fontSize: '15.5px', fontWeight: '800', color: 'var(--nav)', margin: 0 }}>
                        {dom.num} · {dom.title}
                      </h3>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '820px' }}>
                        <thead>
                          <tr style={{ backgroundColor: 'var(--nav)', color: '#FFFFFF' }}>
                            <th style={{ padding: '12px 10px', width: '60px', textAlign: 'center' }}>S.No</th>
                            <th style={{ padding: '12px 14px', textAlign: 'left', minWidth: '220px' }}>Parameter</th>
                            <th style={{ padding: '12px 10px', width: '80px', textAlign: 'center' }}>Unit</th>
                            {periods.map((p) => {
                              const isCurrent = String(activePeriod) === String(p.id);
                              return (
                                <th key={p.id} style={{ padding: '12px 12px', textAlign: 'right', backgroundColor: isCurrent ? '#2F4BB8' : '#14245C' }}>
                                  {p.period_label || p.label}
                                </th>
                              );
                            })}
                            <th style={{ padding: '12px 14px', textAlign: 'right', backgroundColor: '#10183A', color: '#F5A524' }}>
                              Total / Latest
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {domainParams.map((param, idx) => {
                            const isFx = !!param.formula;
                            const cumVal = getParamCumulative(param.param_key);
                            return (
                              <tr key={param.param_key || idx} style={{ borderBottom: '1px solid var(--line)', backgroundColor: isFx ? 'var(--info-bg)' : (idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC') }}>
                                <td style={{ padding: '10px 10px', textAlign: 'center', fontWeight: '700', color: 'var(--muted)' }}>{param.s_no || '—'}</td>
                                <td style={{ padding: '10px 14px', fontWeight: param.is_bold || isFx ? '800' : '600', color: 'var(--ink)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                    <span>{param.param_name}</span>
                                    {isFx && (
                                      <span style={{ fontSize: '10.5px', fontWeight: '800', padding: '1px 7px', borderRadius: '6px', backgroundColor: 'var(--fx-bg)', color: 'var(--fx)' }}>
                                        fx
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td style={{ padding: '10px 10px', textAlign: 'center', color: 'var(--muted)', fontWeight: '600' }}>{param.unit || '—'}</td>
                                {periods.map((p) => {
                                  const isCurrent = String(activePeriod) === String(p.id);
                                  const raw = (entriesMap[p.id] || {})[param.param_key];
                                  const formatted = formatCellValue(raw, param);
                                  return (
                                    <td
                                      key={`${p.id}-${param.param_key}`}
                                      style={{
                                        padding: '10px 12px',
                                        textAlign: 'right',
                                        fontWeight: formatted === '—' ? '400' : '700',
                                        color: formatted === '—' ? '#8A94B8' : 'var(--ink)',
                                        backgroundColor: isCurrent ? 'rgba(47, 75, 184, 0.08)' : 'transparent'
                                      }}
                                    >
                                      {formatted}
                                    </td>
                                  );
                                })}
                                <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '800', color: 'var(--nav)', backgroundColor: '#F3F5FA' }}>
                                  {formatCellValue(cumVal, param)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* SECTION 4 · ATTACHMENTS (HIDDEN IN CAMERA DETAILS SUB-PAGE)               */}
      {/* ========================================================================= */}
      {!showCameraDetailsPage && (
        <section aria-label="Attached Files and Presentations" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <MonthlyAttachmentsDashboardSection
            module="cctv"
            periodId={isAllMonths ? 'all' : (activePeriodObj?.id || activePeriod)}
            periodLabel={isAllMonths ? 'All Months' : (activePeriodObj?.period_label || 'Selected Month')}
            periods={periods}
            currentUser={null}
            onRefresh={() => { fetchPeriodAttachments(); onRefreshAttachments?.(); }}
          />
        </section>
      )}

      {/* ========================================================================= */}
      {/* CHECKLIST MATRIX MODAL (NVR / WARDEN / ZKTECO READ-ONLY VIEW)             */}
      {/* ========================================================================= */}
      {activeChecklistModal && checklistsSummary.checklists?.[activeChecklistModal] && (() => {
        const info = checklistsSummary.checklists[activeChecklistModal];
        const devs = info.devices || [];
        const daysList = info.days || [];
        const sum = info.summary || {};
        const offNotes = info.offline_remarks || [];
        const q = checklistSearch.trim().toLowerCase();
        const filteredDevs = q
          ? devs.filter(d =>
              String(d.sno || '').toLowerCase().includes(q) ||
              String(d.device_name || '').toLowerCase().includes(q) ||
              String(d.ip_address || '').toLowerCase().includes(q) ||
              String(d.direction || '').toLowerCase().includes(q) ||
              String(d.brand || '').toLowerCase().includes(q)
            )
          : devs;
        const titleMap = {
          nvr: 'Network Video Recorder (NVR) Daily Checklist',
          warden: 'Warden Biometric Device Daily Checklist',
          zkteco: 'ZKTeco & Hikvision Biometric Daily Checklist'
        };

        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1300,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}
            onClick={() => setActiveChecklistModal(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '1220px',
                maxHeight: '92vh',
                backgroundColor: '#ffffff',
                borderRadius: '18px',
                border: '1px solid #CBD5E1',
                boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
              }}
            >
              <div style={{ padding: '14px 20px', backgroundColor: '#14245C', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800' }}>
                    {titleMap[activeChecklistModal]} — {checklistsSummary.period?.period_label || periodDisplayLabel}
                  </h3>
                  <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '2px' }}>
                    {sum.total_devices || 0} devices · {sum.recorded_days || 0}/{sum.working_days || 0} recorded working days · Uptime: {sum.avg_uptime_pct || 0}%
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChecklistModal(null);
                      onOpenDataEntry?.(!isAllMonths ? Number(activePeriod) : null);
                    }}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#F5A524',
                      color: '#14245C',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    Open Daily Entry
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveChecklistModal(null)}
                    aria-label="Close checklist modal"
                    style={{ width: '32px', height: '32px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div style={{ padding: '14px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ position: 'relative', minWidth: '240px', maxWidth: '360px', flex: '1 1 240px' }}>
                    <Search size={14} color="#64748B" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      value={checklistSearch}
                      onChange={(e) => setChecklistSearch(e.target.value)}
                      placeholder="Filter device, IP or location..."
                      style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '10px', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
                    <span style={{ color: '#15803D' }}>✓ Online</span>
                    <span style={{ color: '#B91C1C' }}>✕ Offline</span>
                    <span style={{ color: '#166534' }}>SUN Sunday / Holiday</span>
                    <span style={{ color: '#94A3B8' }}>· Pending</span>
                  </div>
                </div>

                <div style={{ overflowX: 'auto', border: '1px solid #CBD5E1', borderRadius: '12px', maxHeight: '55vh', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '7px 6px', border: '1px solid #2F4BB8', textAlign: 'center' }}>SNO</th>
                        {activeChecklistModal === 'nvr' && (
                          <>
                            <th style={{ padding: '7px 8px', border: '1px solid #2F4BB8', textAlign: 'left' }}>IP ADDRESS</th>
                            <th style={{ padding: '7px 6px', border: '1px solid #2F4BB8', textAlign: 'center' }}>CH</th>
                          </>
                        )}
                        <th style={{ padding: '7px 10px', border: '1px solid #2F4BB8', textAlign: 'left', minWidth: '190px' }}>DEVICE / LOCATION</th>
                        {activeChecklistModal !== 'nvr' && (
                          <th style={{ padding: '7px 8px', border: '1px solid #2F4BB8', textAlign: 'center' }}>
                            {activeChecklistModal === 'warden' ? 'DIRECTION' : 'IP ADDRESS'}
                          </th>
                        )}
                        {activeChecklistModal === 'zkteco' && (
                          <th style={{ padding: '7px 8px', border: '1px solid #2F4BB8', textAlign: 'center' }}>BRAND</th>
                        )}
                        {daysList.map(d => (
                          <th key={d.date} style={{ padding: '5px 4px', border: '1px solid #2F4BB8', textAlign: 'center', minWidth: '28px', backgroundColor: d.is_holiday ? '#0F6B3A' : '#14245C' }}>
                            <div>{d.day_num}</div>
                            <div style={{ fontSize: '8.5px', opacity: 0.8 }}>{d.is_holiday ? 'SUN' : d.weekday}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDevs.map((dev, idx) => (
                        <tr key={dev.id || idx} style={{ backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ padding: '5px 6px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '800' }}>{dev.sno}</td>
                          {activeChecklistModal === 'nvr' && (
                            <>
                              <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{dev.ip_address}</td>
                              <td style={{ padding: '5px 6px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '700' }}>{dev.channel_count}</td>
                            </>
                          )}
                          <td style={{ padding: '5px 10px', border: '1px solid #CBD5E1', fontWeight: '800', color: '#14245C', whiteSpace: 'nowrap' }}>{dev.device_name}</td>
                          {activeChecklistModal !== 'nvr' && (
                            <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontFamily: activeChecklistModal === 'zkteco' ? 'monospace' : 'inherit', fontWeight: '700', whiteSpace: 'nowrap' }}>
                              {dev.ip_address || dev.direction}
                            </td>
                          )}
                          {activeChecklistModal === 'zkteco' && (
                            <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '800' }}>{dev.brand}</td>
                          )}
                          {daysList.map(d => {
                            if (d.is_holiday) {
                              return (
                                <td key={`${dev.id}-${d.date}`} style={{ padding: '4px 2px', border: '1px solid #A7F3D0', backgroundColor: '#C5E0B4', textAlign: 'center', fontSize: '8px', fontWeight: '800', color: '#14532D' }}>
                                  {idx === 0 ? 'SUN' : ''}
                                </td>
                              );
                            }
                            const entry = d.statuses?.[String(dev.id)] || { status: 'PENDING', remark: '' };
                            const st = entry.status || 'PENDING';
                            const sym = st === 'ONLINE' ? '✓' : st === 'OFFLINE' ? '✕' : st === 'NA' ? '—' : '·';
                            const bg = st === 'ONLINE' ? '#ECFDF5' : st === 'OFFLINE' ? '#FEE2E2' : '#F8FAFC';
                            const fg = st === 'ONLINE' ? '#15803D' : st === 'OFFLINE' ? '#B91C1C' : '#94A3B8';
                            return (
                              <td
                                key={`${dev.id}-${d.date}`}
                                title={`${dev.device_name} (${d.date}): ${st}${entry.remark ? ` - ${entry.remark}` : ''}`}
                                style={{ padding: '4px 2px', border: '1px solid #CBD5E1', backgroundColor: bg, color: fg, textAlign: 'center', fontWeight: '900' }}
                              >
                                {sym}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {offNotes.length > 0 && (
                  <div style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: '#FFF7ED', border: '1px solid #FED7AA' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#9A3412', marginBottom: '6px' }}>
                      Offline &amp; Remark Logs ({offNotes.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '120px', overflowY: 'auto' }}>
                      {offNotes.map((n, ni) => (
                        <div key={ni} style={{ fontSize: '11.5px', color: '#7C2D12' }}>
                          <strong>{n.date}</strong> · {n.device_name} ({n.status}){n.remark ? ` — ${n.remark}` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
