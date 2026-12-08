import React, { useState, useEffect, useMemo } from 'react';
import { formatINR } from '../../utils/formatters';
import MonthlyAttachmentsModal from '../../components/attachments/MonthlyAttachmentsModal';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import {
  Save, RefreshCw, CheckCircle2, AlertCircle, Copy, Lock, Unlock, Paperclip
} from 'lucide-react';
import HostelDailyOccupancyPanel from './HostelDailyOccupancyPanel';
import './HostelSpreadsheetEntry.css';
import {
  HOSTEL_BUDGET_HEADS,
  TOTAL_SANCTIONED_BUDGET,
  TOTAL_MONTH_LIMIT,
  getBudgetMonthCol
} from '../../utils/hostelBudgetConstants';

const SECTION_TABS = [
  { id: 'all', num: 1, label: 'All Sections' },
  { id: 'daily_institute', num: 2, label: 'Daily institute occupancy' },
  { id: 'multi_month', num: 3, label: 'Multi-month ledger' },
  { id: 'income', num: 4, label: 'Income & Fee Collection' }
];

export default function HostelSpreadsheetEntry({
  activePeriodObj,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  hostelCensusDraft = {},
  handleHostelCensusChange,
  fetchData,
  handleToggleLock,
  attachmentCount = 0,
  onOpenAttachments = null,
  entryMessage = null
}) {
  const [activeView, setActiveView] = useState('all');
  const [parameters, setParameters] = useState([]);
  const [loadingParams, setLoadingParams] = useState(true);
  const [localMessage, setLocalMessage] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showAttachmentsModal, setShowAttachmentsModal] = useState(false);

  const isClosed = !!activePeriodObj?.is_closed;
  const periods = computedMatrix?.periods || [];
  const currPeriodIdStr = String(editingPeriodId);

  // Fetch parameters from Master Data API
  const fetchParameters = async () => {
    try {
      setLoadingParams(true);
      const res = await fetch('/api/hostel/parameters');
      if (res.ok) {
        const data = await res.json();
        setParameters(data);
      }
    } catch (err) {
      console.error('Error fetching hostel parameters:', err);
    } finally {
      setLoadingParams(false);
    }
  };

  useEffect(() => {
    fetchParameters();
  }, []);

  // --- Helper: Parse numeric safely ---
  const num = (v, defaultVal = 0) => {
    if (v === undefined || v === null || v === '') return defaultVal;
    if (typeof v === 'number') return isNaN(v) ? defaultVal : v;
    const cleaned = String(v).replace(/,/g, '').replace(/%/g, '').trim();
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? defaultVal : parsed;
  };

  // --- Get current values for the selected period ---
  const currData = hostelCensusDraft[currPeriodIdStr] || {};

  // --- Calculate Live Metrics with Real-time Formulas ---
  const metrics = useMemo(() => {
    const d = currData;

    // 1. Bed Capacity
    const bed_capacity_boys = num(d.bed_capacity_boys, 0);
    const bed_capacity_girls = num(d.bed_capacity_girls, 0);
    const bed_capacity_total = bed_capacity_boys + bed_capacity_girls;

    // 2. Students Count
    const students_boys = num(d.students_boys, 0);
    const students_girls = num(d.students_girls, 0);
    const students_total = students_boys + students_girls;

    // 3. Staffs Count
    const staff_boys = num(d.staff_boys, 0);
    const staff_girls = num(d.staff_girls, 0);
    const staff_total = staff_boys + staff_girls;

    // 4. Total Occupied
    const total_occupied_boys = students_boys + staff_boys;
    const total_occupied_girls = students_girls + staff_girls;
    const total_occupied = total_occupied_boys + total_occupied_girls;

    // 5. Vacant
    const vacant_boys = bed_capacity_boys > 0 ? (bed_capacity_boys - total_occupied_boys) : 0;
    const vacant_girls = bed_capacity_girls > 0 ? (bed_capacity_girls - total_occupied_girls) : 0;
    const vacant_total = (bed_capacity_total > 0 || total_occupied > 0) ? (bed_capacity_total - total_occupied) : 0;

    // 6. Specific Vacancy breakdowns
    const vacant_college_boys = num(d.vacant_college_boys, 0);
    const vacant_college_girls = num(d.vacant_college_girls, 0);
    const vacant_college = vacant_college_boys + vacant_college_girls;

    const vacant_sports_boys = num(d.vacant_sports_boys, 0);
    const vacant_sports_girls = num(d.vacant_sports_girls, 0);
    const vacant_sports_total = vacant_sports_boys + vacant_sports_girls;

    const vacant_school_boys = num(d.vacant_school_boys, 0);
    const vacant_school_girls = num(d.vacant_school_girls, 0);
    const vacant_school_total = vacant_school_boys + vacant_school_girls;

    // 7. Percentages
    const occupied_pct_boys = bed_capacity_boys > 0 ? ((total_occupied_boys / bed_capacity_boys) * 100).toFixed(1) : '0.0';
    const occupied_pct_girls = bed_capacity_girls > 0 ? ((total_occupied_girls / bed_capacity_girls) * 100).toFixed(1) : '0.0';
    const occupied_pct = bed_capacity_total > 0 ? ((total_occupied / bed_capacity_total) * 100).toFixed(1) : '0.0';

    const vacant_pct_boys = bed_capacity_boys > 0 ? ((vacant_boys / bed_capacity_boys) * 100).toFixed(1) : '0.0';
    const vacant_pct_girls = bed_capacity_girls > 0 ? ((vacant_girls / bed_capacity_girls) * 100).toFixed(1) : '0.0';
    const vacant_pct = bed_capacity_total > 0 ? ((vacant_total / bed_capacity_total) * 100).toFixed(1) : '0.0';

    const new_admissions = (d.new_admissions !== undefined && d.new_admissions !== null && d.new_admissions !== '')
      ? num(d.new_admissions, 0)
      : null;
    const students_vacated = num(d.students_vacated, 0);

    // 8. Maintenance Tickets
    const tickets_received = num(d.tickets_received, 0);
    const tickets_closed = num(d.tickets_closed, 0);
    const tickets_open = Math.max(0, tickets_received - tickets_closed);
    const total_hours_close = num(d.total_hours_close, 0);
    const tat_hours = num(d.tat_hours, 0);

    // 9. Quality Issues & Incidents
    const quality_issues_received = num(d.quality_issues_received, 0);
    const quality_issues_closed = num(d.quality_issues_closed, 0);
    const quality_issues_open = Math.max(0, quality_issues_received - quality_issues_closed);
    const incidents_count = num(d.incidents_count, 0);

    // 10. Expenses & Utilities
    const power_units = num(d.power_units, 0);
    const power_cost = num(d.power_cost, 0);
    const water_purchase_cost = num(d.water_purchase_cost, 0);
    const maintenance_expenses = num(d.maintenance_expenses, 0);

    // 11. Official 9 Budget Heads Calculation for Active Month
    const activeMonthCol = getBudgetMonthCol(activePeriodObj, editingPeriodId);
    const trackingRows = computedMatrix?.hostel_budget_tracking || [];

    const budget_heads_breakdown = {};
    const budget_heads_sanctioned = {};
    const budget_heads_limit = {};
    let budget_heads_total = 0;
    let total_sanctioned_budget = 0;
    let total_month_limit = 0;

    HOSTEL_BUDGET_HEADS.forEach((h) => {
      const match = trackingRows.find(r => r.budget_head === h.head || Number(r.s_no) === h.s_no);

      let sancVal = null;
      if (d['sanctioned_' + h.key] !== undefined && d['sanctioned_' + h.key] !== null && d['sanctioned_' + h.key] !== '') {
        sancVal = num(d['sanctioned_' + h.key], h.sanctioned);
      } else if (match && match.sanctioned_amount !== undefined && match.sanctioned_amount !== null && Number(match.sanctioned_amount) >= 0) {
        sancVal = num(match.sanctioned_amount, h.sanctioned);
      } else {
        sancVal = h.sanctioned;
      }
      budget_heads_sanctioned[h.key] = sancVal;
      total_sanctioned_budget += sancVal;

      let limitVal = null;
      if (d['limit_' + h.key] !== undefined && d['limit_' + h.key] !== null && d['limit_' + h.key] !== '') {
        limitVal = num(d['limit_' + h.key], h.limit);
      } else if (match && match.month_limit !== undefined && match.month_limit !== null && Number(match.month_limit) >= 0) {
        limitVal = num(match.month_limit, h.limit);
      } else {
        limitVal = h.limit;
      }
      budget_heads_limit[h.key] = limitVal;
      total_month_limit += limitVal;

      let val = null;
      if (d[h.key] !== undefined && d[h.key] !== null && d[h.key] !== '') {
        val = num(d[h.key], 0);
      } else if (match && match[activeMonthCol] !== undefined && match[activeMonthCol] !== null) {
        val = num(match[activeMonthCol], 0);
      } else {
        val = 0;
      }
      budget_heads_breakdown[h.key] = val;
      budget_heads_total += val;
    });

    const expenses_occurred = budget_heads_total > 0 ? budget_heads_total : num(d.expenses_occurred, 0);
    const approved_budget = num(d.approved_budget, total_sanctioned_budget > 0 ? total_sanctioned_budget : TOTAL_SANCTIONED_BUDGET);

    let cumulative_budget_spent = num(d.cumulative_budget_spent, 0);
    if (cumulative_budget_spent === 0 && expenses_occurred > 0) {
      cumulative_budget_spent = expenses_occurred;
    }
    const balance = (approved_budget > 0 || cumulative_budget_spent > 0) ? (approved_budget - cumulative_budget_spent) : 0;

    // 11B. Income (Demand / Paid / Unpaid)
    const income_demand = num(d.income_demand, 0);
    const income_paid = num(d.income_paid, 0);
    const hasExplicitUnpaid = d.income_unpaid !== undefined && d.income_unpaid !== null && String(d.income_unpaid).trim() !== '';
    const income_unpaid = hasExplicitUnpaid ? num(d.income_unpaid, 0) : Math.max(0, income_demand - income_paid);

    // 12. Area & Per Student Metrics
    const sq_feet = num(d.sq_feet, 0);
    const per_student_cost_month = total_occupied > 0 ? Math.round(expenses_occurred / total_occupied) : (students_total > 0 ? Math.round(expenses_occurred / students_total) : 0);
    const per_student_cost_day = per_student_cost_month > 0 ? Math.round(per_student_cost_month / 30) : 0;
    const sq_feet_per_occupant = total_occupied > 0 ? Math.round(sq_feet / total_occupied) : 0;

    // 13. Water Metrics
    const normal_water_litres = num(d.normal_water_litres, 0);
    const normal_water_cost = num(d.normal_water_cost, 0);
    const normal_water_student_ltrs = num(d.normal_water_student_ltrs, 0);
    const normal_water_student_cost = num(d.normal_water_student_cost, 0);

    const power_cost_sqft = sq_feet > 0 ? (power_cost / sq_feet).toFixed(1) : '0.0';
    const units_per_occupant = total_occupied > 0 ? (power_units / total_occupied).toFixed(1) : '0.0';
    const power_cost_occupant = total_occupied > 0 ? Math.round(power_cost / total_occupied) : 0;

    const normal_water_ltr_day = total_occupied > 0 ? (normal_water_litres / total_occupied / 30).toFixed(2) : '0.00';
    const normal_water_cost_day = total_occupied > 0 ? (normal_water_cost / total_occupied / 30).toFixed(2) : '0.00';

    const drinking_water_litres = num(d.drinking_water_litres, 0);
    const drinking_water_cost = num(d.drinking_water_cost, 0);
    const drinking_water_ltr_day = total_occupied > 0 ? (drinking_water_litres / total_occupied / 30).toFixed(2) : '0.00';
    const drinking_water_cost_day = total_occupied > 0 ? (drinking_water_cost / total_occupied / 30).toFixed(2) : '0.00';

    return {
      bed_capacity_boys, bed_capacity_girls, bed_capacity_total,
      students_boys, students_girls, students_total,
      staff_boys, staff_girls, staff_total,
      total_occupied_boys, total_occupied_girls, total_occupied,
      vacant_boys, vacant_girls, vacant_total,
      vacant_college_boys, vacant_college_girls, vacant_college,
      vacant_sports_boys, vacant_sports_girls, vacant_sports_total,
      vacant_school_boys, vacant_school_girls, vacant_school_total,
      occupied_pct_boys, occupied_pct_girls, occupied_pct,
      vacant_pct_boys, vacant_pct_girls, vacant_pct,
      new_admissions, students_vacated,
      tickets_received, tickets_closed, tickets_open, total_hours_close, tat_hours,
      quality_issues_received, quality_issues_closed, quality_issues_open, incidents_count,
      power_units, power_cost, water_purchase_cost, maintenance_expenses, expenses_occurred,
      approved_budget, cumulative_budget_spent, balance,
      income_demand, income_paid, income_unpaid,
      budget_heads_breakdown, budget_heads_total, activeMonthCol,
      budget_heads_sanctioned, budget_heads_limit,
      total_sanctioned_budget, total_month_limit,
      sq_feet, per_student_cost_month, per_student_cost_day, sq_feet_per_occupant,
      normal_water_litres, normal_water_cost, normal_water_student_ltrs, normal_water_student_cost,
      power_cost_sqft, units_per_occupant, power_cost_occupant,
      normal_water_ltr_day, normal_water_cost_day,
      drinking_water_litres, drinking_water_cost, drinking_water_ltr_day, drinking_water_cost_day
    };
  }, [currData, computedMatrix, activePeriodObj, editingPeriodId]);

  const handleValChange = (field, val) => {
    handleHostelCensusChange?.(field, val, editingPeriodId);
  };

  const handleIncomeFieldChange = (field, rawVal) => {
    if (field === 'income_unpaid') {
      handleHostelCensusChange?.('income_unpaid', rawVal, editingPeriodId);
      return;
    }
    const currDem = num(currData.income_demand, 0);
    const currPd = num(currData.income_paid, 0);
    const prevAutoUnpaid = Math.max(0, currDem - currPd);
    const currUnpRaw = currData.income_unpaid;
    const isAutoSynced =
      currUnpRaw === undefined ||
      currUnpRaw === null ||
      String(currUnpRaw).trim() === '' ||
      Math.abs(num(currUnpRaw, 0) - prevAutoUnpaid) < 0.01;

    const nextDemand = field === 'income_demand' ? num(rawVal, 0) : currDem;
    const nextPaid = field === 'income_paid' ? num(rawVal, 0) : currPd;
    if (isAutoSynced) {
      handleHostelCensusChange?.(
        {
          [field]: rawVal,
          income_unpaid: Math.max(0, Math.round((nextDemand - nextPaid) * 100) / 100)
        },
        null,
        editingPeriodId
      );
    } else {
      handleHostelCensusChange?.(field, rawVal, editingPeriodId);
    }
  };

  // Save current month to PostgreSQL backend
  const handleSaveMonth = async () => {
    try {
      setIsSaving(true);
      setLocalMessage(null);

      const activeMonthCol = getBudgetMonthCol(activePeriodObj, editingPeriodId);

      const trackingItems = HOSTEL_BUDGET_HEADS.map(h => ({
        s_no: h.s_no,
        budget_head: h.head,
        sanctioned_amount: Number(metrics.budget_heads_sanctioned?.[h.key] ?? h.sanctioned),
        month_limit: Number(metrics.budget_heads_limit?.[h.key] ?? h.limit),
        [activeMonthCol]: Number(metrics.budget_heads_breakdown?.[h.key] ?? 0)
      }));

      try {
        await fetch('/api/hostel/budget-tracking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: trackingItems })
        });
      } catch (trackErr) {
        console.warn('Hostel budget tracking API notice:', trackErr);
      }

      const payload = {
        ...metrics,
        ...currData,
        ...metrics.budget_heads_breakdown,
        budget_heads_sanctioned: metrics.budget_heads_sanctioned,
        budget_heads_limit: metrics.budget_heads_limit,
        total_sanctioned_budget: metrics.total_sanctioned_budget,
        total_month_limit: metrics.total_month_limit,
        approved_budget: metrics.approved_budget,
        cumulative_budget_spent: metrics.cumulative_budget_spent,
        expenses_occurred: metrics.expenses_occurred,
        balance: metrics.balance
      };

      const res = await fetch(`/api/hostel-census/${editingPeriodId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Failed to save hostel data');
      }

      setLocalMessage({
        type: 'success',
        text: `Hostel data & budget for ${activePeriodObj?.period_label || 'Active Month'} saved to PostgreSQL successfully!`
      });

      if (fetchData) fetchData();
    } catch (err) {
      setLocalMessage({
        type: 'error',
        text: err.message || 'Error saving hostel spreadsheet'
      });
    } finally {
      setIsSaving(false);
      setTimeout(() => setLocalMessage(null), 5000);
    }
  };

  // Copy values from immediately preceding month
  const handleCloneFromPreviousMonth = () => {
    const curIdx = periods.findIndex(p => String(p.id) === currPeriodIdStr);
    if (curIdx <= 0) {
      setLocalMessage({
        type: 'error',
        text: 'No previous month found to copy from.'
      });
      setTimeout(() => setLocalMessage(null), 4000);
      return;
    }

    const prevP = periods[curIdx - 1];
    const prevData = hostelCensusDraft[String(prevP.id)];
    if (!prevData || Object.keys(prevData).length === 0) {
      setLocalMessage({
        type: 'error',
        text: `Previous month (${prevP.period_label}) has no saved data to copy.`
      });
      setTimeout(() => setLocalMessage(null), 4000);
      return;
    }

    handleHostelCensusChange?.(prevData, null, editingPeriodId);
    setLocalMessage({
      type: 'success',
      text: `Values copied from ${prevP.period_label}. Review and click Save.`
    });
    setTimeout(() => setLocalMessage(null), 5000);
  };

  const knownSections = [
    'occupancy & census',
    'maintenance & quality tickets',
    'utilities & operational expenses',
    'budget & financial balance',
    'income',
    'per student & area metrics',
    'water & utilities deep dive'
  ];

  const uncategorizedCustomParams = useMemo(() => {
    return (parameters || []).filter(
      p => !p.is_system && p.is_active !== false && !knownSections.includes((p.section || '').toLowerCase().trim())
    );
  }, [parameters]);

  const isParamActive = (key) => {
    if (!parameters || parameters.length === 0) return true;
    const found = parameters.find(p => p.param_key === key);
    if (!found) return key === 'new_admissions';
    return found.is_active !== false;
  };

  const getParamSNo = (key, defaultSNo = '') => {
    const found = parameters.find(p => p.param_key === key);
    return (found && found.s_no !== undefined && found.s_no !== null) ? found.s_no : defaultSNo;
  };

  const getParamName = (key, defaultName = '') => {
    const found = parameters.find(p => p.param_key === key);
    return (found && found.param_name) ? found.param_name : defaultName;
  };

  const renderRemarkCell = (remarkKey, label) => {
    const rVal = currData['remark_' + remarkKey] ?? '';
    const hasRmk = Boolean(rVal && String(rVal).trim().length > 0);
    return (
      <td>
        <input
          type="text"
          aria-label={`Remark for ${label}`}
          value={rVal}
          onChange={(e) => handleValChange('remark_' + remarkKey, e.target.value)}
          disabled={isClosed}
          placeholder={isClosed ? '' : 'Optional remark...'}
          className={`hostel-remark-input ${hasRmk ? 'hostel-remark-input--filled' : ''}`}
        />
      </td>
    );
  };

  const renderNumInput = (fieldKey, placeholder = '0', extraClass = '') => (
    <input
      type="number"
      step="any"
      value={currData[fieldKey] ?? ''}
      onChange={(e) => handleValChange(fieldKey, e.target.value)}
      disabled={isClosed}
      placeholder={placeholder}
      className={`hostel-input ${extraClass}`}
    />
  );

  // Render custom Master Data parameters inside a section table
  const renderCustomParamsForSection = (sectionName, mode = 'single') => {
    const list = (parameters || [])
      .filter(
        p => !p.is_system && p.is_active !== false && (p.section || '').toLowerCase().trim() === sectionName.toLowerCase().trim()
      )
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
    if (!list.length) return null;

    return list.map((cp) => {
      const cKey = cp.param_key;
      const cVal = currData[cKey] ?? '';

      if (mode === 'boys_girls') {
        return (
          <tr key={cp.id || cKey} style={{ backgroundColor: '#FAF7FF' }}>
            <td className="center-col" style={{ fontWeight: '700', color: '#5B34B5' }}>{cp.s_no || '+'}</td>
            <td style={{ fontWeight: '700' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>{cp.param_name}</span>
                <span className="hostel-fx-tag">Custom</span>
              </div>
            </td>
            {cp.input_type === 'boys_girls_total' ? (
              <>
                <td>{renderNumInput(`${cKey}_boys`, '0', 'hostel-input--boys')}</td>
                <td>{renderNumInput(`${cKey}_girls`, '0', 'hostel-input--girls')}</td>
                <td className="num-col" style={{ fontWeight: '800' }}>
                  {(num(currData[`${cKey}_boys`]) + num(currData[`${cKey}_girls`])).toLocaleString('en-IN') || '—'}
                </td>
              </>
            ) : (
              <>
                <td colSpan={2} style={{ color: '#5B34B5', fontSize: '11.5px' }}>
                  {cp.formula ? `Formula: = ${cp.formula}` : '—'}
                </td>
                <td>
                  <input
                    type={cp.input_type === 'cost' || cp.input_type === 'single_number' ? 'number' : 'text'}
                    value={cVal}
                    onChange={(e) => handleValChange(cKey, e.target.value)}
                    disabled={isClosed}
                    placeholder={cp.unit ? `0 ${cp.unit}` : 'Enter value'}
                    className="hostel-input"
                  />
                </td>
              </>
            )}
            {renderRemarkCell(cKey, cp.param_name)}
          </tr>
        );
      }

      return (
        <tr key={cp.id || cKey} style={{ backgroundColor: '#FAF7FF' }}>
          <td className="center-col" style={{ fontWeight: '700', color: '#5B34B5' }}>{cp.s_no || '+'}</td>
          <td style={{ fontWeight: '700' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span>{cp.param_name}</span>
              {cp.formula && <span className="hostel-fx-tag">fx</span>}
              <span className="hostel-fx-tag">Custom</span>
            </div>
          </td>
          <td style={{ minWidth: '170px' }}>
            {cp.input_type === 'boys_girls_total' ? (
              <div style={{ display: 'flex', gap: '6px' }}>
                {renderNumInput(`${cKey}_boys`, 'Boys', 'hostel-input--boys')}
                {renderNumInput(`${cKey}_girls`, 'Girls', 'hostel-input--girls')}
              </div>
            ) : (
              <input
                type={cp.input_type === 'cost' || cp.input_type === 'single_number' ? 'number' : 'text'}
                value={cVal}
                onChange={(e) => handleValChange(cKey, e.target.value)}
                disabled={isClosed}
                placeholder={cp.unit ? `0 ${cp.unit}` : 'Enter value'}
                className="hostel-input"
              />
            )}
          </td>
          {renderRemarkCell(cKey, cp.param_name)}
        </tr>
      );
    });
  };

  // KPI derived display percentages (strictly UI progress bars for existing computed metrics)
  const occPctNum = Math.min(100, Math.max(0, parseFloat(metrics.occupied_pct) || 0));
  const monthLimitVal = metrics.total_month_limit || TOTAL_MONTH_LIMIT;
  const isOverLimit = monthLimitVal > 0 && metrics.expenses_occurred > monthLimitVal;
  const spendPctNum = monthLimitVal > 0 ? Math.min(100, Math.max(0, (metrics.expenses_occurred / monthLimitVal) * 100)) : 0;
  const balancePctNum = metrics.approved_budget > 0 ? Math.min(100, Math.max(0, (metrics.balance / metrics.approved_budget) * 100)) : 0;
  const openItemsTotal = metrics.tickets_open + metrics.quality_issues_open;
  const receivedItemsTotal = metrics.tickets_received + metrics.quality_issues_received;
  const openItemsPct = receivedItemsTotal > 0 ? Math.min(100, Math.max(0, (openItemsTotal / receivedItemsTotal) * 100)) : 0;

  const activeBannerMsg = localMessage || entryMessage;
  const isSavedFlag = activeBannerMsg?.type === 'success';
  const activePeriodLabel = activePeriodObj?.period_label || 'Selected Month';

  const renderIncomeLedgerRows = (prefix = '') => (
    <>
      <tr>
        <td className="hostel-sticky-col" style={{ fontWeight: '800', color: '#1D4ED8', backgroundColor: '#EFF6FF' }}>{prefix}Demand</td>
        {periods.map((p) => {
          const d = hostelCensusDraft[String(p.id)] || {};
          const val = num(d.income_demand, 0);
          const isSel = String(p.id) === currPeriodIdStr;
          return (
            <td key={p.id} className="num-col currency-font" style={{ fontWeight: '700', backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#1D4ED8' : '#5A6590' }}>
              {val > 0 ? formatINR(val) : '—'}
            </td>
          );
        })}
      </tr>
      <tr className="hostel-row--good">
        <td className="hostel-sticky-col" style={{ fontWeight: '800', color: '#0F6B3A', backgroundColor: '#E4F6EC' }}>{prefix}Paid</td>
        {periods.map((p) => {
          const d = hostelCensusDraft[String(p.id)] || {};
          const val = num(d.income_paid, 0);
          const isSel = String(p.id) === currPeriodIdStr;
          return (
            <td key={p.id} className="num-col currency-font" style={{ fontWeight: '800', color: '#0F6B3A', backgroundColor: isSel ? '#DCE7FF' : undefined }}>
              {val > 0 ? formatINR(val) : '—'}
            </td>
          );
        })}
      </tr>
      <tr>
        <td className="hostel-sticky-col" style={{ fontWeight: '800', color: '#A32626', backgroundColor: '#FEF2F2' }}>{prefix}Unpaid</td>
        {periods.map((p) => {
          const d = hostelCensusDraft[String(p.id)] || {};
          const dem = num(d.income_demand, 0);
          const pd = num(d.income_paid, 0);
          const unp = d.income_unpaid !== undefined && d.income_unpaid !== null && String(d.income_unpaid).trim() !== ''
            ? num(d.income_unpaid, 0)
            : Math.max(0, dem - pd);
          const hasVal = dem > 0 || pd > 0 || unp > 0;
          const isSel = String(p.id) === currPeriodIdStr;
          return (
            <td key={p.id} className="num-col currency-font" style={{ fontWeight: '700', color: unp > 0 ? '#A32626' : '#5A6590', backgroundColor: isSel ? '#EAF0FF' : undefined }}>
              {hasVal ? formatINR(unp) : '—'}
            </td>
          );
        })}
      </tr>
    </>
  );

  const renderIncomeEntryCard = () => {
    if (!isParamActive('income_demand') && !isParamActive('income_paid') && !isParamActive('income_unpaid')) {
      return null;
    }
    return (
      <div className="hostel-section-card">
        <div className="hostel-section-header hostel-section-header--blue">
          <div>
            <h2 className="hostel-section-title">Income &amp; Fee Collection</h2>
            <p className="hostel-section-subtitle">
              Monthly hostel fee demand, paid collection &amp; unpaid balance ({activePeriodLabel})
            </p>
          </div>
          <span style={{
            fontSize: '11.5px',
            fontWeight: '800',
            padding: '4px 10px',
            borderRadius: '9999px',
            backgroundColor: '#ECFDF5',
            color: '#047857'
          }}>
            Collected: {metrics.income_demand > 0 ? ((metrics.income_paid / metrics.income_demand) * 100).toFixed(1) : '0.0'}%
          </span>
        </div>
        <div className="hostel-table-wrap">
          <table className="hostel-table">
            <thead>
              <tr>
                <th className="center-col" style={{ width: '60px' }}>S.No</th>
                <th style={{ minWidth: '300px' }}>Parameter</th>
                <th className="num-col" style={{ width: '210px' }}>Amount (₹)</th>
                <th style={{ minWidth: '240px' }}>Remark</th>
              </tr>
            </thead>
            <tbody>
              {isParamActive('income_demand') && (
                <tr>
                  <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('income_demand', '48')}</td>
                  <td style={{ fontWeight: '800', color: '#1D4ED8' }}>{getParamName('income_demand', 'Demand')}</td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      value={currData.income_demand ?? ''}
                      onChange={(e) => handleIncomeFieldChange('income_demand', e.target.value)}
                      disabled={isClosed}
                      placeholder="0"
                      className="hostel-input currency-font"
                    />
                  </td>
                  {renderRemarkCell('income_demand', 'Demand')}
                </tr>
              )}

              {isParamActive('income_paid') && (
                <tr className="hostel-row--good">
                  <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('income_paid', '49')}</td>
                  <td style={{ fontWeight: '800', color: '#0F6B3A' }}>{getParamName('income_paid', 'Paid')}</td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      value={currData.income_paid ?? ''}
                      onChange={(e) => handleIncomeFieldChange('income_paid', e.target.value)}
                      disabled={isClosed}
                      placeholder="0"
                      className="hostel-input currency-font"
                    />
                  </td>
                  {renderRemarkCell('income_paid', 'Paid')}
                </tr>
              )}

              {isParamActive('income_unpaid') && (
                <tr className={metrics.income_unpaid > 0 ? 'hostel-row--bad' : ''}>
                  <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('income_unpaid', '50')}</td>
                  <td style={{ fontWeight: '800', color: metrics.income_unpaid > 0 ? '#A32626' : '#14245C' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>{getParamName('income_unpaid', 'Unpaid')}</span>
                      <span className="hostel-fx-tag">fx</span>
                    </div>
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.01"
                      value={currData.income_unpaid ?? metrics.income_unpaid}
                      onChange={(e) => handleIncomeFieldChange('income_unpaid', e.target.value)}
                      disabled={isClosed}
                      placeholder="0"
                      className="hostel-input currency-font"
                    />
                  </td>
                  {renderRemarkCell('income_unpaid', 'Unpaid')}
                </tr>
              )}

              {renderCustomParamsForSection('Income', 'single')}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="hostel-entry-shell">
      {/* =================================================================== */}
      {/* STICKY TOP BAR - ALL CONTROLS LIVE HERE                             */}
      {/* =================================================================== */}
      <div className="hostel-sticky-topbar">
        {/* Row 1: Title, Status Pills & Action Buttons */}
        <div className="hostel-topbar-row1">
          <div className="hostel-title-group">
            <h1 className="hostel-page-title">
              Hostel Operations &amp; Census Master Spreadsheet
            </h1>
            <span className={`hostel-status-pill ${isClosed ? 'hostel-status-pill--locked' : 'hostel-status-pill--open'}`}>
              {isClosed ? <Lock size={11} /> : null}
              <span>{isClosed ? 'LOCKED' : 'OPEN'}</span>
            </span>
            {isSavedFlag && (
              <span className="hostel-status-pill hostel-status-pill--saved">
                <CheckCircle2 size={11} />
                <span>Saved</span>
              </span>
            )}
          </div>

          <div className="hostel-topbar-actions">
            <button
              type="button"
              onClick={handleCloneFromPreviousMonth}
              disabled={isClosed}
              className="hostel-btn hostel-btn--outline"
              title="Copy values from previous month into this month"
            >
              <Copy size={14} />
              <span>Clone from prev</span>
            </button>

            <button
              type="button"
              onClick={() => (onOpenAttachments ? onOpenAttachments() : setShowAttachmentsModal(true))}
              className="hostel-btn hostel-btn--info"
              title="Upload or view bills, presentations, documents & attachments for this month"
            >
              <Paperclip size={14} />
              <span>Attachments and bills{attachmentCount > 0 ? ` (${attachmentCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleLock && handleToggleLock(editingPeriodId)}
              className={`hostel-btn ${isClosed ? 'hostel-btn--danger-tint' : 'hostel-btn--outline'}`}
            >
              {isClosed ? <Unlock size={14} /> : <Lock size={14} />}
              <span>{isClosed ? 'Unlock month' : 'Lock month'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveMonth}
              disabled={isSaving || isClosed}
              className="hostel-btn hostel-btn--gold"
            >
              <Save size={14} />
              <span>{isSaving ? 'Saving...' : 'Save month data'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: BILLING PERIOD Year -> Month Selector */}
        <div className="hostel-period-row">
          <YearMonthFilter
            periods={periods}
            activePeriod={editingPeriodId}
            setActivePeriod={setEditingPeriodId}
            allowAll={false}
            valueAsNumber
            getPeriodBadge={(p) => (p.is_closed ? 'Locked' : '')}
          />
        </div>

        {/* Row 3: Live Formula Strip */}
        <div className="hostel-formula-strip">
          <span className="hostel-fx-tag">fx</span>
          <div className="hostel-formula-text">
            <strong>Occupied:</strong> =Students + Staffs | <strong>Vacant:</strong> =Bed Capacity - Occupied | <strong>Balance:</strong> =Budget - Spent | <strong>Per Student Cost:</strong> =Expenses / Students
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="hostel-content-area">
        {/* Status Banner */}
        {activeBannerMsg && (
          <div style={{
            padding: '10px 16px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            fontWeight: '700',
            backgroundColor: activeBannerMsg.type === 'success' ? '#E4F6EC' : '#FBE3E3',
            color: activeBannerMsg.type === 'success' ? '#0F6B3A' : '#A32626',
            border: `1px solid ${activeBannerMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`
          }}>
            {activeBannerMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{activeBannerMsg.text}</span>
          </div>
        )}

        {/* ================================================================= */}
        {/* KPI STRIP (4 LIVE CARDS)                                          */}
        {/* ================================================================= */}
        <div className="hostel-kpi-grid">
          <div className="hostel-kpi-card" style={{ borderTop: '4px solid #0D9488' }}>
            <span className="hostel-kpi-label">Occupancy rate</span>
            <div className="hostel-kpi-value">{metrics.occupied_pct}%</div>
            <div className="hostel-kpi-progress-track">
              <div className="hostel-kpi-progress-fill" style={{ width: `${occPctNum}%`, backgroundColor: '#0D9488' }} />
            </div>
            <div className="hostel-kpi-note">
              {metrics.total_occupied.toLocaleString('en-IN')} occupied of {metrics.bed_capacity_total.toLocaleString('en-IN')} capacity
            </div>
          </div>

          <div className="hostel-kpi-card" style={{ borderTop: `4px solid ${isOverLimit ? '#A32626' : '#F5A524'}` }}>
            <span className="hostel-kpi-label">Monthly spend vs month limit</span>
            <div className="hostel-kpi-value currency-font" style={{ color: isOverLimit ? '#A32626' : '#10183A' }}>
              {formatINR(metrics.expenses_occurred)}
            </div>
            <div className="hostel-kpi-progress-track">
              <div
                className="hostel-kpi-progress-fill"
                style={{ width: `${spendPctNum}%`, backgroundColor: isOverLimit ? '#A32626' : '#F5A524' }}
              />
            </div>
            <div className="hostel-kpi-note" style={{ color: isOverLimit ? '#A32626' : '#5A6590' }}>
              Month limit: {formatINR(monthLimitVal)}
            </div>
          </div>

          <div className="hostel-kpi-card hostel-kpi-card--navy">
            <span className="hostel-kpi-label">Remaining budget balance</span>
            <div className="hostel-kpi-value currency-font">{formatINR(metrics.balance)}</div>
            <div className="hostel-kpi-progress-track">
              <div className="hostel-kpi-progress-fill" style={{ width: `${balancePctNum}%`, backgroundColor: '#18A058' }} />
            </div>
            <div className="hostel-kpi-note">
              Sanctioned: {formatINR(metrics.approved_budget)}
            </div>
          </div>

          <div className="hostel-kpi-card" style={{ borderTop: '4px solid #5B34B5' }}>
            <span className="hostel-kpi-label">Open tickets and issues</span>
            <div className="hostel-kpi-value">{openItemsTotal.toLocaleString('en-IN')}</div>
            <div className="hostel-kpi-progress-track">
              <div className="hostel-kpi-progress-fill" style={{ width: `${openItemsPct}%`, backgroundColor: '#5B34B5' }} />
            </div>
            <div className="hostel-kpi-note">
              {metrics.tickets_open.toLocaleString('en-IN')} tickets · {metrics.quality_issues_open.toLocaleString('en-IN')} quality issues
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* SECTION TABS                                                      */}
        {/* ================================================================= */}
        <div className="hostel-section-tabs" role="tablist" aria-label="Hostel entry sections">
          {SECTION_TABS.map((t) => {
            const isActive = activeView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveView(t.id)}
                className={`hostel-section-tab ${isActive ? 'hostel-section-tab--active' : ''}`}
              >
                <span className="hostel-tab-num">{t.num}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loadingParams && activeView === 'all' && (
          <div style={{ fontSize: '12px', color: '#5A6590', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <RefreshCw size={13} />
            <span>Syncing Hostel master parameters...</span>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 1: ALL MONTHLY ENTRY SECTIONS                                 */}
        {/* ================================================================= */}
        {activeView === 'all' && (
          <div className="hostel-section-card">
            <div className="hostel-section-header hostel-section-header--blue">
              <div>
                <h2 className="hostel-section-title">Occupancy &amp; Resident Census</h2>
                <p className="hostel-section-subtitle">
                  Bed capacity, students, staffs, vacancy breakdown and headcount percentages ({activePeriodLabel})
                </p>
              </div>
            </div>

            <div className="hostel-table-wrap">
              <table className="hostel-table">
                <thead>
                  <tr>
                    <th className="center-col" style={{ width: '60px' }}>S.No</th>
                    <th style={{ minWidth: '280px' }}>Parameter</th>
                    <th className="num-col" style={{ width: '130px' }}>Boys</th>
                    <th className="num-col" style={{ width: '130px' }}>Girls</th>
                    <th className="num-col" style={{ width: '130px' }}>Total</th>
                    <th style={{ minWidth: '210px' }}>Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {isParamActive('bed_capacity') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('bed_capacity', '1')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('bed_capacity', 'Bed Capacity')}</td>
                      <td>{renderNumInput('bed_capacity_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('bed_capacity_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.bed_capacity_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('bed_capacity_boys', 'Bed Capacity')}
                    </tr>
                  )}

                  {isParamActive('students_count') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('students_count', '2')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('students_count', 'No. of students')}</td>
                      <td>{renderNumInput('students_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('students_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.students_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('students_boys', 'No. of students')}
                    </tr>
                  )}

                  {isParamActive('staff_count') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('staff_count', '3')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('staff_count', 'No. of staffs')}</td>
                      <td>{renderNumInput('staff_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('staff_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.staff_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('staff_boys', 'No. of staffs')}
                    </tr>
                  )}

                  {isParamActive('total_occupied') && (
                    <tr className="hostel-row--calc">
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('total_occupied', '4')}</td>
                      <td style={{ fontWeight: '800', color: '#2F4BB8' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('total_occupied', 'Total Occupied')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.total_occupied_boys.toLocaleString('en-IN')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.total_occupied_girls.toLocaleString('en-IN')}</td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#2F4BB8' }}>{metrics.total_occupied.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('total_occupied', 'Total Occupied')}
                    </tr>
                  )}

                  {isParamActive('vacant') && (
                    <tr className={metrics.vacant_total >= 0 ? 'hostel-row--good' : 'hostel-row--bad'}>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('vacant', '5')}</td>
                      <td style={{ fontWeight: '800', color: metrics.vacant_total >= 0 ? '#0F6B3A' : '#A32626' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('vacant', 'Vacant')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_boys.toLocaleString('en-IN')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_girls.toLocaleString('en-IN')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('vacant', 'Vacant')}
                    </tr>
                  )}

                  {isParamActive('vacant_college') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('vacant_college', '6')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('vacant_college', 'Vacant for college students')}</td>
                      <td>{renderNumInput('vacant_college_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('vacant_college_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_college.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('vacant_college_boys', 'Vacant for college students')}
                    </tr>
                  )}

                  {isParamActive('vacant_sports') && (
                    <tr>
                      <td className="center-col">{getParamSNo('vacant_sports', '')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('vacant_sports', 'Vacant for college sports students (KPM hostel)')}</td>
                      <td>{renderNumInput('vacant_sports_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('vacant_sports_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_sports_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('vacant_sports_boys', 'Vacant for college sports students')}
                    </tr>
                  )}

                  {isParamActive('vacant_school') && (
                    <tr>
                      <td className="center-col">{getParamSNo('vacant_school', '')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('vacant_school', 'Vacant for school students')}</td>
                      <td>{renderNumInput('vacant_school_boys', '0', 'hostel-input--boys')}</td>
                      <td>{renderNumInput('vacant_school_girls', '0', 'hostel-input--girls')}</td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.vacant_school_total.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('vacant_school_boys', 'Vacant for school students')}
                    </tr>
                  )}

                  {isParamActive('occupied_pct') && (
                    <tr className="hostel-row--calc">
                      <td className="center-col">{getParamSNo('occupied_pct', '')}</td>
                      <td style={{ fontWeight: '800' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('occupied_pct', 'Occupied %')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '700' }}>{metrics.occupied_pct_boys}%</td>
                      <td className="num-col" style={{ fontWeight: '700' }}>{metrics.occupied_pct_girls}%</td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#2F4BB8' }}>{metrics.occupied_pct}%</td>
                      {renderRemarkCell('occupied_pct', 'Occupied %')}
                    </tr>
                  )}

                  {isParamActive('vacant_pct') && (
                    <tr className="hostel-row--good">
                      <td className="center-col">{getParamSNo('vacant_pct', '')}</td>
                      <td style={{ fontWeight: '800', color: '#0F6B3A' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('vacant_pct', 'Vacant %')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '700' }}>{metrics.vacant_pct_boys}%</td>
                      <td className="num-col" style={{ fontWeight: '700' }}>{metrics.vacant_pct_girls}%</td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#0F6B3A' }}>{metrics.vacant_pct}%</td>
                      {renderRemarkCell('vacant_pct', 'Vacant %')}
                    </tr>
                  )}

                  {isParamActive('new_admissions') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('new_admissions', '')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('new_admissions', 'New Admissions')}</td>
                      <td colSpan={2} style={{ color: '#5A6590', fontSize: '12px' }}>—</td>
                      <td>{renderNumInput('new_admissions', '0')}</td>
                      {renderRemarkCell('new_admissions', 'New Admissions')}
                    </tr>
                  )}

                  {isParamActive('students_vacated') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('students_vacated', '7')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('students_vacated', 'Students Vacated')}</td>
                      <td colSpan={2} style={{ color: '#5A6590', fontSize: '12px' }}>—</td>
                      <td>{renderNumInput('students_vacated', '0')}</td>
                      {renderRemarkCell('students_vacated', 'Students Vacated')}
                    </tr>
                  )}

                  {renderCustomParamsForSection('Occupancy & Census', 'boys_girls')}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: MAINTENANCE AND INCIDENTS                                  */}
        {/* ================================================================= */}
        {activeView === 'all' && (
          <div className="hostel-section-card">
            <div className="hostel-section-header hostel-section-header--amber">
              <div>
                <h2 className="hostel-section-title">Maintenance, Quality Tickets &amp; Incidents</h2>
                <p className="hostel-section-subtitle">
                  Tickets turnaround time, quality compliance issues and safety incidents ({activePeriodLabel})
                </p>
              </div>
            </div>

            <div className="hostel-table-wrap">
              <table className="hostel-table">
                <thead>
                  <tr>
                    <th className="center-col" style={{ width: '60px' }}>S.No</th>
                    <th style={{ minWidth: '300px' }}>Parameter</th>
                    <th className="num-col" style={{ width: '180px' }}>Value</th>
                    <th style={{ minWidth: '240px' }}>Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {isParamActive('tickets_received') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('tickets_received', '8')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('tickets_received', 'No. of Maintenance Tickets Received')}</td>
                      <td>{renderNumInput('tickets_received', '0')}</td>
                      {renderRemarkCell('tickets_received', 'Maintenance Tickets Received')}
                    </tr>
                  )}

                  {isParamActive('tickets_closed') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('tickets_closed', '9')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('tickets_closed', 'No. of Maintenance Tickets closed')}</td>
                      <td>{renderNumInput('tickets_closed', '0')}</td>
                      {renderRemarkCell('tickets_closed', 'Maintenance Tickets Closed')}
                    </tr>
                  )}

                  {isParamActive('tickets_open') && (
                    <tr className="hostel-row--calc">
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('tickets_open', '10')}</td>
                      <td style={{ fontWeight: '800', color: '#8A4A00' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('tickets_open', 'No. of Maintenance Tickets in Open')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#8A4A00' }}>{metrics.tickets_open.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('tickets_open', 'Maintenance Tickets Open')}
                    </tr>
                  )}

                  {isParamActive('total_hours_close') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('total_hours_close', '11')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('total_hours_close', 'Total Hours taken to close the tickets')}</td>
                      <td>{renderNumInput('total_hours_close', '0')}</td>
                      {renderRemarkCell('total_hours_close', 'Total Hours taken to close tickets')}
                    </tr>
                  )}

                  {isParamActive('tat_hours') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('tat_hours', '12')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('tat_hours', 'TAT (Turnaround Time)Hours')}</td>
                      <td>{renderNumInput('tat_hours', '0')}</td>
                      {renderRemarkCell('tat_hours', 'TAT Hours')}
                    </tr>
                  )}

                  {isParamActive('quality_issues_received') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('quality_issues_received', '13')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('quality_issues_received', 'No. of Quality issues Received')}</td>
                      <td>{renderNumInput('quality_issues_received', '0')}</td>
                      {renderRemarkCell('quality_issues_received', 'Quality Issues Received')}
                    </tr>
                  )}

                  {isParamActive('quality_issues_closed') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('quality_issues_closed', '14')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('quality_issues_closed', 'No. of Quality issues Closed')}</td>
                      <td>{renderNumInput('quality_issues_closed', '0')}</td>
                      {renderRemarkCell('quality_issues_closed', 'Quality Issues Closed')}
                    </tr>
                  )}

                  {isParamActive('quality_issues_open') && (
                    <tr className="hostel-row--calc">
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('quality_issues_open', '15')}</td>
                      <td style={{ fontWeight: '800', color: '#8A4A00' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('quality_issues_open', 'No. of Quality issues in Open')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#8A4A00' }}>{metrics.quality_issues_open.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('quality_issues_open', 'Quality Issues Open')}
                    </tr>
                  )}

                  {isParamActive('incidents_count') && (
                    <tr>
                      <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('incidents_count', '16')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('incidents_count', 'No. of Incidents')}</td>
                      <td>{renderNumInput('incidents_count', '0')}</td>
                      {renderRemarkCell('incidents_count', 'Incidents Count')}
                    </tr>
                  )}

                  {renderCustomParamsForSection('Maintenance & Quality Tickets', 'single')}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: POWER, WATER AND AREA                                      */}
        {/* ================================================================= */}
        {activeView === 'all' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Utilities & Operating Expenses */}
            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--teal">
                <div>
                  <h2 className="hostel-section-title">Utilities &amp; Operating Expenses</h2>
                  <p className="hostel-section-subtitle">
                    Power units &amp; cost, water purchase, maintenance and monthly total spend ({activePeriodLabel})
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="center-col" style={{ width: '60px' }}>S.No</th>
                      <th style={{ minWidth: '280px' }}>Parameter</th>
                      <th className="num-col" style={{ width: '160px' }}>Units / Qty</th>
                      <th className="num-col" style={{ width: '180px' }}>Cost (₹)</th>
                      <th style={{ minWidth: '220px' }}>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isParamActive('power_consumption') && (
                      <tr>
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('power_consumption', '17')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('power_consumption', 'Power Consumption')}</td>
                        <td>{renderNumInput('power_units', '0')}</td>
                        <td>{renderNumInput('power_cost', '0', 'currency-font')}</td>
                        {renderRemarkCell('power_cost', 'Power Consumption')}
                      </tr>
                    )}

                    {isParamActive('water_purchase_cost') && (
                      <tr>
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('water_purchase_cost', '18')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('water_purchase_cost', 'Water Purchase Expenses')}</td>
                        <td className="num-col" style={{ color: '#5A6590' }}>—</td>
                        <td>{renderNumInput('water_purchase_cost', '0', 'currency-font')}</td>
                        {renderRemarkCell('water_purchase_cost', 'Water Purchase Expenses')}
                      </tr>
                    )}

                    {isParamActive('maintenance_expenses') && (
                      <tr>
                        <td className="center-col">{getParamSNo('maintenance_expenses', '')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('maintenance_expenses', 'Maintenance Expenses')}</td>
                        <td className="num-col" style={{ color: '#5A6590' }}>—</td>
                        <td>{renderNumInput('maintenance_expenses', '0', 'currency-font')}</td>
                        {renderRemarkCell('maintenance_expenses', 'Maintenance Expenses')}
                      </tr>
                    )}

                    {isParamActive('expenses_occurred') && (
                      <tr className="hostel-row--total">
                        <td className="center-col" style={{ fontWeight: '800' }}>{getParamSNo('expenses_occurred', '20')}</td>
                        <td style={{ fontWeight: '800', color: '#8A4A00' }}>{getParamName('expenses_occurred', 'Expenses occurred (Total Spend)')}</td>
                        <td className="num-col" style={{ color: '#8A4A00' }}>—</td>
                        <td>{renderNumInput('expenses_occurred', '0', 'currency-font')}</td>
                        {renderRemarkCell('expenses_occurred', 'Expenses occurred')}
                      </tr>
                    )}

                    {renderCustomParamsForSection('Utilities & Operational Expenses', 'single')}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Water & Power Deep Dive */}
            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--teal">
                <div>
                  <h2 className="hostel-section-title">Water, Power Consumption &amp; Daily Efficiency Metrics</h2>
                  <p className="hostel-section-subtitle">
                    EB + DG consumption, normal water &amp; drinking water per occupant/day ({activePeriodLabel})
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="center-col" style={{ width: '60px' }}>S.No</th>
                      <th style={{ minWidth: '300px' }}>Parameter</th>
                      <th className="num-col" style={{ width: '180px' }}>Value</th>
                      <th style={{ minWidth: '240px' }}>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="center-col">{getParamSNo('power_units', '34')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('power_units', 'Power consumption units(EB + DG) Hostel')}</td>
                      <td>{renderNumInput('power_units', '0')}</td>
                      {renderRemarkCell('power_units', 'Power consumption units')}
                    </tr>
                    <tr>
                      <td className="center-col">{getParamSNo('power_cost', '35')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('power_cost', 'Power consumption cost(EB + DG) Hostel')}</td>
                      <td>{renderNumInput('power_cost', '0', 'currency-font')}</td>
                      {renderRemarkCell('power_cost', 'Power consumption cost')}
                    </tr>
                    <tr className="hostel-row--calc">
                      <td className="center-col">{getParamSNo('occupants_power', '36')}</td>
                      <td style={{ fontWeight: '700' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('occupants_power', 'No of Students+ staff in Hostel')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.total_occupied.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('occupants_power', 'No of Students+ staff in Hostel')}
                    </tr>
                    <tr>
                      <td className="center-col">{getParamSNo('sq_feet', '37')}</td>
                      <td style={{ fontWeight: '700' }}>{getParamName('sq_feet', 'Sq feet Hostel')}</td>
                      <td>{renderNumInput('sq_feet', '0')}</td>
                      {renderRemarkCell('sq_feet', 'Sq feet Hostel')}
                    </tr>
                    {isParamActive('power_cost_sqft') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('power_cost_sqft', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('power_cost_sqft', 'Power cost per sq feet')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>₹ {metrics.power_cost_sqft}</td>
                        {renderRemarkCell('power_cost_sqft', 'Power cost per sq feet')}
                      </tr>
                    )}
                    {isParamActive('units_per_occupant') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('units_per_occupant', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('units_per_occupant', 'Units per occupant per month - Hostel')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>{metrics.units_per_occupant} kWh</td>
                        {renderRemarkCell('units_per_occupant', 'Units per occupant')}
                      </tr>
                    )}
                    {isParamActive('power_cost_occupant') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('power_cost_occupant', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('power_cost_occupant', 'Power cost Per occupant per month - Hostel')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>₹ {metrics.power_cost_occupant.toLocaleString('en-IN')}</td>
                        {renderRemarkCell('power_cost_occupant', 'Power cost per occupant')}
                      </tr>
                    )}
                    {isParamActive('normal_water_litres') && (
                      <tr>
                        <td className="center-col">{getParamSNo('normal_water_litres', '•')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('normal_water_litres', 'Normal Water Consumption Ltr Hostels')}</td>
                        <td>{renderNumInput('normal_water_litres', '0')}</td>
                        {renderRemarkCell('normal_water_litres', 'Normal Water Consumption Ltr')}
                      </tr>
                    )}
                    {isParamActive('normal_water_cost') && (
                      <tr>
                        <td className="center-col">{getParamSNo('normal_water_cost', '•')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('normal_water_cost', 'Normal Water Consumption Cost Hostels')}</td>
                        <td>{renderNumInput('normal_water_cost', '0', 'currency-font')}</td>
                        {renderRemarkCell('normal_water_cost', 'Normal Water Consumption Cost')}
                      </tr>
                    )}
                    <tr className="hostel-row--calc">
                      <td className="center-col">{getParamSNo('students_normal_water', '•')}</td>
                      <td style={{ fontWeight: '700' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('students_normal_water', 'No of Staff + Students in Hostels')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.total_occupied.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('students_normal_water', 'No of Staff + Students in Hostels')}
                    </tr>
                    {isParamActive('normal_water_ltr_day') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('normal_water_ltr_day', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('normal_water_ltr_day', 'Normal water Ltr per student per day - Hostels')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>{metrics.normal_water_ltr_day} L</td>
                        {renderRemarkCell('normal_water_ltr_day', 'Normal water Ltr per student/day')}
                      </tr>
                    )}
                    {isParamActive('normal_water_cost_day') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('normal_water_cost_day', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('normal_water_cost_day', 'Normal Water cost Per student per day Hostels')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>₹ {metrics.normal_water_cost_day}</td>
                        {renderRemarkCell('normal_water_cost_day', 'Normal water cost per student/day')}
                      </tr>
                    )}
                    {isParamActive('drinking_water_litres') && (
                      <tr>
                        <td className="center-col">{getParamSNo('drinking_water_litres', '•')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('drinking_water_litres', 'Drinking Water Consumption Litres Hostels')}</td>
                        <td>{renderNumInput('drinking_water_litres', '0')}</td>
                        {renderRemarkCell('drinking_water_litres', 'Drinking Water Consumption Litres')}
                      </tr>
                    )}
                    {isParamActive('drinking_water_cost') && (
                      <tr>
                        <td className="center-col">{getParamSNo('drinking_water_cost', '•')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('drinking_water_cost', 'Drinking Water Consumption Cost Hostels')}</td>
                        <td>{renderNumInput('drinking_water_cost', '0', 'currency-font')}</td>
                        {renderRemarkCell('drinking_water_cost', 'Drinking Water Consumption Cost')}
                      </tr>
                    )}
                    <tr className="hostel-row--calc">
                      <td className="center-col">{getParamSNo('students_drinking_water', '•')}</td>
                      <td style={{ fontWeight: '700' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>{getParamName('students_drinking_water', 'No of Staff + Students in Hostels')}</span>
                          <span className="hostel-fx-tag">fx</span>
                        </div>
                      </td>
                      <td className="num-col" style={{ fontWeight: '800' }}>{metrics.total_occupied.toLocaleString('en-IN')}</td>
                      {renderRemarkCell('students_drinking_water', 'No of Staff + Students (Drinking Water)')}
                    </tr>
                    {isParamActive('drinking_water_ltr_day') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('drinking_water_ltr_day', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('drinking_water_ltr_day', 'Drinking water Litres per student per day- Hostels')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>{metrics.drinking_water_ltr_day} L</td>
                        {renderRemarkCell('drinking_water_ltr_day', 'Drinking water Ltr per student/day')}
                      </tr>
                    )}
                    {isParamActive('drinking_water_cost_day') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('drinking_water_cost_day', '•')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('drinking_water_cost_day', 'Drinking Water cost Per student per day Hostels')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>₹ {metrics.drinking_water_cost_day}</td>
                        {renderRemarkCell('drinking_water_cost_day', 'Drinking water cost per student/day')}
                      </tr>
                    )}
                    {renderCustomParamsForSection('Water & Utilities Deep Dive', 'single')}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Per Student & Area Metrics */}
            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--violet">
                <div>
                  <h2 className="hostel-section-title">Per Student &amp; Area Metrics</h2>
                  <p className="hostel-section-subtitle">
                    Hostel sq. feet per occupant and per-student cost unit economics ({activePeriodLabel})
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="center-col" style={{ width: '60px' }}>S.No</th>
                      <th style={{ minWidth: '300px' }}>Parameter</th>
                      <th className="num-col" style={{ width: '180px' }}>Value</th>
                      <th style={{ minWidth: '240px' }}>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isParamActive('students_kpi') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('students_kpi', '25')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('students_kpi', 'Number of students')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>{metrics.students_total.toLocaleString('en-IN')}</td>
                        {renderRemarkCell('students_kpi', 'Number of students')}
                      </tr>
                    )}
                    {isParamActive('per_student_cost_month') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('per_student_cost_month', '26')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('per_student_cost_month', 'Per student cost per month')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col currency-font" style={{ fontWeight: '800' }}>₹ {metrics.per_student_cost_month.toLocaleString('en-IN')}</td>
                        {renderRemarkCell('per_student_cost_month', 'Per student cost per month')}
                      </tr>
                    )}
                    {isParamActive('per_student_cost_day') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('per_student_cost_day', '27')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('per_student_cost_day', 'Per student cost per day')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col currency-font" style={{ fontWeight: '800' }}>₹ {metrics.per_student_cost_day.toLocaleString('en-IN')}</td>
                        {renderRemarkCell('per_student_cost_day', 'Per student cost per day')}
                      </tr>
                    )}
                    {isParamActive('sq_feet') && (
                      <tr>
                        <td className="center-col">{getParamSNo('sq_feet', '')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('sq_feet', 'Sq feet (Hostel Area)')}</td>
                        <td>{renderNumInput('sq_feet', '0')}</td>
                        {renderRemarkCell('sq_feet', 'Sq feet (Hostel Area)')}
                      </tr>
                    )}
                    {isParamActive('sq_feet_per_occupant') && (
                      <tr className="hostel-row--calc">
                        <td className="center-col">{getParamSNo('sq_feet_per_occupant', '')}</td>
                        <td style={{ fontWeight: '700' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('sq_feet_per_occupant', 'Sq feet per occupant in hostel')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col" style={{ fontWeight: '800' }}>{metrics.sq_feet_per_occupant.toLocaleString('en-IN')}</td>
                        {renderRemarkCell('sq_feet_per_occupant', 'Sq feet per occupant')}
                      </tr>
                    )}
                    {isParamActive('normal_water_student_month') && (
                      <tr className="hostel-row--total">
                        <td className="center-col" style={{ fontWeight: '800' }}>{getParamSNo('normal_water_student_month', '28')}</td>
                        <td style={{ fontWeight: '800' }}>{getParamName('normal_water_student_month', 'Normal water per student per month (Ltrs & cost)')}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {renderNumInput('normal_water_student_ltrs', 'Ltrs')}
                            {renderNumInput('normal_water_student_cost', 'Cost ₹', 'currency-font')}
                          </div>
                        </td>
                        {renderRemarkCell('normal_water_student_ltrs', 'Normal water per student per month')}
                      </tr>
                    )}
                    {renderCustomParamsForSection('Per Student & Area Metrics', 'single')}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Dynamic Uncategorized Master Data Custom Parameters */}
            {uncategorizedCustomParams.length > 0 && (
              <div className="hostel-section-card">
                <div className="hostel-section-header hostel-section-header--violet">
                  <div>
                    <h2 className="hostel-section-title">Custom Parameters (Configured from Master Data)</h2>
                  </div>
                </div>
                <div className="hostel-table-wrap">
                  <table className="hostel-table">
                    <thead>
                      <tr>
                        <th className="center-col" style={{ width: '60px' }}>S.No</th>
                        <th style={{ minWidth: '280px' }}>Parameter</th>
                        <th className="num-col" style={{ width: '180px' }}>Value</th>
                        <th style={{ minWidth: '240px' }}>Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {uncategorizedCustomParams.map((cp, cIdx) => {
                        const cKey = cp.param_key;
                        const cVal = currData[cKey] ?? '';
                        return (
                          <tr key={cp.id || cKey}>
                            <td className="center-col" style={{ fontWeight: '700', color: '#5B34B5' }}>{cp.s_no || `C${cIdx + 1}`}</td>
                            <td style={{ fontWeight: '700' }}>
                              <span>{cp.param_name}</span>{' '}
                              <span style={{ fontSize: '11px', color: '#5A6590' }}>({cp.section})</span>
                            </td>
                            <td>
                              {cp.input_type === 'boys_girls_total' ? (
                                <div style={{ display: 'flex', gap: '6px' }}>
                                  {renderNumInput(`${cKey}_boys`, 'Boys', 'hostel-input--boys')}
                                  {renderNumInput(`${cKey}_girls`, 'Girls', 'hostel-input--girls')}
                                </div>
                              ) : (
                                <input
                                  type={cp.input_type === 'cost' || cp.input_type === 'single_number' ? 'number' : 'text'}
                                  value={cVal}
                                  onChange={(e) => handleValChange(cKey, e.target.value)}
                                  disabled={isClosed}
                                  placeholder={cp.unit ? `0 ${cp.unit}` : 'Enter value'}
                                  className="hostel-input"
                                />
                              )}
                            </td>
                            {renderRemarkCell(cKey, cp.param_name)}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: BUDGET HEADS LEDGER                                        */}
        {/* ================================================================= */}
        {activeView === 'all' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Budget Summary Table */}
            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--green">
                <div>
                  <h2 className="hostel-section-title">Budget &amp; Financial Balance Summary</h2>
                  <p className="hostel-section-subtitle">
                    Approved cycle budget vs cumulative spend and remaining balance ({activePeriodLabel})
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="center-col" style={{ width: '60px' }}>S.No</th>
                      <th style={{ minWidth: '300px' }}>Parameter</th>
                      <th className="num-col" style={{ width: '200px' }}>Amount (₹)</th>
                      <th style={{ minWidth: '240px' }}>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isParamActive('approved_budget') && (
                      <tr>
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('approved_budget', '22')}</td>
                        <td style={{ fontWeight: '700', color: '#0F6B3A' }}>{getParamName('approved_budget', 'Approved Budget (Sanctioned)')}</td>
                        <td>
                          <input
                            type="number"
                            value={currData.approved_budget ?? metrics.approved_budget}
                            onChange={(e) => handleValChange('approved_budget', e.target.value)}
                            disabled={isClosed}
                            placeholder="142010789"
                            className="hostel-input currency-font"
                          />
                        </td>
                        {renderRemarkCell('approved_budget', 'Approved Budget')}
                      </tr>
                    )}

                    {isParamActive('cumulative_budget_spent') && (
                      <tr>
                        <td className="center-col" style={{ fontWeight: '700' }}>{getParamSNo('cumulative_budget_spent', '23')}</td>
                        <td style={{ fontWeight: '700' }}>{getParamName('cumulative_budget_spent', 'Cumulative Budget spent (Actual expenses) till now')}</td>
                        <td>
                          <input
                            type="number"
                            value={currData.cumulative_budget_spent ?? metrics.cumulative_budget_spent}
                            onChange={(e) => handleValChange('cumulative_budget_spent', e.target.value)}
                            disabled={isClosed}
                            placeholder="0"
                            className="hostel-input currency-font"
                          />
                        </td>
                        {renderRemarkCell('cumulative_budget_spent', 'Cumulative Budget spent')}
                      </tr>
                    )}

                    {isParamActive('balance') && (
                      <tr className={metrics.balance >= 0 ? 'hostel-row--good' : 'hostel-row--bad'}>
                        <td className="center-col" style={{ fontWeight: '800' }}>{getParamSNo('balance', '24')}</td>
                        <td style={{ fontWeight: '800', color: metrics.balance >= 0 ? '#0F6B3A' : '#A32626' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>{getParamName('balance', 'Balance')}</span>
                            <span className="hostel-fx-tag">fx</span>
                          </div>
                        </td>
                        <td className="num-col currency-font" style={{ fontWeight: '800', fontSize: '14px', color: metrics.balance >= 0 ? '#0F6B3A' : '#A32626' }}>
                          {formatINR(metrics.balance)}
                        </td>
                        {renderRemarkCell('balance', 'Balance')}
                      </tr>
                    )}

                    {renderCustomParamsForSection('Budget & Financial Balance', 'single')}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4B. Hostel Income (Demand / Paid / Unpaid — Connected to Master Data) */}
            {renderIncomeEntryCard()}

            {/* 9 Official Hostel Budget Heads Ledger */}
            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--green">
                <div>
                  <h2 className="hostel-section-title">Hostel Budget Heads Ledger ({activePeriodLabel})</h2>
                  <p className="hostel-section-subtitle">
                    Official 9 budget heads • Sanctioned, Month Limit, Actual Spend, Share % &amp; Variance
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="center-col" style={{ width: '56px' }}>S.No</th>
                      <th style={{ minWidth: '220px' }}>Budget Head</th>
                      <th className="num-col" style={{ width: '140px' }}>Sanctioned</th>
                      <th className="num-col" style={{ width: '140px' }}>Month limit</th>
                      <th className="num-col" style={{ width: '145px' }}>Actual spend</th>
                      <th className="center-col" style={{ width: '88px' }}>Share %</th>
                      <th className="num-col" style={{ width: '130px' }}>Variance</th>
                      <th style={{ minWidth: '185px' }}>Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HOSTEL_BUDGET_HEADS.map((head) => {
                      const headVal = metrics.budget_heads_breakdown[head.key] ?? 0;
                      const headSanctioned = metrics.budget_heads_sanctioned?.[head.key] ?? head.sanctioned;
                      const headLimit = metrics.budget_heads_limit?.[head.key] ?? head.limit;
                      const diff = headLimit - headVal;
                      const isUnder = diff >= 0;
                      const sharePct = metrics.budget_heads_total > 0
                        ? ((headVal / metrics.budget_heads_total) * 100).toFixed(1)
                        : '0.0';

                      return (
                        <tr key={head.key}>
                          <td className="center-col" style={{ fontWeight: '700', color: '#5A6590' }}>
                            22.{head.s_no}
                          </td>
                          <td style={{ fontWeight: '700', color: '#10183A' }}>
                            {head.head}
                          </td>
                          <td>
                            <input
                              type="number"
                              value={currData['sanctioned_' + head.key] ?? headSanctioned}
                              onChange={(e) => handleValChange('sanctioned_' + head.key, e.target.value)}
                              disabled={isClosed}
                              placeholder={String(head.sanctioned)}
                              className="hostel-input currency-font"
                              style={{ color: '#0F6B3A' }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              value={currData['limit_' + head.key] ?? headLimit}
                              onChange={(e) => handleValChange('limit_' + head.key, e.target.value)}
                              disabled={isClosed}
                              placeholder={String(head.limit)}
                              className="hostel-input currency-font"
                              style={{ color: '#8A4A00' }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              value={currData[head.key] ?? headVal}
                              onChange={(e) => handleValChange(head.key, e.target.value)}
                              disabled={isClosed}
                              placeholder="0"
                              className="hostel-input currency-font"
                              style={{
                                borderColor: isUnder ? '#D5DCEE' : '#A32626',
                                backgroundColor: isUnder ? '#FFFFFF' : '#FBE3E3'
                              }}
                            />
                          </td>
                          <td className="center-col">
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              fontSize: '11px',
                              fontWeight: '800',
                              backgroundColor: '#EAF0FF',
                              color: '#2F4BB8'
                            }}>
                              {sharePct}%
                            </span>
                          </td>
                          <td className="num-col currency-font" style={{ fontWeight: '800', color: isUnder ? '#0F6B3A' : '#A32626' }}>
                            {isUnder ? `+${formatINR(diff)}` : `-${formatINR(Math.abs(diff))}`}
                          </td>
                          {renderRemarkCell(head.key, head.head)}
                        </tr>
                      );
                    })}

                    {/* Total Row */}
                    {(() => {
                      const totalLimit = metrics.total_month_limit ?? TOTAL_MONTH_LIMIT;
                      const totalDiff = totalLimit - metrics.budget_heads_total;
                      const isTotalUnder = totalDiff >= 0;
                      return (
                        <tr className="hostel-row--total">
                          <td className="center-col" style={{ color: '#8A4A00' }}>∑</td>
                          <td style={{ color: '#8A4A00', fontWeight: '800' }}>Total Monthly Expenses (9 Heads Sum)</td>
                          <td className="num-col currency-font" style={{ color: '#0F6B3A' }}>
                            {formatINR(metrics.total_sanctioned_budget ?? TOTAL_SANCTIONED_BUDGET)}
                          </td>
                          <td className="num-col currency-font" style={{ color: '#8A4A00' }}>
                            {formatINR(totalLimit)}
                          </td>
                          <td className="num-col currency-font" style={{ color: '#10183A', fontSize: '14px' }}>
                            {formatINR(metrics.budget_heads_total)}
                          </td>
                          <td className="center-col" style={{ color: '#0F6B3A' }}>100%</td>
                          <td className="num-col currency-font" style={{ color: isTotalUnder ? '#0F6B3A' : '#A32626' }}>
                            {isTotalUnder ? `+${formatINR(totalDiff)}` : `-${formatINR(Math.abs(totalDiff))}`}
                          </td>
                          <td />
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: DAILY INSTITUTE OCCUPANCY                                  */}
        {/* ================================================================= */}
        {activeView === 'daily_institute' && (
          <HostelDailyOccupancyPanel
            viewMode={activeView}
            setViewMode={setActiveView}
            hideViewSwitcher={true}
          />
        )}

        {/* ================================================================= */}
        {/* TAB 6: MULTI-MONTH LEDGER                                         */}
        {/* ================================================================= */}
        {activeView === 'multi_month' && (
          <div className="hostel-section-card">
            <div className="hostel-section-header hostel-section-header--blue">
              <div>
                <h2 className="hostel-section-title">Multi-Month Hostel Ledger Comparison</h2>
                <p className="hostel-section-subtitle">
                  Side-by-side comparison across all billing periods • Selected month highlighted
                </p>
              </div>
            </div>
            <div className="hostel-table-wrap">
              <table className="hostel-table">
                <thead>
                  <tr>
                    <th className="hostel-sticky-col" style={{ minWidth: '240px' }}>Parameters</th>
                    {periods.map((p) => {
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <th
                          key={p.id}
                          className="num-col"
                          style={{
                            minWidth: '120px',
                            backgroundColor: isSel ? '#2F4BB8' : '#14245C',
                            color: '#FFFFFF'
                          }}
                        >
                          {p.period_label} {isSel && '★'}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Bed Capacity</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.bed_capacity_boys, 0) + num(d.bed_capacity_girls, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col" style={{ fontWeight: '700', backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#10183A' : '#5A6590' }}>
                          {val > 0 ? val.toLocaleString('en-IN') : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr className="hostel-row--good">
                    <td className="hostel-sticky-col" style={{ fontWeight: '800', color: '#0F6B3A', backgroundColor: '#E4F6EC' }}>Total Occupied</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.students_boys, 0) + num(d.students_girls, 0) + num(d.staff_boys, 0) + num(d.staff_girls, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col" style={{ fontWeight: '800', color: '#0F6B3A', backgroundColor: isSel ? '#DCE7FF' : undefined }}>
                          {val > 0 ? val.toLocaleString('en-IN') : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Occupied %</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const b = num(d.bed_capacity_boys, 0) + num(d.bed_capacity_girls, 0);
                      const occ = num(d.students_boys, 0) + num(d.students_girls, 0) + num(d.staff_boys, 0) + num(d.staff_girls, 0);
                      const pct = b > 0 ? ((occ / b) * 100).toFixed(1) : null;
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col" style={{ fontWeight: '700', backgroundColor: isSel ? '#EAF0FF' : undefined, color: pct ? '#10183A' : '#5A6590' }}>
                          {pct ? `${pct}%` : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Power Consumption (Units)</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.power_units, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col" style={{ backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#10183A' : '#5A6590' }}>
                          {val > 0 ? val.toLocaleString('en-IN') : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Power Cost (₹)</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.power_cost, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col currency-font" style={{ fontWeight: '700', backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#10183A' : '#5A6590' }}>
                          {val > 0 ? formatINR(val) : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Water Purchase Expenses</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.water_purchase_cost, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col currency-font" style={{ backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#10183A' : '#5A6590' }}>
                          {val > 0 ? formatINR(val) : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr className="hostel-row--total">
                    <td className="hostel-sticky-col" style={{ fontWeight: '800', backgroundColor: '#FFF1DD' }}>Expenses occurred (Total Spend)</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const val = num(d.expenses_occurred, 0);
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col currency-font" style={{ fontWeight: '800', backgroundColor: isSel ? '#EAF0FF' : undefined, color: val > 0 ? '#10183A' : '#5A6590' }}>
                          {val > 0 ? formatINR(val) : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="hostel-sticky-col" style={{ fontWeight: '700', backgroundColor: '#FFFFFF' }}>Per student cost per month</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const st = num(d.students_boys, 0) + num(d.students_girls, 0);
                      const exp = num(d.expenses_occurred, 0);
                      const psc = st > 0 ? Math.round(exp / st) : 0;
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col currency-font" style={{ fontWeight: '700', backgroundColor: isSel ? '#EAF0FF' : undefined, color: psc > 0 ? '#10183A' : '#5A6590' }}>
                          {psc > 0 ? `₹ ${psc.toLocaleString('en-IN')}` : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr className="hostel-row--good">
                    <td className="hostel-sticky-col" style={{ fontWeight: '800', color: '#0F6B3A', backgroundColor: '#E4F6EC' }}>Balance Budget</td>
                    {periods.map((p) => {
                      const d = hostelCensusDraft[String(p.id)] || {};
                      const ab = num(d.approved_budget, 0);
                      const cb = num(d.cumulative_budget_spent, 0);
                      const hasVal = ab > 0 || cb > 0;
                      const isSel = String(p.id) === currPeriodIdStr;
                      return (
                        <td key={p.id} className="num-col currency-font" style={{ fontWeight: '800', color: (ab - cb) >= 0 ? '#0F6B3A' : '#A32626', backgroundColor: isSel ? '#DCE7FF' : undefined }}>
                          {hasVal ? formatINR(ab - cb) : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  {renderIncomeLedgerRows('Income — ')}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: HOSTEL INCOME (DEMAND / PAID / UNPAID)                     */}
        {/* ================================================================= */}
        {activeView === 'income' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {renderIncomeEntryCard()}

            <div className="hostel-section-card">
              <div className="hostel-section-header hostel-section-header--green">
                <div>
                  <h2 className="hostel-section-title">Monthly Income &amp; Fee Collection History</h2>
                  <p className="hostel-section-subtitle">
                    Month-by-month Demand, Paid &amp; Unpaid comparison across all cycles · Click a month above to edit
                  </p>
                </div>
              </div>
              <div className="hostel-table-wrap">
                <table className="hostel-table">
                  <thead>
                    <tr>
                      <th className="hostel-sticky-col" style={{ minWidth: '180px' }}>Income Parameter</th>
                      {periods.map((p) => (
                        <th
                          key={p.id}
                          className={`num-col ${String(p.id) === currPeriodIdStr ? 'hostel-col--selected' : ''}`}
                          style={{ minWidth: '110px', cursor: 'pointer' }}
                          onClick={() => setEditingPeriodId?.(p.id)}
                        >
                          {p.period_label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {renderIncomeLedgerRows('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* MONTHLY REMARKS CARD + STICKY BOTTOM SAVE BAR                     */}
        {/* ================================================================= */}
        {activeView !== 'daily_institute' && (
          <>
            <div className="hostel-remarks-card">
              <label htmlFor="hostel-operational-remarks" style={{ fontSize: '13.5px', fontWeight: '800', color: '#14245C' }}>
                Hostel operational remarks (optional)
              </label>
              <textarea
                id="hostel-operational-remarks"
                rows={3}
                value={currData.remarks || ''}
                onChange={(e) => handleValChange('remarks', e.target.value)}
                disabled={isClosed}
                placeholder={isClosed ? 'Month is locked (read-only)' : 'Add overall hostel occupancy, maintenance, utility, or budget remarks...'}
                className="hostel-remarks-textarea"
              />
            </div>

            <div className="hostel-sticky-bottom">
              <div style={{ display: 'flex', alignItems: 'center', gap: '28px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.07em', color: 'rgba(255,255,255,0.68)', textTransform: 'uppercase' }}>
                    LIVE TOTAL HOSTEL EXPENSES
                  </div>
                  <div className="currency-font" style={{ fontSize: '20px', fontWeight: '800', color: '#F5A524', marginTop: '2px' }}>
                    {formatINR(metrics.expenses_occurred)}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.07em', color: 'rgba(255,255,255,0.68)', textTransform: 'uppercase' }}>
                    CAMPUS RESIDENTIAL CENSUS
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: '#FFFFFF', marginTop: '4px' }}>
                    {metrics.total_occupied.toLocaleString('en-IN')} Residents ({metrics.occupied_pct}% Occ)
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveMonth}
                disabled={isSaving || isClosed}
                className="hostel-btn hostel-btn--gold"
              >
                <Save size={15} />
                <span>{isSaving ? 'Saving...' : 'Save month data'}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* MONTHLY ATTACHMENTS & BILLS MODAL FALLBACK */}
      {showAttachmentsModal && (
        <MonthlyAttachmentsModal
          isOpen={showAttachmentsModal}
          onClose={() => setShowAttachmentsModal(false)}
          module="hostel"
          periodId={editingPeriodId}
          periodLabel={activePeriodLabel}
          periods={periods}
        />
      )}
    </div>
  );
}
