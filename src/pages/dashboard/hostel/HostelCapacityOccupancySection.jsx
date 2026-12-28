import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, BedDouble, Users, UserCheck, ShieldCheck, ArrowRight,
  TrendingUp, Award, CheckCircle2, AlertCircle, Info, Filter, Calendar, Eye, X
} from 'lucide-react';
import { formatPeriodLabel } from '../../../utils/formatters';

export default function HostelCapacityOccupancySection({
  census = {},
  prevCensus = {},
  allCensusMap = {},
  periods = [],
  activePeriodId = null,
  onPeriodSelect,
  movementFilter: propMovementFilter,
  onMovementFilterChange,
  hideMovementFilter = false
}) {
  const [internalMovementFilter, setInternalMovementFilter] = useState('all'); // 'all' | 'boys' | 'girls' | 'school' | 'college' | 'sports' | 'staff'
  const movementFilter = propMovementFilter !== undefined ? propMovementFilter : internalMovementFilter;
  const setMovementFilter = onMovementFilterChange || setInternalMovementFilter;

  const isAllMonths = activePeriodId === 'all';
  const [dailyOccupancy, setDailyOccupancy] = useState(null);
  const [trendModalType, setTrendModalType] = useState(null);
  const [occupancyTrendView, setOccupancyTrendView] = useState('students'); // 'students' | 'staff' | 'combined'

  useEffect(() => {
    let active = true;
    fetch('/api/hostel/daily-occupancy')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (active && data) setDailyOccupancy(data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const num = (v, fb = 0) => {
    if (v === undefined || v === null || v === '') return fb;
    const n = Number(v);
    return isNaN(n) ? fb : n;
  };

  // --- 1. BOYS HOSTEL METRICS ---
  const boysBedCap = num(census.bed_capacity_boys, 0);
  const boysStudents = num(census.students_boys, 0);
  const boysStaff = num(census.staff_boys, 0);
  const boysOccupied = num(census.total_occupied_boys, boysStudents + boysStaff);
  const boysVacant = boysBedCap > 0 ? (boysBedCap - boysOccupied) : num(census.vacant_boys, 0);
  const boysOccPct = boysBedCap > 0 ? ((boysOccupied / boysBedCap) * 100).toFixed(1) : (boysOccupied > 0 ? '100.0' : '0.0');
  const boysVacPct = boysBedCap > 0 ? ((boysVacant / boysBedCap) * 100).toFixed(1) : '0.0';

  // Sub-breakdowns for Boys
  const boysCollege = Math.max(0, boysStudents - num(census.vacant_school_boys, 0) - num(census.vacant_sports_boys, 0));
  const boysSchool = num(census.vacant_school_boys, 0);
  const boysSports = num(census.vacant_sports_boys, 0);

  // --- 2. GIRLS HOSTEL METRICS ---
  const girlsBedCap = num(census.bed_capacity_girls, 0);
  const girlsStudents = num(census.students_girls, 0);
  const girlsStaff = num(census.staff_girls, 0);
  const girlsOccupied = num(census.total_occupied_girls, girlsStudents + girlsStaff);
  const girlsVacant = girlsBedCap > 0 ? (girlsBedCap - girlsOccupied) : num(census.vacant_girls, 0);
  const girlsOccPct = girlsBedCap > 0 ? ((girlsOccupied / girlsBedCap) * 100).toFixed(1) : (girlsOccupied > 0 ? '100.0' : '0.0');
  const girlsVacPct = girlsBedCap > 0 ? ((girlsVacant / girlsBedCap) * 100).toFixed(1) : '0.0';

  // Sub-breakdowns for Girls
  const girlsCollege = Math.max(0, girlsStudents - num(census.vacant_school_girls, 0) - num(census.vacant_sports_girls, 0));
  const girlsSchool = num(census.vacant_school_girls, 0);
  const girlsSports = num(census.vacant_sports_girls, 0);

  // --- 3. COMBINED OVERVIEW METRICS ---
  const totalBedCap = num(census.bed_capacity_total, boysBedCap + girlsBedCap);
  const totalOccupied = num(census.total_occupied, boysOccupied + girlsOccupied);
  const totalVacant = num(census.vacant_total, Math.max(0, totalBedCap - totalOccupied));
  const totalOccPct = totalBedCap > 0 ? ((totalOccupied / totalBedCap) * 100).toFixed(1) : (totalOccupied > 0 ? '100.0' : '0.0');
  const totalVacPct = totalBedCap > 0 ? ((totalVacant / totalBedCap) * 100).toFixed(1) : '0.0';

  // --- 4. SHARED BED ALLOCATION ANALYSIS ---
  // When boys hostel has negative vacancy or high occupancy, girls vacant beds can be authorized for flex sharing
  const sharedAllocationPossible = girlsVacant > 0 && boysVacant <= 0;
  const sharedBedsAvailable = Math.max(0, girlsVacant);

  // --- 5. MONTHLY STUDENT MOVEMENT CALCULATIONS ---
  // Prefer entered New Admissions from data entry; fall back to resident delta formula when untouched
  const prevMonthStudents = num(prevCensus.students_total, 0);
  const currentMonthStudents = boysStudents + girlsStudents || num(census.students_total, 0);
  const vacatedStudents = num(census.students_vacated, 0);
  const hasEnteredAdmissions = census.new_admissions !== undefined && census.new_admissions !== null && census.new_admissions !== '';
  const enteredAdmissions = hasEnteredAdmissions ? Math.max(0, num(census.new_admissions, 0)) : null;

  const calculatedAdmissions = enteredAdmissions !== null
    ? enteredAdmissions
    : (prevMonthStudents > 0 ? Math.max(0, currentMonthStudents - prevMonthStudents + vacatedStudents) : 0);
  const netGrowth = calculatedAdmissions - vacatedStudents;
  const availableBeds = Math.max(0, totalBedCap - totalOccupied);

  // Filter-specific calculations for student movement
  const filteredMovement = useMemo(() => {
    let cur = currentMonthStudents;
    let prev = prevMonthStudents;
    let vac = vacatedStudents;
    let adm = prev > 0 ? Math.max(0, cur - prev + vac) : 0;

    if (movementFilter === 'boys') {
      cur = boysStudents;
      prev = num(prevCensus.students_boys, 0);
      vac = Math.round(vacatedStudents * (totalOccupied > 0 ? (boysOccupied / totalOccupied) : 0.7));
      adm = enteredAdmissions !== null
        ? Math.round(enteredAdmissions * (totalOccupied > 0 ? (boysOccupied / totalOccupied) : 0.7))
        : (prev > 0 ? Math.max(0, cur - prev + vac) : 0);
    } else if (movementFilter === 'girls') {
      cur = girlsStudents;
      prev = num(prevCensus.students_girls, 0);
      vac = Math.round(vacatedStudents * (totalOccupied > 0 ? (girlsOccupied / totalOccupied) : 0.3));
      adm = enteredAdmissions !== null
        ? Math.round(enteredAdmissions * (totalOccupied > 0 ? (girlsOccupied / totalOccupied) : 0.3))
        : (prev > 0 ? Math.max(0, cur - prev + vac) : 0);
    } else if (movementFilter === 'school') {
      cur = boysSchool + girlsSchool;
      prev = num(prevCensus.vacant_school_boys, 0) + num(prevCensus.vacant_school_girls, 0);
      vac = 0;
      adm = prev > 0 ? Math.max(0, cur - prev + vac) : 0;
    } else if (movementFilter === 'college') {
      cur = boysCollege + girlsCollege;
      prev = num(prevCensus.students_total, 0);
      vac = vacatedStudents;
      adm = enteredAdmissions !== null ? enteredAdmissions : (prev > 0 ? Math.max(0, cur - prev + vac) : 0);
    } else if (movementFilter === 'sports') {
      cur = boysSports + girlsSports;
      prev = num(prevCensus.vacant_sports_boys, 0) + num(prevCensus.vacant_sports_girls, 0);
      vac = 0;
      adm = prev > 0 ? Math.max(0, cur - prev + vac) : 0;
    } else if (movementFilter === 'staff') {
      cur = boysStaff + girlsStaff;
      prev = num(prevCensus.staff_total, cur);
      vac = 0;
      adm = prev > 0 ? Math.max(0, cur - prev + vac) : 0;
    } else if (enteredAdmissions !== null) {
      adm = enteredAdmissions;
    }

    const grw = adm - vac;

    return {
      current: cur,
      previous: prev,
      admissions: adm,
      vacated: vac,
      growth: grw,
      available: availableBeds
    };
  }, [movementFilter, currentMonthStudents, prevMonthStudents, vacatedStudents, enteredAdmissions, boysStudents, girlsStudents, boysSchool, girlsSchool, boysCollege, girlsCollege, boysSports, girlsSports, boysStaff, girlsStaff, prevCensus, availableBeds, totalOccupied, boysOccupied, girlsOccupied]);

  // --- 6. HISTORICAL OCCUPANCY TRENDS FOR CHART ---
  const trendData = useMemo(() => {
    return periods.map((p) => {
      const c = allCensusMap[String(p.id)] || {};
      const cap = num(c.bed_capacity_total, num(c.bed_capacity_boys, 0) + num(c.bed_capacity_girls, 0));
      const occ = num(c.total_occupied, num(c.students_total, 0) + num(c.staff_total, 0));
      const pct = cap > 0 ? (occ / cap) * 100 : (occ > 0 ? 100 : 0);
      const bCap = num(c.bed_capacity_boys, 0);
      const gCap = num(c.bed_capacity_girls, 0);
      const bStudents = num(c.students_boys, 0);
      const gStudents = num(c.students_girls, 0);
      const bStaff = num(c.staff_boys, 0);
      const gStaff = num(c.staff_girls, 0);
      const bOcc = num(c.total_occupied_boys, bStudents + bStaff);
      const gOcc = num(c.total_occupied_girls, gStudents + gStaff);
      const bPct = bCap > 0 ? (bOcc / bCap) * 100 : (bOcc > 0 ? 100 : 0);
      const gPct = gCap > 0 ? (gOcc / gCap) * 100 : (gOcc > 0 ? 100 : 0);
      const bStudPct = bCap > 0 ? (bStudents / bCap) * 100 : 0;
      const gStudPct = gCap > 0 ? (gStudents / gCap) * 100 : 0;
      const bStaffPct = bCap > 0 ? (bStaff / bCap) * 100 : 0;
      const gStaffPct = gCap > 0 ? (gStaff / gCap) * 100 : 0;
      return {
        id: p.id,
        label: formatPeriodLabel(p),
        fullLabel: p.period_label || p.period_code,
        capacity: cap,
        occupied: occ,
        pct: Number(pct.toFixed(1)),
        boys: bOcc,
        girls: gOcc,
        boysStudents: bStudents,
        girlsStudents: gStudents,
        boysStaff: bStaff,
        girlsStaff: gStaff,
        boysStudentsPct: Number(bStudPct.toFixed(1)),
        girlsStudentsPct: Number(gStudPct.toFixed(1)),
        boysStaffPct: Number(bStaffPct.toFixed(1)),
        girlsStaffPct: Number(gStaffPct.toFixed(1)),
        boysCap: bCap,
        girlsCap: gCap,
        boysPct: Number(bPct.toFixed(1)),
        girlsPct: Number(gPct.toFixed(1))
      };
    });
  }, [periods, allCensusMap]);

  const lastThreeTrend = useMemo(() => {
    if (!trendData.length) return [];
    if (!isAllMonths && activePeriodId) {
      const idx = trendData.findIndex((d) => String(d.id) === String(activePeriodId));
      if (idx >= 0) {
        return trendData.slice(Math.max(0, idx - 2), idx + 1);
      }
    }
    return trendData.slice(-3);
  }, [trendData, isAllMonths, activePeriodId]);

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%' }}>
      {/* SECTION HEADER BAR - Emerald / Teal visual identity */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '14px 20px',
        backgroundColor: '#ecfdf5',
        borderRadius: '16px',
        border: '1.5px solid #a7f3d0'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: '#047857',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: '800'
          }}>
            1
          </span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#064e3b', margin: 0 }}>
                Capacity, Occupancy & Vacancy
              </h2>
              <span style={{
                fontSize: '11px',
                fontWeight: '800',
                backgroundColor: '#10b981',
                color: '#ffffff',
                padding: '2px 8px',
                borderRadius: '9999px'
              }}>
                Beds & Occupancy
              </span>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#047857' }}>
              Bed capacity and resident details for Boys and Girls
            </p>
          </div>
        </div>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 14px',
          borderRadius: '9999px',
          backgroundColor: '#ffffff',
          border: '1px solid #6ee7b7',
          color: '#065f46',
          fontSize: '12px',
          fontWeight: '700'
        }}>
          <BedDouble size={14} color="#059669" />
          <span>Total Beds: <strong>{isAllMonths ? '—' : totalBedCap.toLocaleString()}</strong></span>
          <span style={{ color: '#cbd5e1' }}>|</span>
          <span style={{ color: '#047857' }}>Occupied: <strong>{isAllMonths ? '—' : `${totalOccPct}%`}</strong></span>
        </div>
      </div>

      {/* 3 COMPARATIVE CAPACITY CARDS (Boys Hostel, Girls Hostel, Combined Overview) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '16px'
      }}>
        {/* CARD A: BOYS HOSTEL */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '20px 22px',
          border: '1.5px solid #bfdbfe',
          boxShadow: '0 2px 8px rgba(37, 99, 235, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Building2 size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#1e3a8a', margin: 0 }}>
                  Boys Hostel
                </h3>
                <span style={{ fontSize: '11px', color: '#64748b' }}>Boys Hostel Beds</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{
                fontSize: '12px',
                fontWeight: '800',
                padding: '3px 10px',
                borderRadius: '9999px',
                backgroundColor: '#dbeafe',
                color: '#1d4ed8'
              }}>
                {isAllMonths ? '—' : `${boysOccPct}% Occupied`}
              </span>
              {lastThreeTrend.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTrendModalType('boys')}
                  title="View last 3 months trend"
                  aria-label="View Boys Hostel last 3 months trend"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    border: '1px solid #bfdbfe',
                    backgroundColor: '#eff6ff',
                    color: '#2563eb',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Eye size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Top 3 Core Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', textAlign: 'center' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '10px 6px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Total Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>{isAllMonths ? '—' : boysBedCap.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: '#eff6ff', padding: '10px 6px', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#1d4ed8', textTransform: 'uppercase' }}>Occupied Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#1e40af', marginTop: '2px' }}>{isAllMonths ? '—' : boysOccupied.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: boysVacant <= 0 ? '#fef2f2' : '#f0fdf4', padding: '10px 6px', borderRadius: '10px', border: `1px solid ${boysVacant <= 0 ? '#fecaca' : '#bbf7d0'}` }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: boysVacant <= 0 ? '#b91c1c' : '#15803d', textTransform: 'uppercase' }}>Vacant Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: boysVacant <= 0 ? '#dc2626' : '#16a34a', marginTop: '2px' }}>
                {isAllMonths ? '—' : (boysVacant <= 0 ? '0 (Full)' : boysVacant.toLocaleString())}
              </div>
            </div>
          </div>

          {/* Detailed Resident Breakdowns */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#f8fafc' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>Students:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : boysStudents.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#ffffff' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>Staff:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : boysStaff.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#f8fafc' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>College Students:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : boysCollege.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#ffffff' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>School & Sports:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : (boysSchool + boysSports).toLocaleString()}</strong>
            </div>
          </div>
        </div>

        {/* CARD B: GIRLS HOSTEL */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '20px 22px',
          border: '1.5px solid #fbcfe8',
          boxShadow: '0 2px 8px rgba(219, 39, 119, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#fdf2f8',
                color: '#db2777',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Building2 size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#831843', margin: 0 }}>
                  Girls Hostel
                </h3>
                <span style={{ fontSize: '11px', color: '#64748b' }}>Girls Hostel Beds</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{
                fontSize: '12px',
                fontWeight: '800',
                padding: '3px 10px',
                borderRadius: '9999px',
                backgroundColor: '#fce7f3',
                color: '#be185d'
              }}>
                {isAllMonths ? '—' : `${girlsOccPct}% Occupied`}
              </span>
              {lastThreeTrend.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTrendModalType('girls')}
                  title="View last 3 months trend"
                  aria-label="View Girls Hostel last 3 months trend"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    border: '1px solid #fbcfe8',
                    backgroundColor: '#fdf2f8',
                    color: '#db2777',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Eye size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Top 3 Core Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', textAlign: 'center' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '10px 6px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Total Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>{isAllMonths ? '—' : girlsBedCap.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: '#fdf2f8', padding: '10px 6px', borderRadius: '10px', border: '1px solid #fbcfe8' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#be185d', textTransform: 'uppercase' }}>Occupied Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#9d174d', marginTop: '2px' }}>{isAllMonths ? '—' : girlsOccupied.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: '#f0fdf4', padding: '10px 6px', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#15803d', textTransform: 'uppercase' }}>Vacant Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#16a34a', marginTop: '2px' }}>{isAllMonths ? '—' : girlsVacant.toLocaleString()}</div>
            </div>
          </div>

          {/* Detailed Resident Breakdowns */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#f8fafc' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>Students:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : girlsStudents.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#ffffff' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>Staff:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : girlsStaff.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#f8fafc' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>College Students:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : girlsCollege.toLocaleString()}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', borderRadius: '6px', backgroundColor: '#ffffff' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>School & Sports:</span>
              <strong style={{ color: '#0f172a' }}>{isAllMonths ? '—' : (girlsSchool + girlsSports).toLocaleString()}</strong>
            </div>
          </div>
        </div>

        {/* CARD C: COMBINED OVERVIEW */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '20px 22px',
          border: '1.5px solid #a7f3d0',
          boxShadow: '0 2px 8px rgba(16, 185, 129, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: '#ecfdf5',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ShieldCheck size={18} />
              </div>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: '800', color: '#064e3b', margin: 0 }}>
                  Combined Overview
                </h3>
                <span style={{ fontSize: '11px', color: '#64748b' }}>All Beds (Boys & Girls)</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{
                fontSize: '12px',
                fontWeight: '800',
                padding: '3px 10px',
                borderRadius: '9999px',
                backgroundColor: '#d1fae5',
                color: '#047857'
              }}>
                {isAllMonths ? '—' : `${totalOccPct}% Occupied`}
              </span>
              {lastThreeTrend.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTrendModalType('combined')}
                  title="View last 3 months trend"
                  aria-label="View Combined Overview last 3 months trend"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    border: '1px solid #a7f3d0',
                    backgroundColor: '#ecfdf5',
                    color: '#059669',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <Eye size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Top 3 Core Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', textAlign: 'center' }}>
            <div style={{ backgroundColor: '#f8fafc', padding: '10px 6px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Total Beds</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#0f172a', marginTop: '2px' }}>{isAllMonths ? '—' : totalBedCap.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: '#ecfdf5', padding: '10px 6px', borderRadius: '10px', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Total Occupied</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#065f46', marginTop: '2px' }}>{isAllMonths ? '—' : totalOccupied.toLocaleString()}</div>
            </div>
            <div style={{ backgroundColor: '#f0fdf4', padding: '10px 6px', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
              <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#15803d', textTransform: 'uppercase' }}>Total Vacant</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#16a34a', marginTop: '2px' }}>{isAllMonths ? '—' : totalVacant.toLocaleString()}</div>
            </div>
          </div>

          {/* Capacity Progress Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', marginBottom: '5px' }}>
              <span style={{ color: '#475569', fontWeight: '600' }}>Beds Occupied:</span>
              <strong style={{ color: '#047857' }}>{isAllMonths ? '—' : `${totalOccupied.toLocaleString()} of ${totalBedCap.toLocaleString()} Beds (${totalOccPct}%)`}</strong>
            </div>
            <div style={{ width: '100%', height: '10px', backgroundColor: '#f1f5f9', borderRadius: '9999px', overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${(boysOccupied / totalBedCap) * 100}%`, backgroundColor: '#3b82f6', height: '100%' }} title={`Boys: ${boysOccupied}`} />
              <div style={{ width: `${(girlsOccupied / totalBedCap) * 100}%`, backgroundColor: '#ec4899', height: '100%' }} title={`Girls: ${girlsOccupied}`} />
              <div style={{ width: `${(totalVacant / totalBedCap) * 100}%`, backgroundColor: '#cbd5e1', height: '100%' }} title={`Vacant: ${totalVacant}`} />
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '10.5px', marginTop: '6px', color: '#64748b' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#3b82f6' }} /> Boys ({((boysOccupied / totalBedCap) * 100).toFixed(1)}%)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#ec4899' }} /> Girls ({((girlsOccupied / totalBedCap) * 100).toFixed(1)}%)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#cbd5e1' }} /> Vacant ({totalVacPct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* INSTITUTE WISE OCCUPIED & DAILY BED SUMMARY (NO MONTH - DAILY UPDATE) */}
      {dailyOccupancy && (dailyOccupancy.institutes?.length > 0 || dailyOccupancy.bed_summary?.length > 0) && (() => {
        const rankedInstitutes = [...(dailyOccupancy.institutes || [])].sort(
          (a, b) => Number(b.total || 0) - Number(a.total || 0)
        );
        const maxInstTotal = Math.max(1, ...rankedInstitutes.map(r => Number(r.total || 0)));

        const bedByKey = {};
        (dailyOccupancy.bed_summary || []).forEach(r => {
          bedByKey[r.metric_key] = r;
        });

        const getGroup = (bcKey, occKey) => {
          const bc = bedByKey[bcKey] || {};
          const oc = bedByKey[occKey] || {};
          const cap = Number(bc.total || 0);
          const occ = Number(oc.total || 0);
          const pct = cap > 0 ? ((occ / cap) * 100).toFixed(1) : '0.0';
          return {
            cap,
            occ,
            pct,
            boys: Number(oc.boys || 0),
            girls: Number(oc.girls || 0)
          };
        };

        const collegeGrp = getGroup('college_bc', 'college_students_occ');
        const sportsGrp = getGroup('college_sports_bc', 'college_sports_occ');
        const schoolGrp = getGroup('school_students_bc', 'school_students_occ');
        const staffRow = bedByKey.staff_occ || {};
        const kpmStaffRow = bedByKey.kpm_hostel_staff_occ || {};

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* 2-Column Section */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
              gap: '16px'
            }}>
              {/* LEFT: Institute wise occupied */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '18px',
                padding: '18px 20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginBottom: '14px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
                        Daily institute wise occupied
                      </h3>
                      <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#64748b' }}>
                        Ranked by occupied beds · Boys and girls
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '3px', backgroundColor: '#1d4ed8' }} />
                        Boys
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '3px', backgroundColor: '#e11d48' }} />
                        Girls
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {rankedInstitutes.map((row, idx) => {
                      const b = Number(row.boys || 0);
                      const g = Number(row.girls || 0);
                      const t = Number(row.total || 0);
                      const bWidth = (b / maxInstTotal) * 100;
                      const gWidth = (g / maxInstTotal) * 100;
                      return (
                        <div key={row.id || row.institute || idx} className="hostel-cap-inst-row" style={{
                          display: 'grid',
                          gridTemplateColumns: '64px 1fr 56px 46px',
                          alignItems: 'center',
                          gap: '10px'
                        }}>
                          <div style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>
                            {row.institute}
                          </div>
                          <div>
                            <div style={{
                              width: '100%',
                              height: '9px',
                              backgroundColor: '#f1f5f9',
                              borderRadius: '9999px',
                              overflow: 'hidden',
                              display: 'flex'
                            }}>
                              {b > 0 && (
                                <div style={{ width: `${bWidth}%`, height: '100%', backgroundColor: '#1d4ed8' }} />
                              )}
                              {g > 0 && (
                                <div style={{ width: `${gWidth}%`, height: '100%', backgroundColor: '#e11d48' }} />
                              )}
                            </div>
                            <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '3px' }}>
                              <span style={{ color: '#1d4ed8', fontWeight: '700' }}>{b.toLocaleString()}</span> boys ·{' '}
                              <span style={{ color: '#e11d48', fontWeight: '700' }}>{g > 0 ? g.toLocaleString() : '—'}</span> girls
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', fontSize: '13.5px', fontWeight: '900', color: '#0f172a' }}>
                            {t.toLocaleString()}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              backgroundColor: '#dcfce7',
                              color: '#15803d',
                              fontSize: '11px',
                              fontWeight: '800'
                            }}>
                              {row.pct ?? 0}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Navy Total Bar */}
                <div style={{
                  backgroundColor: '#0B1A4B',
                  color: '#ffffff',
                  borderRadius: '12px',
                  padding: '11px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  marginTop: '4px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '900' }}>Total</span>
                    <span style={{ fontSize: '11.5px', color: '#cbd5e1', fontWeight: '600' }}>
                      {Number(dailyOccupancy.institutes_totals?.boys || 0).toLocaleString()} boys · {Number(dailyOccupancy.institutes_totals?.girls || 0).toLocaleString()} girls
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '15px', fontWeight: '900' }}>
                      {Number(dailyOccupancy.institutes_totals?.total || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: '900', color: '#F5A524' }}>100%</span>
                  </div>
                </div>
              </div>

              {/* RIGHT: Daily bed capacity and occupancy breakdown */}
              <div style={{
                backgroundColor: '#ffffff',
                borderRadius: '18px',
                padding: '18px 20px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
                      Daily bed capacity and occupancy breakdown
                    </h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#64748b' }}>
                      Capacity against occupied beds by resident group · Boys and girls
                    </p>
                  </div>
                  <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#059669' }}>
                    As on {dailyOccupancy.updated_date || 'Today'}
                  </span>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '12px'
                }}>
                  {/* 1. College students */}
                  <div style={{
                    border: '1px solid #e2e8f0',
                    borderLeft: '3.5px solid #1d4ed8',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    backgroundColor: '#ffffff'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>College students</span>
                      <span style={{ padding: '2px 8px', borderRadius: '9999px', backgroundColor: '#fef3c7', color: '#92400e', fontSize: '10.5px', fontWeight: '800' }}>
                        {collegeGrp.pct}% used
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Bed capacity</span>
                      <strong style={{ color: '#0f172a' }}>{collegeGrp.cap.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#cbd5e1', borderRadius: '9999px', marginBottom: '7px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Occupied</span>
                      <strong style={{ color: '#0f172a' }}>{collegeGrp.occ.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden', marginBottom: '8px' }}>
                      <div style={{ width: `${Math.min(100, Number(collegeGrp.pct))}%`, height: '100%', backgroundColor: '#1d4ed8', borderRadius: '9999px' }} />
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Boys {collegeGrp.boys.toLocaleString()} · Girls {collegeGrp.girls ? collegeGrp.girls.toLocaleString() : '—'} occupied
                    </div>
                  </div>

                  {/* 2. College sports students */}
                  <div style={{
                    border: '1px solid #e2e8f0',
                    borderLeft: '3.5px solid #0d9488',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    backgroundColor: '#ffffff'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>College sports students</span>
                      <span style={{ padding: '2px 8px', borderRadius: '9999px', backgroundColor: '#fef3c7', color: '#92400e', fontSize: '10.5px', fontWeight: '800' }}>
                        {sportsGrp.pct}% used
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Bed capacity</span>
                      <strong style={{ color: '#0f172a' }}>{sportsGrp.cap.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#cbd5e1', borderRadius: '9999px', marginBottom: '7px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Occupied</span>
                      <strong style={{ color: '#0f172a' }}>{sportsGrp.occ.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden', marginBottom: '8px' }}>
                      <div style={{ width: `${Math.min(100, Number(sportsGrp.pct))}%`, height: '100%', backgroundColor: '#0d9488', borderRadius: '9999px' }} />
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Boys {sportsGrp.boys.toLocaleString()} · Girls {sportsGrp.girls ? sportsGrp.girls.toLocaleString() : '—'} occupied
                    </div>
                  </div>

                  {/* 3. School students */}
                  <div style={{
                    border: '1px solid #e2e8f0',
                    borderLeft: '3.5px solid #ea580c',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    backgroundColor: '#ffffff'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>School students</span>
                      <span style={{ padding: '2px 8px', borderRadius: '9999px', backgroundColor: '#fef3c7', color: '#92400e', fontSize: '10.5px', fontWeight: '800' }}>
                        {schoolGrp.pct}% used
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Bed capacity</span>
                      <strong style={{ color: '#0f172a' }}>{schoolGrp.cap.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#cbd5e1', borderRadius: '9999px', marginBottom: '7px' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginBottom: '3px' }}>
                      <span>Occupied</span>
                      <strong style={{ color: '#0f172a' }}>{schoolGrp.occ.toLocaleString()}</strong>
                    </div>
                    <div style={{ height: '5px', backgroundColor: '#e2e8f0', borderRadius: '9999px', overflow: 'hidden', marginBottom: '8px' }}>
                      <div style={{ width: `${Math.min(100, Number(schoolGrp.pct))}%`, height: '100%', backgroundColor: '#ea580c', borderRadius: '9999px' }} />
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Boys {schoolGrp.boys.toLocaleString()} · Girls {schoolGrp.girls ? schoolGrp.girls.toLocaleString() : '—'} occupied
                    </div>
                  </div>

                  {/* 4. Staff occupied */}
                  <div style={{
                    border: '1px solid #e2e8f0',
                    borderLeft: '3.5px solid #7c3aed',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>Staff occupied</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', margin: '8px 0' }}>
                      <span style={{ fontSize: '26px', fontWeight: '900', color: '#6d28d9' }}>
                        {Number(staffRow.total || 0).toLocaleString()}
                      </span>
                      <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600' }}>occupied</span>
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Boys {Number(staffRow.boys || 0).toLocaleString()} · Girls {staffRow.girls ? Number(staffRow.girls).toLocaleString() : '—'}
                    </div>
                  </div>

                  {/* 5. KPM hostel staff occupied */}
                  <div style={{
                    border: '1px solid #e2e8f0',
                    borderLeft: '3.5px solid #eab308',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a' }}>KPM hostel staff occupied</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', margin: '8px 0' }}>
                      <span style={{ fontSize: '26px', fontWeight: '900', color: '#ca8a04' }}>
                        {Number(kpmStaffRow.total || 0).toLocaleString()}
                      </span>
                      <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600' }}>occupied</span>
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      Boys {Number(kpmStaffRow.boys || 0).toLocaleString()} · Girls {kpmStaffRow.girls ? Number(kpmStaffRow.girls).toLocaleString() : '—'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MONTHLY STUDENT MOVEMENT ANALYTICS */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1.5px solid #e2e8f0',
        padding: '20px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.03)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ fontSize: '15.5px', fontWeight: '800', color: 'var(--primary, #14245C)', margin: 0 }}>
              Monthly Student Movement{movementFilter !== 'all' ? ` • ${movementFilter.charAt(0).toUpperCase() + movementFilter.slice(1)}` : ''}
            </h3>
            <p style={{ fontSize: '12px', color: '#64748b', margin: '3px 0 0 0' }}>
              Calculation: Current Students = Last Month ({filteredMovement.previous.toLocaleString()}) + Joined (+{filteredMovement.admissions.toLocaleString()}) - Left (-{filteredMovement.vacated.toLocaleString()})
            </p>
          </div>

          {/* Filter Pills (hidden when controlled from Sticky Top Filter Bar) */}
          {!hideMovementFilter && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', marginRight: '2px', textTransform: 'uppercase' }}>
              <Filter size={11} style={{ display: 'inline', marginRight: '3px' }} />
              Filter:
            </span>
            {[
              { id: 'all', label: 'All Residents' },
              { id: 'boys', label: 'Boys' },
              { id: 'girls', label: 'Girls' },
              { id: 'college', label: 'College' },
              { id: 'school', label: 'School' },
              { id: 'sports', label: 'Sports' },
              { id: 'staff', label: 'Staff' }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMovementFilter(f.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '9999px',
                  fontSize: '11.5px',
                  fontWeight: movementFilter === f.id ? '800' : '600',
                  border: movementFilter === f.id ? '1px solid #059669' : '1px solid #e2e8f0',
                  backgroundColor: movementFilter === f.id ? '#059669' : '#f8fafc',
                  color: movementFilter === f.id ? '#ffffff' : '#475569',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          )}
        </div>

        {/* Movement Metric Cards (6 Cards) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '12px'
        }}>
          <div style={{ backgroundColor: '#f8fafc', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase' }}>Previous Month</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#0f172a', marginTop: '3px' }}>{isAllMonths ? '—' : filteredMovement.previous.toLocaleString()}</div>
            <div style={{ fontSize: '10px', color: '#94a3b8' }}>Students last month</div>
          </div>
          <div style={{ backgroundColor: '#f0fdf4', borderRadius: '12px', padding: '12px 14px', border: '1px solid #bbf7d0' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#15803d', textTransform: 'uppercase' }}>New Admissions</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#16a34a', marginTop: '3px' }}>{isAllMonths ? '—' : `+${filteredMovement.admissions.toLocaleString()}`}</div>
            <div style={{ fontSize: '10px', color: '#15803d' }}>Students joined</div>
          </div>
          <div style={{ backgroundColor: '#fff7ed', borderRadius: '12px', padding: '12px 14px', border: '1px solid #fed7aa' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#c2410c', textTransform: 'uppercase' }}>Students Left</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#ea580c', marginTop: '3px' }}>{isAllMonths ? '—' : `-${filteredMovement.vacated.toLocaleString()}`}</div>
            <div style={{ fontSize: '10px', color: '#c2410c' }}>Students who left</div>
          </div>
          <div style={{ backgroundColor: '#ecfdf5', borderRadius: '12px', padding: '12px 14px', border: '1.5px solid #10b981' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Current Residents</div>
            <div style={{ fontSize: '18px', fontWeight: '900', color: '#064e3b', marginTop: '3px' }}>{isAllMonths ? '—' : filteredMovement.current.toLocaleString()}</div>
            <div style={{ fontSize: '10px', color: '#047857' }}>Students staying now</div>
          </div>
          <div style={{ backgroundColor: '#eff6ff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #bfdbfe' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#1d4ed8', textTransform: 'uppercase' }}>Net Student Growth</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#2563eb', marginTop: '3px' }}>
              {isAllMonths ? '—' : (filteredMovement.growth >= 0 ? `+${filteredMovement.growth.toLocaleString()}` : filteredMovement.growth.toLocaleString())}
            </div>
            <div style={{ fontSize: '10px', color: '#1d4ed8' }}>Joined minus left</div>
          </div>
          <div style={{ backgroundColor: '#f0fdfa', borderRadius: '12px', padding: '12px 14px', border: '1px solid #99f6e4' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#0f766e', textTransform: 'uppercase' }}>Available Beds</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#0d9488', marginTop: '3px' }}>{isAllMonths ? '—' : filteredMovement.available.toLocaleString()}</div>
            <div style={{ fontSize: '10px', color: '#0f766e' }}>Free beds available</div>
          </div>
          <div style={{ backgroundColor: '#faf5ff', borderRadius: '12px', padding: '12px 14px', border: '1px solid #e9d5ff' }}>
            <div style={{ fontSize: '10.5px', fontWeight: '800', color: '#7e22ce', textTransform: 'uppercase' }}>Total Staffs</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#6b21a8', marginTop: '3px' }}>{isAllMonths ? '—' : (boysStaff + girlsStaff).toLocaleString()}</div>
            <div style={{ fontSize: '10px', color: '#7e22ce' }}>{boysStaff.toLocaleString()} boys · {girlsStaff.toLocaleString()} girls</div>
          </div>
        </div>

        {/* MONTHLY OCCUPANCY TRENDS CHART (Staff & Students 4-Series / Combined) */}
        <div style={{ marginTop: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
                Monthly Occupancy Trend {trendData.length > 0 ? `(${trendData[0].label} – ${trendData[trendData.length - 1].label})` : ''}
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', fontSize: '11.5px', fontWeight: '700', flexWrap: 'wrap' }}>
                {occupancyTrendView === 'students' && (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#1d4ed8' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
                      Boys Student
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#be185d' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#db2777' }} />
                      Girls Student
                    </span>
                  </>
                )}
                {occupancyTrendView === 'staff' && (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#0f766e' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#0d9488' }} />
                      Boys Staff
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#b45309' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#d97706' }} />
                      Girls Staff
                    </span>
                  </>
                )}
                {occupancyTrendView === 'combined' && (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#1d4ed8' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#2563eb' }} />
                      Total Boys (Staff + Student)
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#be185d' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#db2777' }} />
                      Total Girls (Staff + Student)
                    </span>
                  </>
                )}
              </div>
            </div>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px',
              borderRadius: '10px',
              backgroundColor: '#F1F5F9',
              border: '1px solid #E2E8F0'
            }}>
              {[
                { id: 'students', label: 'Students' },
                { id: 'staff', label: 'Staff' },
                { id: 'combined', label: 'Combined' }
              ].map((opt) => {
                const isAct = occupancyTrendView === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOccupancyTrendView(opt.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: isAct ? '#FFFFFF' : 'transparent',
                      color: isAct ? '#14245C' : '#64748B',
                      fontSize: '11px',
                      fontWeight: '800',
                      cursor: 'pointer',
                      boxShadow: isAct ? '0 1px 4px rgba(15, 23, 42, 0.08)' : 'none'
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{
            background: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)',
            borderRadius: '14px',
            border: '1px solid #E2E8F0',
            padding: '16px 20px',
            overflowX: 'auto'
          }}>
            {trendData.length > 0 && (() => {
              const svgW = 880;
              const svgH = 232;
              const padLeft = 52;
              const padRight = 32;
              const padTop = 40;
              const padBottom = 36;
              const chartW = svgW - padLeft - padRight;
              const chartH = svgH - padTop - padBottom;
              const baselineY = padTop + chartH;

              const buildSmooth = (pts) => {
                if (pts.length === 0) return { line: '', area: '' };
                if (pts.length === 1) return { line: `M ${pts[0].x},${pts[0].y}`, area: '' };
                let line = `M ${pts[0].x},${pts[0].y}`;
                for (let i = 1; i < pts.length; i += 1) {
                  const p0 = pts[i - 1];
                  const p1 = pts[i];
                  const dx = (p1.x - p0.x) * 0.42;
                  line += ` C ${p0.x + dx},${p0.y} ${p1.x - dx},${p1.y} ${p1.x},${p1.y}`;
                }
                const area = `${line} L ${pts[pts.length - 1].x},${baselineY} L ${pts[0].x},${baselineY} Z`;
                return { line, area };
              };

              if (occupancyTrendView === 'combined') {
                const combinedRows = trendData.map((d) => {
                  const totalBoys = (d.boysStudents + d.boysStaff) || d.boys;
                  const totalGirls = (d.girlsStudents + d.girlsStaff) || d.girls;
                  const totalBoysPct = d.boysCap > 0 ? Math.round((totalBoys / d.boysCap) * 1000) / 10 : d.boysPct;
                  const totalGirlsPct = d.girlsCap > 0 ? Math.round((totalGirls / d.girlsCap) * 1000) / 10 : d.girlsPct;
                  return {
                    ...d,
                    totalBoys,
                    totalGirls,
                    totalBoysPct,
                    totalGirlsPct
                  };
                });
                const maxVal = Math.max(100, ...combinedRows.flatMap((d) => [d.totalBoys, d.totalGirls]));
                const yMax = Math.ceil(maxVal * 1.12);
                const toY = (val) => padTop + chartH - (Math.max(0, Math.min(yMax, val)) / yMax) * chartH;

                const boysPoints = combinedRows.map((d, i) => ({
                  ...d,
                  x: padLeft + (i / Math.max(1, combinedRows.length - 1)) * chartW,
                  y: toY(d.totalBoys),
                  val: d.totalBoys,
                  pct: d.totalBoysPct
                }));
                const girlsPoints = combinedRows.map((d, i) => ({
                  ...d,
                  x: padLeft + (i / Math.max(1, combinedRows.length - 1)) * chartW,
                  y: toY(d.totalGirls),
                  val: d.totalGirls,
                  pct: d.totalGirlsPct
                }));
                const boysPath = buildSmooth(boysPoints);
                const girlsPath = buildSmooth(girlsPoints);
                const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(yMax * r));

                return (
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block', minWidth: '680px' }}>
                    <defs>
                      <linearGradient id="hostelCombinedBoysGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                      </linearGradient>
                      <linearGradient id="hostelCombinedGirlsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#db2777" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#db2777" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {yTicks.map((val) => {
                      const y = toY(val);
                      return (
                        <g key={val}>
                          <line x1={padLeft} y1={y} x2={svgW - padRight} y2={y} stroke="#E2E8F0" strokeDasharray="3 4" />
                          <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8" fontWeight="600">
                            {val.toLocaleString('en-IN')}
                          </text>
                        </g>
                      );
                    })}
                    {boysPath.area && <path d={boysPath.area} fill="url(#hostelCombinedBoysGrad)" />}
                    {girlsPath.area && <path d={girlsPath.area} fill="url(#hostelCombinedGirlsGrad)" />}
                    {boysPath.line && <path d={boysPath.line} fill="none" stroke="#2563eb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                    {girlsPath.line && <path d={girlsPath.line} fill="none" stroke="#db2777" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                    {combinedRows.map((d, idx) => {
                      const bp = boysPoints[idx];
                      const gp = girlsPoints[idx];
                      const isSelected = activePeriodId && String(d.id) === String(activePeriodId);
                      const closeBoth = Math.abs(bp.y - gp.y) < 34 && (bp.val > 0 || gp.val > 0);
                      const lowerIsGirls = gp.y >= bp.y;
                      const boysBelow = closeBoth && !lowerIsGirls && (bp.y + 26 < padTop + chartH + 6);
                      const girlsBelow = closeBoth && lowerIsGirls && (gp.y + 26 < padTop + chartH + 6);

                      return (
                        <g key={d.id || idx} style={{ cursor: 'pointer' }} onClick={() => onPeriodSelect && onPeriodSelect(d.id)}>
                          <title>{`${d.label}\nTotal Boys (Staff + Student): ${d.totalBoys.toLocaleString('en-IN')} / ${d.boysCap.toLocaleString('en-IN')} (${d.totalBoysPct}%)\nTotal Girls (Staff + Student): ${d.totalGirls.toLocaleString('en-IN')} / ${d.girlsCap.toLocaleString('en-IN')} (${d.totalGirlsPct}%)`}</title>

                          <circle cx={bp.x} cy={bp.y} r={isSelected ? 6 : 4} fill={isSelected ? '#2563eb' : '#ffffff'} stroke="#2563eb" strokeWidth={isSelected ? 3 : 2} />
                          <text x={bp.x} y={boysBelow ? bp.y + 14 : bp.y - 18} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#1e293b">
                            {bp.val.toLocaleString('en-IN')}
                          </text>
                          <text x={bp.x} y={boysBelow ? bp.y + 24 : bp.y - 8} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1d4ed8">
                            {bp.pct}%
                          </text>

                          {(gp.val > 0 || bp.val > 0) && (
                            <>
                              <circle cx={gp.x} cy={gp.y} r={isSelected ? 6 : 4} fill={isSelected ? '#db2777' : '#ffffff'} stroke="#db2777" strokeWidth={isSelected ? 3 : 2} />
                              <text x={gp.x} y={girlsBelow ? gp.y + 14 : gp.y - 18} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#9d174d">
                                {gp.val.toLocaleString('en-IN')}
                              </text>
                              <text x={gp.x} y={girlsBelow ? gp.y + 24 : gp.y - 8} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#db2777">
                                {gp.pct}%
                              </text>
                            </>
                          )}
                          {gp.val === 0 && bp.val === 0 && (
                            <circle cx={gp.x} cy={gp.y} r={isSelected ? 6 : 4} fill={isSelected ? '#db2777' : '#ffffff'} stroke="#db2777" strokeWidth={isSelected ? 3 : 2} />
                          )}

                          <text x={bp.x} y={svgH - 10} textAnchor="middle" fontSize="10" fontWeight={isSelected ? '800' : '600'} fill={isSelected ? '#1d4ed8' : '#64748b'}>
                            {d.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              }

              // Students (2-series) or Staff (2-series) Count-Based Smooth Chart
              const showStudents = occupancyTrendView === 'students';
              const showStaff = occupancyTrendView === 'staff';
              const allVals = [
                ...(showStudents ? trendData.flatMap((d) => [d.boysStudents, d.girlsStudents]) : []),
                ...(showStaff ? trendData.flatMap((d) => [d.boysStaff, d.girlsStaff]) : [])
              ];
              const maxVal = Math.max(...allVals, showStaff && !showStudents ? 20 : 100);
              const minVal = 0;
              const spanVal = Math.max(maxVal * 1.15, showStaff && !showStudents ? 20 : 100);

              const makePts = (getter, pctGetter) => trendData.map((d, i) => {
                const x = padLeft + (i / Math.max(1, trendData.length - 1)) * chartW;
                const val = getter(d);
                const y = padTop + chartH - ((val - minVal) / spanVal) * chartH;
                return { ...d, x, y, val, pctVal: pctGetter(d) };
              });

              const bStudPts = makePts((d) => d.boysStudents, (d) => d.boysStudentsPct);
              const gStudPts = makePts((d) => d.girlsStudents, (d) => d.girlsStudentsPct);
              const bStaffPts = makePts((d) => d.boysStaff, (d) => d.boysStaffPct);
              const gStaffPts = makePts((d) => d.girlsStaff, (d) => d.girlsStaffPct);

              const bStudPaths = buildSmooth(bStudPts);
              const gStudPaths = buildSmooth(gStudPts);
              const bStaffPaths = buildSmooth(bStaffPts);
              const gStaffPaths = buildSmooth(gStaffPts);

              return (
                <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block', minWidth: '680px' }}>
                  <defs>
                    <linearGradient id="hostelBoysStudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="hostelGirlsStudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#db2777" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#db2777" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="hostelBoysStaffGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0d9488" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="hostelGirlsStaffGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d97706" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#d97706" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, gi) => {
                    const y = padTop + chartH * ratio;
                    const tick = Math.round(minVal + (1 - ratio) * spanVal);
                    return (
                      <g key={gi}>
                        <line x1={padLeft} y1={y} x2={svgW - padRight} y2={y} stroke={gi === 4 ? '#CBD5E1' : '#E2E8F0'} strokeDasharray={gi === 4 ? undefined : '3 4'} />
                        <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#94a3b8" fontWeight="600">
                          {tick.toLocaleString('en-IN')}
                        </text>
                      </g>
                    );
                  })}

                  {showStudents && bStudPaths.area && <path d={bStudPaths.area} fill="url(#hostelBoysStudGrad)" />}
                  {showStudents && gStudPaths.area && <path d={gStudPaths.area} fill="url(#hostelGirlsStudGrad)" />}
                  {showStaff && !showStudents && bStaffPaths.area && <path d={bStaffPaths.area} fill="url(#hostelBoysStaffGrad)" />}
                  {showStaff && !showStudents && gStaffPaths.area && <path d={gStaffPaths.area} fill="url(#hostelGirlsStaffGrad)" />}

                  {showStudents && bStudPaths.line && <path d={bStudPaths.line} fill="none" stroke="#2563eb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                  {showStudents && gStudPaths.line && <path d={gStudPaths.line} fill="none" stroke="#db2777" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                  {showStaff && bStaffPaths.line && <path d={bStaffPaths.line} fill="none" stroke="#0d9488" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
                  {showStaff && gStaffPaths.line && <path d={gStaffPaths.line} fill="none" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}

                  {trendData.map((d, idx) => {
                    const isSelected = activePeriodId && String(d.id) === String(activePeriodId);
                    const bsPt = bStudPts[idx];
                    const gsPt = gStudPts[idx];
                    const bsfPt = bStaffPts[idx];
                    const gsfPt = gStaffPts[idx];
                    return (
                      <g key={d.id || idx} style={{ cursor: 'pointer' }} onClick={() => onPeriodSelect && onPeriodSelect(d.id)}>
                        {showStudents && (
                          <>
                            <g>
                              <title>{`${d.label} Boys Student: ${bsPt.val.toLocaleString('en-IN')} (${bsPt.pctVal}%)`}</title>
                              <circle cx={bsPt.x} cy={bsPt.y} r={isSelected ? 5 : 3.5} fill={isSelected ? '#1d4ed8' : '#ffffff'} stroke="#2563eb" strokeWidth={isSelected ? 2.8 : 2} />
                              <text x={bsPt.x} y={bsPt.y - 17} textAnchor="middle" fontSize="9" fontWeight="800" fill="#1e3a8a">
                                {bsPt.val.toLocaleString('en-IN')}
                              </text>
                              <text x={bsPt.x} y={bsPt.y - 7} textAnchor="middle" fontSize="8" fontWeight="700" fill="#2563eb">
                                {bsPt.pctVal}%
                              </text>
                            </g>
                            <g>
                              <title>{`${d.label} Girls Student: ${gsPt.val.toLocaleString('en-IN')} (${gsPt.pctVal}%)`}</title>
                              <circle cx={gsPt.x} cy={gsPt.y} r={isSelected ? 5 : 3.5} fill={isSelected ? '#be185d' : '#ffffff'} stroke="#db2777" strokeWidth={isSelected ? 2.8 : 2} />
                              <text x={gsPt.x} y={gsPt.y - 17} textAnchor="middle" fontSize="9" fontWeight="800" fill="#9d174d">
                                {gsPt.val.toLocaleString('en-IN')}
                              </text>
                              <text x={gsPt.x} y={gsPt.y - 7} textAnchor="middle" fontSize="8" fontWeight="700" fill="#db2777">
                                {gsPt.pctVal}%
                              </text>
                            </g>
                          </>
                        )}
                        {showStaff && (
                          <>
                            <g>
                              <title>{`${d.label} Boys Staff: ${bsfPt.val.toLocaleString('en-IN')} (${bsfPt.pctVal}%)`}</title>
                              <circle cx={bsfPt.x} cy={bsfPt.y} r={isSelected ? 4.5 : 3.2} fill={isSelected ? '#0f766e' : '#ffffff'} stroke="#0d9488" strokeWidth={isSelected ? 2.5 : 1.8} />
                              <text x={bsfPt.x} y={bsfPt.y - 15} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0f766e">
                                {bsfPt.val.toLocaleString('en-IN')}
                              </text>
                              <text x={bsfPt.x} y={bsfPt.y - 6} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0d9488">
                                {bsfPt.pctVal}%
                              </text>
                            </g>
                            <g>
                              <title>{`${d.label} Girls Staff: ${gsfPt.val.toLocaleString('en-IN')} (${gsfPt.pctVal}%)`}</title>
                              <circle cx={gsfPt.x} cy={gsfPt.y} r={isSelected ? 4.5 : 3.2} fill={isSelected ? '#b45309' : '#ffffff'} stroke="#d97706" strokeWidth={isSelected ? 2.5 : 1.8} />
                              <text x={gsfPt.x} y={gsfPt.y + 10} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b45309">
                                {gsfPt.val.toLocaleString('en-IN')}
                              </text>
                              <text x={gsfPt.x} y={gsfPt.y + 19} textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#d97706">
                                {gsfPt.pctVal}%
                              </text>
                            </g>
                          </>
                        )}
                        <text x={bsPt.x} y={svgH - 10} textAnchor="middle" fontSize="10" fontWeight={isSelected ? '800' : '600'} fill={isSelected ? '#14245C' : '#64748b'}>
                          {d.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Last 3 Months Trend Modal */}
      {trendModalType && lastThreeTrend.length > 0 && (() => {
        const cfgMap = {
          boys: { title: 'Boys Hostel', color: '#2563eb', getValue: (d) => d.boys },
          girls: { title: 'Girls Hostel', color: '#db2777', getValue: (d) => d.girls },
          combined: { title: 'Combined Overview', color: '#059669', getValue: (d) => d.occupied }
        };
        const cfg = cfgMap[trendModalType] || cfgMap.combined;
        const color = cfg.color;
        const vals = lastThreeTrend.map((d) => Number(cfg.getValue(d) || 0));
        const maxV = Math.max(...vals, 1);
        const minV = Math.min(...vals, 0);
        const spanV = Math.max(maxV - minV, maxV * 0.2, 1);

        const svgW = 600;
        const svgH = 200;
        const padX = 76;
        const padTop = 48;
        const padBot = 46;
        const plotW = svgW - padX * 2;
        const plotH = svgH - padTop - padBot;
        const count = lastThreeTrend.length;
        const baselineY = padTop + plotH;

        const pts = lastThreeTrend.map((d, idx) => {
          const x = count === 1 ? padX + plotW / 2 : padX + (idx * plotW) / (count - 1);
          const y = padTop + plotH - ((vals[idx] - minV) / spanV) * plotH;
          return { x, y, val: vals[idx], label: d.label };
        });

        let smoothLinePath = '';
        let smoothAreaPath = '';
        if (pts.length === 1) {
          smoothLinePath = `M ${pts[0].x},${pts[0].y}`;
        } else if (pts.length > 1) {
          smoothLinePath = `M ${pts[0].x},${pts[0].y}`;
          for (let i = 1; i < pts.length; i += 1) {
            const p0 = pts[i - 1];
            const p1 = pts[i];
            const dx = (p1.x - p0.x) * 0.45;
            smoothLinePath += ` C ${p0.x + dx},${p0.y} ${p1.x - dx},${p1.y} ${p1.x},${p1.y}`;
          }
          smoothAreaPath = `${smoothLinePath} L ${pts[pts.length - 1].x},${baselineY} L ${pts[0].x},${baselineY} Z`;
        }

        const gradId = `hostel-trend-grad-${trendModalType}`;
        const glowId = `hostel-trend-glow-${trendModalType}`;

        return (
          <div
            onClick={() => setTrendModalType(null)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.55)',
              backdropFilter: 'blur(3px)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '660px',
                backgroundColor: '#ffffff',
                borderRadius: '20px',
                boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {/* Top Accent Strip */}
              <div style={{ height: '5px', width: '100%', background: `linear-gradient(90deg, ${color}, #14245C)` }} />

              {/* Clean Light Header */}
              <div style={{
                padding: '18px 24px 14px',
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #EEF2F8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <div style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    backgroundColor: `${color}18`,
                    border: `1.5px solid ${color}40`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <span style={{ width: '11px', height: '11px', borderRadius: '50%', backgroundColor: color }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#14245C', letterSpacing: '-0.01em' }}>
                      {cfg.title} — Last {lastThreeTrend.length} Months Trend
                    </h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12px', fontWeight: '600', color: '#64748B' }}>
                      Comparing {lastThreeTrend.map((d) => d.label).join(' → ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTrendModalType(null)}
                  aria-label="Close trend modal"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    color: '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Trend Chart Body */}
              <div style={{ padding: '18px 22px 22px', backgroundColor: '#FAFBFD' }}>
                <div style={{
                  borderRadius: '16px',
                  border: '1px solid #E5EAF4',
                  background: 'linear-gradient(180deg, #FFFFFF 0%, #F6F8FC 100%)',
                  boxShadow: '0 4px 18px rgba(20, 36, 92, 0.04)',
                  padding: '16px 14px 14px'
                }}>
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    role="img"
                    aria-label={`${cfg.title} last ${count} months trend chart`}
                    style={{ width: '100%', height: '200px', display: 'block', overflow: 'visible' }}
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.30" />
                        <stop offset="70%" stopColor={color} stopOpacity="0.08" />
                        <stop offset="100%" stopColor={color} stopOpacity="0.00" />
                      </linearGradient>
                      <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor={color} floodOpacity="0.28" />
                      </filter>
                    </defs>

                    {[0, 0.5, 1].map((ratio, gi) => {
                      const gy = padTop + plotH * ratio;
                      return (
                        <line
                          key={gi}
                          x1={padX - 30}
                          y1={gy}
                          x2={svgW - padX + 30}
                          y2={gy}
                          stroke={gi === 2 ? '#CBD5E1' : '#E8EDF5'}
                          strokeDasharray={gi === 2 ? undefined : '4 5'}
                          strokeWidth="1"
                        />
                      );
                    })}

                    {pts.map((pt, idx) => (
                      <line
                        key={`drop-${idx}`}
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x}
                        y2={baselineY}
                        stroke={idx === pts.length - 1 ? color : '#CBD5E1'}
                        strokeOpacity={idx === pts.length - 1 ? '0.45' : '0.65'}
                        strokeDasharray="3 3"
                        strokeWidth="1.5"
                      />
                    ))}

                    {smoothAreaPath && <path d={smoothAreaPath} fill={`url(#${gradId})`} />}

                    {pts.length > 1 && (
                      <path
                        d={smoothLinePath}
                        fill="none"
                        stroke={color}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter={`url(#${glowId})`}
                      />
                    )}

                    {pts.map((pt, idx) => {
                      const isLatest = idx === pts.length - 1;
                      const labelText = pt.val.toLocaleString('en-IN');
                      return (
                        <g key={idx}>
                          <title>{`${pt.label}: ${labelText} Beds`}</title>
                          {isLatest && <circle cx={pt.x} cy={pt.y} r={14} fill={color} opacity="0.14" />}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isLatest ? 7 : 5.5}
                            fill={isLatest ? color : '#ffffff'}
                            stroke={color}
                            strokeWidth="3"
                          />
                          <rect
                            x={pt.x - 42}
                            y={pt.y - 38}
                            width="84"
                            height="24"
                            rx="12"
                            fill={isLatest ? '#14245C' : '#FFFFFF'}
                            stroke={isLatest ? '#14245C' : '#DCE3F0'}
                            strokeWidth="1.2"
                          />
                          <text
                            x={pt.x}
                            y={pt.y - 22}
                            textAnchor="middle"
                            fill={isLatest ? '#FFFFFF' : '#1E293B'}
                            fontSize="12"
                            fontWeight="800"
                            fontFamily="'Plus Jakarta Sans', sans-serif"
                          >
                            {labelText}
                          </text>
                          <rect
                            x={pt.x - 36}
                            y={baselineY + 12}
                            width="72"
                            height="24"
                            rx="12"
                            fill={isLatest ? `${color}1A` : '#F1F5F9'}
                            stroke={isLatest ? `${color}55` : 'transparent'}
                            strokeWidth="1"
                          />
                          <text
                            x={pt.x}
                            y={baselineY + 28}
                            textAnchor="middle"
                            fill={isLatest ? '#14245C' : '#64748B'}
                            fontSize="12"
                            fontWeight={isLatest ? '800' : '700'}
                            fontFamily="'Plus Jakarta Sans', sans-serif"
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
