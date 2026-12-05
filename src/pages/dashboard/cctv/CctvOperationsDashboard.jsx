import React, { useState, useEffect, useMemo } from 'react';
import { formatINR } from '../../../utils/formatters';
import {
  Video, Download, RefreshCw,
  Search, Camera, Layers
} from 'lucide-react';
import { CANONICAL_CCTV_PARAMETERS } from '../../data_entry/CctvSpreadsheetEntry';
import DashboardRemarksBanner, { extractPeriodRecordRemarks } from '../../../components/common/DashboardRemarksBanner';
import MonthlyAttachmentsDashboardSection from '../../../components/attachments/MonthlyAttachmentsDashboardSection';

const DOMAIN_COLORS = {
  Projects: { hex: '#2F4BB8', bg: '#EAF0FF' },
  Complaints: { hex: '#C2304F', bg: '#FDECEF' },
  'Service request': { hex: '#0FA3A3', bg: '#E6F7F7' },
  PPM: { hex: '#18A058', bg: '#E4F6EC' },
  'Quality Issues': { hex: '#7A4DE0', bg: '#EFE9FB' },
  Expenses: { hex: '#E5A100', bg: '#FFF7E0' },
  'Budget Tracking': { hex: '#E8590C', bg: '#FFF0E6' }
};

function SvgDonut({ segments, size = 132, radius = 48, strokeWidth = 14, centerTop, centerBottom, ariaLabel }) {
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
          fontSize="10.5"
          fontWeight="700"
          fontFamily="'Plus Jakarta Sans', sans-serif"
        >
          {centerBottom}
        </text>
      )}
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
  const [activeMainTab, setActiveMainTab] = useState('camera'); // 'camera' | 'entries'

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
  const [showDailyCameraTable, setShowDailyCameraTable] = useState(false);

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
    { section: 'Projects', num: '01', title: 'Projects', summary: `${totalProjects} Total` },
    { section: 'Complaints', num: '02', title: 'Complaints', summary: `${totalComplaints} Tickets · ${tatComplaints}h TAT` },
    { section: 'Service request', num: '03', title: 'Service requests', summary: `${totalServices} Requests · ${tatServices}h TAT` },
    { section: 'PPM', num: '04', title: 'PPM', summary: `${ppmCount} Checks` },
    { section: 'Quality Issues', num: '05', title: 'Quality issues', summary: `${qualityOpen} Open` },
    { section: 'Expenses', num: '06', title: 'Expenses', summary: formatINR(totalExpenses) },
    { section: 'Budget Tracking', num: '07', title: 'Budget tracking', summary: `${spentPercent}% Spent` }
  ];

  const isAllMonths = !activePeriod || activePeriod === 'all';
  const hasAnyMonthlyEntries = Object.keys(entriesMap).length > 0;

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
      {/* STICKY TOP BAR */}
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
        {/* Row 1: Title + Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#14245C',
              color: '#F5A524',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Video size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: '19px', fontWeight: '800', color: '#14245C', margin: 0, letterSpacing: '-0.02em' }}>
                CCTV, Biometric and Surveillance Operations Dashboard
              </h1>
              <p style={{ fontSize: '12.5px', color: '#5A6590', margin: '2px 0 0 0', fontWeight: '600' }}>
                Active period: <strong style={{ color: '#14245C' }}>{activePeriodObj?.period_label || 'All months (spreadsheet view)'}</strong>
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
              onClick={() => handleExportReport?.()}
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
              <Download size={14} />
              <span>Export report</span>
            </button>
          </div>
        </div>

        {/* Row 2: MONTH chips */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          borderTop: '1px solid #EDF0F8',
          paddingTop: '12px'
        }}>
          <span style={{ fontSize: '11px', fontWeight: '800', color: '#5A6590', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            MONTH
          </span>
          <button
            type="button"
            onClick={() => setActivePeriod('all')}
            style={{
              minHeight: '34px',
              padding: '6px 14px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: isAllMonths ? '800' : '600',
              backgroundColor: isAllMonths ? '#14245C' : '#F3F5FA',
              color: isAllMonths ? '#FFFFFF' : '#10183A',
              border: isAllMonths ? '1px solid #14245C' : '1px solid #E1E6F2',
              cursor: 'pointer'
            }}
          >
            All months (spreadsheet view)
          </button>
          {periods.map((p) => {
            const isSel = String(activePeriod) === String(p.id);
            const entryForMonth = entriesMap[p.id];
            const spend = entryForMonth?.total_expenses ? formatINR(entryForMonth.total_expenses) : '₹0';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePeriod(String(p.id))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  minHeight: '34px',
                  padding: '5px 13px',
                  borderRadius: '9999px',
                  fontSize: '12px',
                  fontWeight: isSel ? '800' : '600',
                  backgroundColor: isSel ? '#14245C' : '#FFFFFF',
                  color: isSel ? '#FFFFFF' : '#10183A',
                  border: isSel ? '1px solid #14245C' : '1px solid #E1E6F2',
                  cursor: 'pointer'
                }}
              >
                <span>{p.period_label || p.label || `Month ${p.id}`}</span>
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: '800',
                  padding: '2px 7px',
                  borderRadius: '9999px',
                  backgroundColor: isSel ? '#F5A524' : '#F3F5FA',
                  color: '#14245C'
                }}>
                  {spend}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 3: Monthly entries filters (visible only on Monthly entries tab) */}
        {activeMainTab === 'entries' && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            borderTop: '1px solid #EDF0F8',
            paddingTop: '12px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
              <div style={{ position: 'relative', minWidth: '220px', flex: '1 1 240px', maxWidth: '320px' }}>
                <Search size={14} color="#5A6590" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                <input
                  type="text"
                  aria-label="Search parameter"
                  placeholder="Search parameter…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    minHeight: '38px',
                    padding: '7px 12px 7px 34px',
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

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: '800', color: '#5A6590', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  SECTION
                </span>
                <select
                  aria-label="Filter section"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  style={{
                    minHeight: '38px',
                    padding: '6px 12px',
                    borderRadius: '10px',
                    border: '1px solid #E1E6F2',
                    backgroundColor: '#FFFFFF',
                    color: '#10183A',
                    fontSize: '12.5px',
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#5A6590', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                VIEW
              </span>
              <div
                role="group"
                aria-label="Dashboard view mode"
                style={{
                  display: 'inline-flex',
                  backgroundColor: '#F3F5FA',
                  border: '1px solid #E1E6F2',
                  borderRadius: '10px',
                  padding: '3px',
                  gap: '2px'
                }}
              >
                {[
                  { id: 'charts', label: 'Charts' },
                  { id: 'tables', label: 'Tables' }
                ].map((opt) => {
                  const isSel = viewMode === opt.id;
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
                        backgroundColor: isSel ? '#14245C' : 'transparent',
                        color: isSel ? '#FFFFFF' : '#5A6590',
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
            </div>
          </div>
        )}
      </div>

      {/* PAGE TABS (Camera status | Monthly entries) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '6px',
        padding: '6px',
        borderRadius: '16px',
        backgroundColor: '#EEF2F8',
        border: '1px solid #DCE3F0'
      }}>
        {[
          {
            id: 'camera',
            title: 'Camera status',
            subtitle: 'Online status, offline tracker and 30-day history',
            icon: Camera
          },
          {
            id: 'entries',
            title: 'Monthly entries',
            subtitle: 'Projects, complaints, service, PPM, quality and budget',
            icon: Layers
          }
        ].map((tab) => {
          const IconComp = tab.icon;
          const isSel = activeMainTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMainTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                padding: '12px 16px',
                borderRadius: '12px',
                border: isSel ? '1px solid #D6DFF0' : '1px solid transparent',
                backgroundColor: isSel ? '#FFFFFF' : 'transparent',
                color: isSel ? '#14245C' : '#475569',
                textAlign: 'left',
                cursor: 'pointer',
                boxShadow: isSel ? '0 4px 14px rgba(20, 36, 92, 0.08)' : 'none',
                transition: 'all 0.18s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: isSel ? 'linear-gradient(135deg, #14245C 0%, #243B8A 100%)' : 'rgba(255, 255, 255, 0.7)',
                  color: isSel ? '#FFFFFF' : '#64748B',
                  border: isSel ? 'none' : '1px solid #E2E8F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: isSel ? '0 3px 8px rgba(20, 36, 92, 0.22)' : 'none'
                }}>
                  <IconComp size={19} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '14.5px', fontWeight: '800', color: isSel ? '#14245C' : '#475569' }}>
                    {tab.title}
                  </div>
                  <div style={{ fontSize: '12px', color: isSel ? '#5A6590' : '#64748B', fontWeight: '600', marginTop: '2px' }}>
                    {tab.subtitle}
                  </div>
                </div>
              </div>
              {isSel && (
                <span style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#F5A524',
                  boxShadow: '0 0 0 4px rgba(245, 165, 36, 0.2)',
                  flexShrink: 0
                }} />
              )}
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1 · CAMERA STATUS                                                     */}
      {/* ========================================================================= */}
      {activeMainTab === 'camera' && (() => {
        const locs = cameraStatusData.locations || [];
        const totalCams = locs.reduce((a, l) => a + Number(l.total_cameras || 0), 0);
        const daily = cameraStatusData.daily_matrix || [];
        const workingDays = daily.filter((d) => !d.is_holiday && d.total_status);
        const latestDay = workingDays.length > 0 ? workingDays[workingDays.length - 1] : null;
        const latestOnline = latestDay ? latestDay.total_status.online : totalCams;
        const latestOffline = latestDay ? latestDay.total_status.offline : 0;
        const avgUptimePct = workingDays.length > 0 && totalCams > 0
          ? Number(((workingDays.reduce((acc, d) => acc + Number(d.total_status?.online || 0), 0) / (workingDays.length * totalCams)) * 100).toFixed(1))
          : 100.0;

        const displayedIncidents = isAllMonths && cameraStatusData.all_incidents.length > 0
          ? cameraStatusData.all_incidents
          : cameraStatusData.incidents;
        const resolvedInc = displayedIncidents.filter((x) => !!x.online_back_date).length;
        const ongoingInc = displayedIncidents.length - resolvedInc;
        const monthsWithIncidents = periods.filter((p) => Number(cameraStatusData.incident_counts_by_period?.[String(p.id)] || 0) > 0);

        if (locs.length === 0) {
          return (
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              border: '2px dashed #E1E6F2',
              padding: '44px 24px',
              textAlign: 'center'
            }}>
              <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#14245C', margin: '0 0 6px 0' }}>
                No CCTV Camera Status recorded for this period
              </h2>
              <p style={{ fontSize: '13px', color: '#5A6590', margin: '0 0 16px 0' }}>
                Open Camera Log (Page 2) to configure locations and log offline incidents.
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
                Update Camera Log
              </button>
            </div>
          );
        }

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Camera Status Header */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E1E6F2',
              padding: '18px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#14245C', margin: 0 }}>
                  CCTV Camera Online Status &amp; Offline Tracker
                </h2>
                <p style={{ fontSize: '12.5px', color: '#5A6590', margin: '3px 0 0 0', fontWeight: '600' }}>
                  {cameraStatusData.period?.period_label || 'Active Month'} · {totalCams.toLocaleString('en-IN')} cameras across {locs.length} locations
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {monthsWithIncidents.map((mp) => (
                  <button
                    key={`inc-jump-${mp.id}`}
                    type="button"
                    onClick={() => setActivePeriod(String(mp.id))}
                    style={{
                      minHeight: '34px',
                      padding: '5px 12px',
                      borderRadius: '9999px',
                      border: '1px solid #FED7AA',
                      backgroundColor: '#FFF1DD',
                      color: '#8A4A00',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    {mp.period_label} ({cameraStatusData.incident_counts_by_period[String(mp.id)]} incident)
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowDailyCameraTable((s) => !s)}
                  style={{
                    minHeight: '40px',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    border: '1px solid #14245C',
                    backgroundColor: showDailyCameraTable ? '#14245C' : '#FFFFFF',
                    color: showDailyCameraTable ? '#FFFFFF' : '#14245C',
                    fontSize: '12.5px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {showDailyCameraTable ? 'Hide 30-Day Table' : 'View 30-Day Table'}
                </button>
              </div>
            </div>

            {/* 4 Summary Tiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '16px' }}>
              <div style={{ backgroundColor: '#14245C', color: '#FFFFFF', borderRadius: '18px', padding: '20px', border: '1px solid #14245C' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.06em', color: '#CBD5E1', textTransform: 'uppercase' }}>
                  Monthly camera uptime
                </div>
                <div style={{ fontSize: '34px', fontWeight: '800', color: '#F5A524', marginTop: '8px', lineHeight: 1.1 }}>
                  {avgUptimePct.toFixed(1)}%
                </div>
                <div style={{ fontSize: '12px', color: '#E2E8F0', marginTop: '6px', fontWeight: '600' }}>
                  Across {workingDays.length} working days
                </div>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', padding: '20px', border: '1px solid #E1E6F2' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.06em', color: '#5A6590', textTransform: 'uppercase' }}>
                  Online on latest working day
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#0F6B3A', marginTop: '8px', lineHeight: 1.1 }}>
                  {latestOnline.toLocaleString('en-IN')} <span style={{ fontSize: '15px', fontWeight: '700', color: '#5A6590' }}>/ {totalCams.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ fontSize: '12px', color: '#5A6590', marginTop: '6px', fontWeight: '600' }}>
                  Status: All online operational
                </div>
              </div>

              <div style={{ backgroundColor: '#FFF1DD', borderRadius: '18px', padding: '20px', border: '1px solid #FED7AA' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.06em', color: '#8A4A00', textTransform: 'uppercase' }}>
                  Offline cameras now
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#8A4A00', marginTop: '8px', lineHeight: 1.1 }}>
                  {latestOffline.toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: '12px', color: '#8A4A00', marginTop: '6px', fontWeight: '700' }}>
                  {latestOffline > 0 ? 'Attention required' : '0 offline on latest day'}
                </div>
              </div>

              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', padding: '20px', border: '1px solid #E1E6F2' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.06em', color: '#5A6590', textTransform: 'uppercase' }}>
                  Offline incidents logged
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: '#14245C', marginTop: '8px', lineHeight: 1.1 }}>
                  {displayedIncidents.length}
                </div>
                <div style={{ fontSize: '12px', color: '#5A6590', marginTop: '6px', fontWeight: '700' }}>
                  <span style={{ color: '#0F6B3A' }}>{resolvedInc} resolved</span> · <span style={{ color: ongoingInc > 0 ? '#8A4A00' : '#5A6590' }}>{ongoingInc} still offline</span>
                </div>
              </div>
            </div>

            {/* Location by Day Heatmap Card */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E1E6F2',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#10183A' }}>
                    Location by day availability heatmap
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#5A6590', fontWeight: '600' }}>
                    Hover any day square for daily offline count
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '11.5px', fontWeight: '700', color: '#5A6590' }}>
                  {[
                    { color: '#CDEFD9', label: 'All online' },
                    { color: '#FFE3BD', label: '<2% offline' },
                    { color: '#F9B66B', label: '2–5% offline' },
                    { color: '#E8574A', label: '>5% offline' },
                    { color: '#E1E6F2', label: 'Sunday/holiday' }
                  ].map((lg) => (
                    <span key={lg.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: lg.color, border: '1px solid rgba(16,24,58,0.08)' }} />
                      {lg.label}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
                gap: '14px'
              }}>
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
                  const upColor = locUptime >= 99 ? '#0F6B3A' : (locUptime >= 97 ? '#8A4A00' : '#A32626');
                  const upBg = locUptime >= 99 ? '#E4F6EC' : (locUptime >= 97 ? '#FFF1DD' : '#FBE3E3');

                  return (
                    <div
                      key={loc.id || `hm-${li}`}
                      style={{
                        backgroundColor: '#FAFBFD',
                        borderRadius: '14px',
                        border: '1px solid #E1E6F2',
                        borderTop: `4px solid ${accent}`,
                        padding: '14px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px'
                      }}
                    >
                      {/* Card Header: Location + Uptime % */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: accent, flexShrink: 0 }} />
                          <span style={{ fontSize: '14px', fontWeight: '800', color: '#10183A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {loc.location_name}
                          </span>
                        </div>
                        <span style={{
                          padding: '3px 9px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '800',
                          backgroundColor: upBg,
                          color: upColor,
                          flexShrink: 0
                        }}>
                          {locUptime.toFixed(1)}%
                        </span>
                      </div>

                      {/* Counts Row: Total / Online / Offline */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '10px', border: '1px solid #E5EAF4', padding: '7px 10px' }}>
                          <div style={{ fontSize: '10px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Total</div>
                          <div style={{ fontSize: '15px', fontWeight: '800', color: '#14245C', marginTop: '1px' }}>
                            {latestTot.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div style={{ backgroundColor: '#F0FDF4', borderRadius: '10px', border: '1px solid #BBF7D0', padding: '7px 10px' }}>
                          <div style={{ fontSize: '10px', fontWeight: '700', color: '#15803D', textTransform: 'uppercase' }}>Online</div>
                          <div style={{ fontSize: '15px', fontWeight: '800', color: '#0F6B3A', marginTop: '1px' }}>
                            {latestOn.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div style={{
                          backgroundColor: latestOff > 0 ? '#FFF7ED' : '#F8FAFC',
                          borderRadius: '10px',
                          border: `1px solid ${latestOff > 0 ? '#FED7AA' : '#E5EAF4'}`,
                          padding: '7px 10px'
                        }}>
                          <div style={{ fontSize: '10px', fontWeight: '700', color: latestOff > 0 ? '#9A3412' : '#64748B', textTransform: 'uppercase' }}>Offline</div>
                          <div style={{ fontSize: '15px', fontWeight: '800', color: latestOff > 0 ? '#A32626' : '#0F6B3A', marginTop: '1px' }}>
                            {latestOff.toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>

                      {/* Day-by-Day Heatmap Grid */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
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
                                width: '27px',
                                height: '27px',
                                borderRadius: '6px',
                                backgroundColor: bg,
                                color: d.is_holiday ? '#64748B' : (isDarkBg ? '#FFFFFF' : '#14245C'),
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
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Offline Camera Incident and Remark History */}
            <div style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E1E6F2',
              overflow: 'hidden'
            }}>
              <div style={{ padding: '14px 20px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2', fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
                Offline Camera Incident and Remark History ({displayedIncidents.length})
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '720px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                      <th style={{ padding: '11px 14px', textAlign: 'left' }}>Location</th>
                      <th style={{ padding: '11px 12px', textAlign: 'center' }}>Offline From</th>
                      <th style={{ padding: '11px 12px', textAlign: 'center' }}>Back Online</th>
                      <th style={{ padding: '11px 12px', textAlign: 'center' }}>Offline Qty</th>
                      <th style={{ padding: '11px 12px', textAlign: 'center' }}>Downtime</th>
                      <th style={{ padding: '11px 14px', textAlign: 'left' }}>Remark</th>
                      <th style={{ padding: '11px 12px', textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedIncidents.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ padding: '24px', textAlign: 'center', color: '#0F6B3A', fontWeight: '700' }}>
                          All {totalCams} cameras online — no offline incidents logged.
                        </td>
                      </tr>
                    ) : displayedIncidents.map((inc, idx) => {
                      const isResolved = !!inc.online_back_date;
                      return (
                        <tr
                          key={inc.id || idx}
                          style={{
                            borderBottom: '1px solid #E1E6F2',
                            backgroundColor: isResolved ? '#FFFFFF' : '#FFFBEB'
                          }}
                        >
                          <td style={{ padding: '10px 14px', fontWeight: '800', color: '#10183A' }}>
                            {inc.location_name}
                            {inc.period_label && isAllMonths && (
                              <span style={{ marginLeft: '6px', fontSize: '10.5px', fontWeight: '700', color: '#2F4BB8', backgroundColor: '#EAF0FF', padding: '2px 7px', borderRadius: '9999px' }}>
                                {inc.period_label}
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '600' }}>{inc.offline_from}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '600' }}>{inc.online_back_date || '—'}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '800', color: '#A32626' }}>{inc.offline_count}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: '700' }}>
                            {inc.days_offline !== null && inc.days_offline !== undefined ? `${inc.days_offline} d` : 'Ongoing'}
                          </td>
                          <td style={{ padding: '10px 14px', color: '#10183A' }}>{inc.remark || '—'}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '3px 10px',
                              borderRadius: '9999px',
                              fontSize: '11px',
                              fontWeight: '800',
                              backgroundColor: isResolved ? '#E4F6EC' : '#FFF1DD',
                              color: isResolved ? '#0F6B3A' : '#8A4A00'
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

              {/* Expandable 30-Day Daily Matrix */}
              {showDailyCameraTable && daily.length > 0 && (
                <div style={{ overflowX: 'auto', borderTop: '2px solid #E1E6F2', maxHeight: '520px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', minWidth: '1080px' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
                      <tr>
                        <th rowSpan={2} style={{ padding: '8px', backgroundColor: '#14245C', color: '#FFFFFF', border: '1px solid #2F4BB8' }}>DATE</th>
                        {locs.map((loc, li) => (
                          <th key={li} colSpan={3} style={{ padding: '7px 8px', backgroundColor: loc.header_color || '#14245C', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', textAlign: 'center' }}>
                            {loc.location_name}
                          </th>
                        ))}
                        <th rowSpan={2} style={{ padding: '8px', backgroundColor: '#C2304F', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)' }}>TOTAL STATUS</th>
                        <th rowSpan={2} style={{ padding: '8px', backgroundColor: '#14245C', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)', minWidth: '170px' }}>REMARKS</th>
                      </tr>
                      <tr style={{ backgroundColor: '#EAF0FF', color: '#14245C' }}>
                        {locs.map((_, li) => (
                          <React.Fragment key={li}>
                            <th style={{ padding: '4px', border: '1px solid #CBD5E1' }}>total</th>
                            <th style={{ padding: '4px', border: '1px solid #CBD5E1' }}>online</th>
                            <th style={{ padding: '4px', border: '1px solid #CBD5E1' }}>offline</th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {daily.map((day, di) => {
                        if (day.is_holiday) {
                          return (
                            <tr key={di} style={{ backgroundColor: '#E1E6F2', fontWeight: '700', color: '#5A6590' }}>
                              <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>{day.date}</td>
                              <td colSpan={locs.length * 3} style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>{day.holiday_label}</td>
                              <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>—</td>
                              <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center' }}>—</td>
                            </tr>
                          );
                        }
                        const ts = day.total_status || { total: 0, online: 0, offline: 0 };
                        const hasOff = Number(ts.offline || 0) > 0;
                        return (
                          <tr key={di} style={{ backgroundColor: hasOff ? '#FFFBEB' : '#FFFFFF' }}>
                            <td style={{ padding: '5px 8px', border: '1px solid #E1E6F2', textAlign: 'center', fontWeight: '700' }}>{day.date}</td>
                            {locs.map((loc, li) => {
                              const dl = (day.locations || []).find((x) => x.location_name === loc.location_name) || { total: 0, online: 0, offline: 0 };
                              return (
                                <React.Fragment key={li}>
                                  <td style={{ padding: '5px', border: '1px solid #E1E6F2', textAlign: 'center' }}>{dl.total}</td>
                                  <td style={{ padding: '5px', border: '1px solid #E1E6F2', textAlign: 'center', color: '#0F6B3A', fontWeight: '700' }}>{dl.online}</td>
                                  <td style={{ padding: '5px', border: '1px solid #E1E6F2', textAlign: 'center', fontWeight: dl.offline > 0 ? '800' : '500', color: dl.offline > 0 ? '#A32626' : '#5A6590', backgroundColor: dl.offline > 0 ? '#FBE3E3' : 'transparent' }}>{dl.offline}</td>
                                </React.Fragment>
                              );
                            })}
                            <td style={{ padding: '5px 8px', border: '1px solid #E1E6F2', textAlign: 'center' }}>
                              <span style={{
                                display: 'inline-block',
                                padding: '2px 9px',
                                borderRadius: '9999px',
                                fontWeight: '800',
                                backgroundColor: hasOff ? '#FFF1DD' : '#E4F6EC',
                                color: hasOff ? '#8A4A00' : '#0F6B3A'
                              }}>
                                {ts.online}/{ts.total} · {ts.offline} off
                              </span>
                            </td>
                            <td style={{ padding: '5px 8px', border: '1px solid #E1E6F2', textAlign: 'left', color: '#8A4A00', fontWeight: '600' }}>
                              {(day.incidents || []).length > 0
                                ? day.incidents.map((x) => `${x.location_name} (${x.offline_count} off)${x.remark ? `: ${x.remark}` : ''}`).join(' | ')
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* TAB 2 · MONTHLY ENTRIES                                                   */}
      {/* ========================================================================= */}
      {activeMainTab === 'entries' && (
        !loadingEntries && !hasAnyMonthlyEntries ? (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            border: '2px dashed #E1E6F2',
            padding: '44px 24px',
            textAlign: 'center'
          }}>
            <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#14245C', margin: '0 0 6px 0' }}>
              No monthly CCTV entries recorded for this period
            </h2>
            <p style={{ fontSize: '13px', color: '#5A6590', margin: '0 0 16px 0' }}>
              Open Data Entry to enter Projects, Complaints, Service requests, PPM, Quality Issues, and Budget values.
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
              Open data entry
            </button>
          </div>
        ) : (
          <>
            {/* 6 KPI CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
              {/* 1. Projects */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', borderTop: '5px solid #2F4BB8', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#2F4BB8' }}>Projects</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#10183A', margin: '6px 0 12px 0' }}>{totalProjects} Total</div>
                {[
                  { label: 'Completed', value: completedProjects },
                  { label: 'In progress', value: inProgressProjects },
                  { label: 'Total', value: totalProjects }
                ].map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '12.5px' }}>
                    <span style={{ color: '#5A6590', fontWeight: '600' }}>{r.label}</span>
                    <strong style={{ color: '#10183A', fontWeight: '800' }}>{r.value}</strong>
                  </div>
                ))}
              </div>

              {/* 2. Complaints & TAT */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', borderTop: '5px solid #C2304F', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#C2304F' }}>Complaints &amp; TAT</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#10183A', margin: '6px 0 12px 0' }}>{totalComplaints} Tickets</div>
                {[
                  { label: 'CCTV / Biometric / Flapbarrier', value: `${complaintsCctv} / ${complaintsBio} / ${complaintsFlap}` },
                  { label: 'Repeated complaints', value: repeatedComplaints },
                  { label: 'Time taken (Hrs)', value: complaintsTimeHrs.toFixed(1) },
                  { label: 'Avg TAT (Hrs)', value: `${tatComplaints.toFixed(1)} h` }
                ].map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '12.5px' }}>
                    <span style={{ color: '#5A6590', fontWeight: '600' }}>{r.label}</span>
                    <strong style={{ color: '#10183A', fontWeight: '800' }}>{r.value}</strong>
                  </div>
                ))}
              </div>

              {/* 3. Service Requests & TAT */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', borderTop: '5px solid #0FA3A3', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#0FA3A3' }}>Service Requests &amp; TAT</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#10183A', margin: '6px 0 12px 0' }}>{totalServices} Requests</div>
                {[
                  { label: 'CCTV / Biometric / Flapbarrier', value: `${serviceCctv} / ${serviceBio} / ${serviceFlap}` },
                  { label: 'Repeated work', value: repeatedServices },
                  { label: 'Time taken (Hrs)', value: serviceTimeHrs.toFixed(1) },
                  { label: 'Avg TAT (Hrs)', value: `${tatServices.toFixed(1)} h` }
                ].map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '12.5px' }}>
                    <span style={{ color: '#5A6590', fontWeight: '600' }}>{r.label}</span>
                    <strong style={{ color: '#10183A', fontWeight: '800' }}>{r.value}</strong>
                  </div>
                ))}
              </div>

              {/* 4. PPM */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', borderTop: '5px solid #18A058', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#18A058' }}>PPM</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#10183A', margin: '6px 0 12px 0' }}>{ppmCount} Checks</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '12.5px' }}>
                  <span style={{ color: '#5A6590', fontWeight: '600' }}>Preventive maintenance count</span>
                  <strong style={{ color: '#10183A', fontWeight: '800' }}>{ppmCount}</strong>
                </div>
              </div>

              {/* 5. Quality Issues */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', borderTop: '5px solid #7A4DE0', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#7A4DE0' }}>Quality Issues</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#10183A', margin: '6px 0 12px 0' }}>{qualityOpen} Open</div>
                {[
                  { label: 'Received', value: qualityReceived },
                  { label: 'Closed', value: qualityClosed },
                  { label: 'Open (Received − Closed)', value: qualityOpen }
                ].map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #EDF0F8', fontSize: '12.5px' }}>
                    <span style={{ color: '#5A6590', fontWeight: '600' }}>{r.label}</span>
                    <strong style={{ color: '#10183A', fontWeight: '800' }}>{r.value}</strong>
                  </div>
                ))}
              </div>

              {/* 6. Expenses & Budget (Navy Card) */}
              <div style={{ backgroundColor: '#14245C', color: '#FFFFFF', borderRadius: '18px', border: '1px solid #14245C', borderTop: '5px solid #E8590C', padding: '18px 20px' }}>
                <div style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#F5A524' }}>Expenses &amp; Budget</div>
                <div style={{ fontSize: '26px', fontWeight: '800', color: '#F5A524', margin: '6px 0 12px 0' }}>{formatINR(totalExpenses)}</div>
                {[
                  { label: 'Material', value: formatINR(materialExpenses) },
                  { label: 'Labour', value: formatINR(labourExpenses) },
                  { label: 'Approved budget', value: formatINR(approvedBudget) },
                  { label: 'Cumulative spent', value: formatINR(cumulativeBudgetSpent) },
                  { label: 'Balance', value: formatINR(budgetBalance) }
                ].map((r) => (
                  <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderTop: '1px solid rgba(255,255,255,0.12)', fontSize: '12px' }}>
                    <span style={{ color: '#CBD5E1', fontWeight: '600' }}>{r.label}</span>
                    <strong style={{ color: '#FFFFFF', fontWeight: '800' }}>{r.value}</strong>
                  </div>
                ))}
              </div>
            </div>

            {viewMode === 'charts' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* Monthly Spend and Trend Stacked Column Chart */}
                <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', padding: '20px 22px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                    <div>
                      <h2 style={{ fontSize: '16px', fontWeight: '800', color: '#10183A', margin: 0 }}>Monthly spend and trend</h2>
                      <p style={{ fontSize: '12px', color: '#5A6590', margin: '2px 0 0 0', fontWeight: '600' }}>Material vs Labour stacked expenditure across billing periods</p>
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
                          style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', gap: '14px', minWidth: '560px', height: '210px', paddingTop: '24px', borderBottom: '2px solid #E1E6F2' }}
                        >
                          {trendData.map((d) => {
                            const matH = d.mat > 0 ? Math.max(6, Math.round((d.mat / maxSpend) * 145)) : 0;
                            const labH = d.lab > 0 ? Math.max(6, Math.round((d.lab / maxSpend) * 145)) : 0;
                            return (
                              <div key={d.id} style={{ flex: '1 1 0', maxWidth: '76px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '11px', fontWeight: '800', color: '#10183A', whiteSpace: 'nowrap' }}>{formatINR(d.tot)}</span>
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
                        <div style={{ display: 'flex', justifyContent: 'space-around', gap: '14px', minWidth: '560px', paddingTop: '8px' }}>
                          {trendData.map((d) => (
                            <div key={`lbl-${d.id}`} style={{ flex: '1 1 0', maxWidth: '76px', textAlign: 'center', fontSize: '11.5px', fontWeight: d.isSelected ? '800' : '600', color: d.isSelected ? '#2F4BB8' : '#5A6590' }}>
                              {d.label}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* 7 Domain Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '16px' }}>
                  {domainConfigs.map((dom) => {
                    const domainParams = filteredParameters.filter((p) => p.section === dom.section);
                    if (domainParams.length === 0) return null;
                    const theme = DOMAIN_COLORS[dom.section] || { hex: '#14245C', bg: '#F3F5FA' };

                    return (
                      <div key={dom.section} style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        <div style={{
                          padding: '14px 18px',
                          backgroundColor: theme.bg,
                          borderLeft: `6px solid ${theme.hex}`,
                          borderBottom: '1px solid #E1E6F2',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}>
                          <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#10183A' }}>
                            {dom.num} · {dom.title}
                          </div>
                          <span style={{ fontSize: '12px', fontWeight: '800', color: theme.hex }}>{dom.summary}</span>
                        </div>

                        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                          {dom.section === 'Projects' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                              <SvgDonut
                                centerTop={String(totalProjects)}
                                centerBottom="Projects"
                                ariaLabel={`Projects donut: ${completedProjects} completed, ${inProgressProjects} in progress`}
                                segments={[
                                  { label: 'Completed', value: completedProjects, color: '#18A058' },
                                  { label: 'In progress', value: inProgressProjects, color: '#2F4BB8' }
                                ]}
                              />
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', flex: 1 }}>
                                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#E4F6EC' }}>
                                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#0F6B3A' }}>Completed</div>
                                  <div style={{ fontSize: '20px', fontWeight: '800', color: '#0F6B3A' }}>{completedProjects}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#EAF0FF' }}>
                                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#2F4BB8' }}>In Progress</div>
                                  <div style={{ fontSize: '20px', fontWeight: '800', color: '#2F4BB8' }}>{inProgressProjects}</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {dom.section === 'Expenses' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                              <SvgDonut
                                centerTop={formatINR(totalExpenses)}
                                centerBottom="Total"
                                ariaLabel={`Expenses donut: Material ${formatINR(materialExpenses)}, Labour ${formatINR(labourExpenses)}`}
                                segments={[
                                  { label: 'Material', value: materialExpenses, color: '#14245C' },
                                  { label: 'Labour', value: labourExpenses, color: '#E5A100' }
                                ]}
                              />
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', flex: 1 }}>
                                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#F3F5FA' }}>
                                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#5A6590' }}>Material</div>
                                  <div style={{ fontSize: '16px', fontWeight: '800', color: '#14245C' }}>{formatINR(materialExpenses)}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#FFF7E0' }}>
                                  <div style={{ fontSize: '11px', fontWeight: '700', color: '#8A4A00' }}>Labour</div>
                                  <div style={{ fontSize: '16px', fontWeight: '800', color: '#8A4A00' }}>{formatINR(labourExpenses)}</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {(dom.section === 'Complaints' || dom.section === 'Service request') && (() => {
                            const items = dom.section === 'Complaints'
                              ? [
                                  { label: 'CCTV', val: complaintsCctv, color: '#C2304F' },
                                  { label: 'Biometric', val: complaintsBio, color: '#2F4BB8' },
                                  { label: 'Flapbarrier', val: complaintsFlap, color: '#E5A100' }
                                ]
                              : [
                                  { label: 'CCTV', val: serviceCctv, color: '#0FA3A3' },
                                  { label: 'Biometric', val: serviceBio, color: '#2F4BB8' },
                                  { label: 'Flapbarrier', val: serviceFlap, color: '#18A058' }
                                ];
                            const maxV = Math.max(...items.map((x) => x.val), 1);
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {items.map((it) => (
                                  <div key={it.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700' }}>
                                      <span>{it.label}</span>
                                      <strong>{it.val}</strong>
                                    </div>
                                    <div style={{ height: '9px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                                      <div style={{ width: `${Math.round((it.val / maxV) * 100)}%`, height: '100%', backgroundColor: it.color, borderRadius: '9999px' }} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}

                          {dom.section === 'PPM' && (() => {
                            const ppmRows = periods.map((p) => ({
                              label: p.period_label || p.label,
                              val: Number((entriesMap[p.id] || {}).ppm_count || 0)
                            }));
                            const maxP = Math.max(...ppmRows.map((x) => x.val), 1);
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {ppmRows.map((pr) => (
                                  <div key={pr.label} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 48px', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                                    <span style={{ fontWeight: '700', color: '#5A6590' }}>{pr.label}</span>
                                    <div style={{ height: '9px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                                      <div style={{ width: `${Math.round((pr.val / maxP) * 100)}%`, height: '100%', backgroundColor: '#18A058', borderRadius: '9999px' }} />
                                    </div>
                                    <strong style={{ textAlign: 'right', color: '#10183A' }}>{pr.val}</strong>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}

                          {dom.section === 'Quality Issues' && (() => {
                            const pct = qualityReceived > 0 ? Math.round((qualityClosed / qualityReceived) * 100) : 100;
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: '700' }}>
                                  <span>Closed vs Received</span>
                                  <span>{qualityClosed} / {qualityReceived} ({pct}%)</span>
                                </div>
                                <div style={{ height: '12px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                                  <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', backgroundColor: '#7A4DE0', borderRadius: '9999px' }} />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                  <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#F3F5FA', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#5A6590' }}>Received</div><strong>{qualityReceived}</strong></div>
                                  <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#E4F6EC', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#0F6B3A' }}>Closed</div><strong>{qualityClosed}</strong></div>
                                  <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#FFF1DD', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#8A4A00' }}>Open</div><strong>{qualityOpen}</strong></div>
                                </div>
                              </div>
                            );
                          })()}

                          {dom.section === 'Budget Tracking' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: '700' }}>
                                <span>Spent vs Approved</span>
                                <span>{formatINR(cumulativeBudgetSpent)} / {formatINR(approvedBudget)} ({spentPercent}%)</span>
                              </div>
                              <div style={{ height: '12px', borderRadius: '9999px', backgroundColor: '#EDF0F8', overflow: 'hidden' }}>
                                <div style={{ width: `${Math.min(100, Number(spentPercent) || 0)}%`, height: '100%', backgroundColor: '#E8590C', borderRadius: '9999px' }} />
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#F3F5FA', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#5A6590' }}>Approved</div><strong>{formatINR(approvedBudget)}</strong></div>
                                <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#FFF0E6', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#E8590C' }}>Spent</div><strong>{formatINR(cumulativeBudgetSpent)}</strong></div>
                                <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#E4F6EC', textAlign: 'center' }}><div style={{ fontSize: '11px', color: '#0F6B3A' }}>Balance</div><strong>{formatINR(budgetBalance)}</strong></div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* TABLES VIEW */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {domainConfigs.map((dom) => {
                  const domainParams = filteredParameters.filter((p) => p.section === dom.section);
                  if (domainParams.length === 0) return null;
                  return (
                    <div key={`tbl-${dom.section}`} style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
                      <div style={{ padding: '14px 20px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2' }}>
                        <h2 style={{ fontSize: '15.5px', fontWeight: '800', color: '#14245C', margin: 0 }}>
                          {dom.num} · {dom.title}
                        </h2>
                      </div>
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '820px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                              <th style={{ padding: '11px 10px', width: '60px', textAlign: 'center' }}>S.No</th>
                              <th style={{ padding: '11px 14px', textAlign: 'left', minWidth: '220px' }}>Parameter</th>
                              <th style={{ padding: '11px 10px', width: '80px', textAlign: 'center' }}>Unit</th>
                              {periods.map((p) => {
                                const isCurrent = String(activePeriod) === String(p.id);
                                return (
                                  <th key={p.id} style={{ padding: '11px 12px', textAlign: 'right', backgroundColor: isCurrent ? '#2F4BB8' : '#14245C' }}>
                                    {p.period_label || p.label}
                                  </th>
                                );
                              })}
                              <th style={{ padding: '11px 14px', textAlign: 'right', backgroundColor: '#10183A', color: '#F5A524' }}>
                                Total / Latest
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {domainParams.map((param, idx) => {
                              const isFx = !!param.formula;
                              const cumVal = getParamCumulative(param.param_key);
                              return (
                                <tr key={param.param_key || idx} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: isFx ? '#EAF0FF' : (idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC') }}>
                                  <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: '700', color: '#5A6590' }}>{param.s_no || '—'}</td>
                                  <td style={{ padding: '9px 14px', fontWeight: param.is_bold || isFx ? '800' : '600', color: '#10183A' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                                      <span>{param.param_name}</span>
                                      {isFx && (
                                        <span style={{ fontSize: '10px', fontWeight: '800', padding: '1px 6px', borderRadius: '5px', backgroundColor: '#EFE9FB', color: '#5B34B5' }}>
                                          fx
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td style={{ padding: '9px 10px', textAlign: 'center', color: '#5A6590', fontWeight: '600' }}>{param.unit || '—'}</td>
                                  {periods.map((p) => {
                                    const isCurrent = String(activePeriod) === String(p.id);
                                    const raw = (entriesMap[p.id] || {})[param.param_key];
                                    const formatted = formatCellValue(raw, param);
                                    return (
                                      <td
                                        key={`${p.id}-${param.param_key}`}
                                        style={{
                                          padding: '9px 12px',
                                          textAlign: 'right',
                                          fontWeight: formatted === '—' ? '400' : '700',
                                          color: formatted === '—' ? '#8A94B8' : '#10183A',
                                          backgroundColor: isCurrent ? 'rgba(47, 75, 184, 0.08)' : 'transparent'
                                        }}
                                      >
                                        {formatted}
                                      </td>
                                    );
                                  })}
                                  <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C', backgroundColor: '#F3F5FA' }}>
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
          </>
        )
      )}

      {/* ========================================================================= */}
      {/* BOTTOM SECTIONS (SHOWN ON BOTH TABS)                                      */}
      {/* ========================================================================= */}
      <MonthlyAttachmentsDashboardSection
        module="cctv"
        periodId={isAllMonths ? 'all' : (activePeriodObj?.id || activePeriod)}
        periodLabel={isAllMonths ? 'All Months' : (activePeriodObj?.period_label || 'Selected Month')}
        periods={periods}
        currentUser={null}
        onRefresh={() => { fetchPeriodAttachments(); onRefreshAttachments?.(); }}
      />

      <DashboardRemarksBanner
        title="CCTV Operational Remarks & Notes"
        remarks={extractPeriodRecordRemarks(entriesMap, periods, activePeriod)}
      />
    </div>
  );
}
