import React, { useState, useMemo } from 'react';
import { Zap, Droplets, GlassWater, ArrowRight, X } from 'lucide-react';

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const formatINR = (val) => {
  const n = num(val);
  return '₹' + Math.round(n).toLocaleString('en-IN');
};

const formatDec = (val, decimals = 2) => num(val).toFixed(decimals);

export default function HostelPowerWaterSection({
  census = {},
  allCensusMap = {},
  periods = [],
  isAllMonths = false,
  activePeriodObj = {},
}) {
  // null | 'power' | 'normal_water' | 'drinking_water'
  const [activeModalKey, setActiveModalKey] = useState(null);

  const periodLabel = isAllMonths ? 'All Months' : (activePeriodObj?.period_label || 'Selected Month');

  // Filter periods to show in month-by-month mode (recorded months or all if none recorded yet)
  const displayPeriods = useMemo(() => {
    if (!isAllMonths) {
      return activePeriodObj?.id ? [activePeriodObj] : [];
    }
    const recorded = periods.filter((p) => {
      const c = allCensusMap[String(p.id)];
      if (!c) return false;
      return (
        num(c.power_units) > 0 ||
        num(c.power_cost) > 0 ||
        num(c.normal_water_litres) > 0 ||
        num(c.normal_water_cost) > 0 ||
        num(c.drinking_water_litres) > 0 ||
        num(c.drinking_water_cost) > 0 ||
        num(c.total_occupied) > 0 ||
        num(c.expenses_occurred) > 0
      );
    });
    return recorded.length > 0 ? recorded : periods;
  }, [isAllMonths, activePeriodObj, periods, allCensusMap]);

  const getMetrics = (c = {}) => {
    const pUnits = num(c.power_units);
    const pCost = num(c.power_cost);
    const occ = num(c.total_occupied) || (num(c.total_students) + num(c.total_staff));
    const students = num(c.total_students) || (num(c.students_boys) + num(c.students_girls));
    const sqFt = num(c.sq_feet);
    const nwLtr = num(c.normal_water_litres);
    const nwCost = num(c.normal_water_cost);
    const dwLtr = num(c.drinking_water_litres);
    const dwCost = num(c.drinking_water_cost);

    return {
      power_units: pUnits,
      power_cost: pCost,
      occupants: occ,
      sq_feet: sqFt,
      power_cost_sqft: c.power_cost_sqft !== undefined ? num(c.power_cost_sqft) : (sqFt > 0 ? pCost / sqFt : 0),
      units_per_occupant: c.units_per_occupant !== undefined ? num(c.units_per_occupant) : (occ > 0 ? pUnits / occ : 0),
      power_cost_occupant: c.power_cost_occupant !== undefined ? num(c.power_cost_occupant) : (occ > 0 ? pCost / occ : 0),
      normal_water_litres: nwLtr,
      normal_water_cost: nwCost,
      students,
      normal_water_ltr_day: c.normal_water_ltr_day !== undefined ? num(c.normal_water_ltr_day) : (occ > 0 ? nwLtr / occ / 30 : 0),
      normal_water_cost_day: c.normal_water_cost_day !== undefined ? num(c.normal_water_cost_day) : (occ > 0 ? nwCost / occ / 30 : 0),
      drinking_water_litres: dwLtr,
      drinking_water_cost: dwCost,
      drinking_water_ltr_day: c.drinking_water_ltr_day !== undefined ? num(c.drinking_water_ltr_day) : (occ > 0 ? dwLtr / occ / 30 : 0),
      drinking_water_cost_day: c.drinking_water_cost_day !== undefined ? num(c.drinking_water_cost_day) : (occ > 0 ? dwCost / occ / 30 : 0),
    };
  };

  const summary = useMemo(() => {
    if (!isAllMonths) {
      return getMetrics(census);
    }
    const list = displayPeriods.map((p) => getMetrics(allCensusMap[String(p.id)] || {}));
    const sum = (k) => list.reduce((s, m) => s + m[k], 0);
    const countNonZero = (k) => list.filter((m) => m[k] > 0).length;
    const monthsCount = Math.max(1, list.length);
    const avgFromTotal = (k) => {
      const cnt = countNonZero(k) || monthsCount;
      return sum(k) / cnt;
    };

    const pUnits = sum('power_units');
    const pCost = sum('power_cost');
    const nwLtr = sum('normal_water_litres');
    const nwCost = sum('normal_water_cost');
    const dwLtr = sum('drinking_water_litres');
    const dwCost = sum('drinking_water_cost');

    return {
      power_units: pUnits,
      power_cost: pCost,
      total_occupants: sum('occupants'),
      total_sq_feet: sum('sq_feet'),
      total_power_cost_sqft: sum('power_cost_sqft'),
      total_units_per_occupant: sum('units_per_occupant'),
      total_power_cost_occupant: sum('power_cost_occupant'),
      occupants: Math.round(avgFromTotal('occupants')),
      sq_feet: avgFromTotal('sq_feet'),
      power_cost_sqft: avgFromTotal('power_cost_sqft'),
      units_per_occupant: avgFromTotal('units_per_occupant'),
      power_cost_occupant: avgFromTotal('power_cost_occupant'),
      normal_water_litres: nwLtr,
      normal_water_cost: nwCost,
      total_normal_water_ltr_day: sum('normal_water_ltr_day'),
      total_normal_water_cost_day: sum('normal_water_cost_day'),
      students: Math.round(avgFromTotal('students')),
      normal_water_ltr_day: avgFromTotal('normal_water_ltr_day'),
      normal_water_cost_day: avgFromTotal('normal_water_cost_day'),
      drinking_water_litres: dwLtr,
      drinking_water_cost: dwCost,
      total_drinking_water_ltr_day: sum('drinking_water_ltr_day'),
      total_drinking_water_cost_day: sum('drinking_water_cost_day'),
      drinking_water_ltr_day: avgFromTotal('drinking_water_ltr_day'),
      drinking_water_cost_day: avgFromTotal('drinking_water_cost_day'),
      // Monthly averages derived directly from Total / months
      avg_power_units: avgFromTotal('power_units'),
      avg_power_cost: avgFromTotal('power_cost'),
      avg_power_cost_sqft: avgFromTotal('power_cost_sqft'),
      avg_power_cost_occupant: avgFromTotal('power_cost_occupant'),
      avg_normal_water_litres: avgFromTotal('normal_water_litres'),
      avg_normal_water_cost: avgFromTotal('normal_water_cost'),
      avg_drinking_water_litres: avgFromTotal('drinking_water_litres'),
      avg_drinking_water_cost: avgFromTotal('drinking_water_cost'),
    };
  }, [isAllMonths, census, displayPeriods, allCensusMap]);

  const sections = {
    power: {
      key: 'power',
      title: 'Power Consumption (EB + DG)',
      subtitle: `EB + DG Power • ${periodLabel}`,
      primaryVal: `${Math.round(summary.power_units).toLocaleString('en-IN')} kWh`,
      secondaryVal: formatINR(summary.power_cost),
      meta: `₹${formatDec(summary.power_cost_sqft, 2)}/sq.ft • ${formatDec(summary.units_per_occupant, 1)} kWh/occ`,
      accent: '#2F4BB8',
      bg: '#F8FBFF',
      border: '#C7D7FE',
      badgeBg: '#EAF0FF',
      badgeColor: '#1d4ed8',
      icon: <Zap size={18} color="#2F4BB8" />,
      items: [
        {
          key: 'power_units',
          label: 'Power consumption units(EB + DG) Hostel',
          fmt: (m) => `${Math.round(m.power_units).toLocaleString('en-IN')} kWh`,
          fmtTotal: (s) => `${Math.round(s.power_units).toLocaleString('en-IN')} kWh`,
          fmtAvg: (s) => `${Math.round(s.avg_power_units).toLocaleString('en-IN')} kWh`,
        },
        {
          key: 'power_cost',
          label: 'Power consumption cost(EB + DG) Hostel',
          fmt: (m) => formatINR(m.power_cost),
          fmtTotal: (s) => formatINR(s.power_cost),
          fmtAvg: (s) => formatINR(s.avg_power_cost),
        },
        {
          key: 'occupants',
          label: 'No of Students+ staff in Hostel',
          fmt: (m) => Math.round(m.occupants).toLocaleString('en-IN'),
          fmtTotal: (s) => Math.round(s.total_occupants).toLocaleString('en-IN'),
          fmtAvg: (s) => (s.occupants > 0 ? Math.round(s.occupants).toLocaleString('en-IN') : '—'),
        },
        {
          key: 'sq_feet',
          label: 'Sq feet Hostel',
          fmt: (m) => `${Math.round(m.sq_feet).toLocaleString('en-IN')} sq.ft`,
          fmtTotal: (s) => `${Math.round(s.total_sq_feet).toLocaleString('en-IN')} sq.ft`,
          fmtAvg: (s) => (s.sq_feet > 0 ? `${Math.round(s.sq_feet).toLocaleString('en-IN')} sq.ft` : '—'),
        },
        {
          key: 'power_cost_sqft',
          label: 'Power cost per sq feet',
          fmt: (m) => `₹ ${formatDec(m.power_cost_sqft, 2)}`,
          fmtTotal: (s) => `₹ ${formatDec(s.total_power_cost_sqft, 2)}`,
          fmtAvg: (s) => `₹ ${formatDec(s.avg_power_cost_sqft, 2)}`,
        },
        {
          key: 'units_per_occupant',
          label: 'Units per occupant per month - Hostel',
          fmt: (m) => `${formatDec(m.units_per_occupant, 1)} kWh`,
          fmtTotal: (s) => `${formatDec(s.total_units_per_occupant, 1)} kWh`,
          fmtAvg: (s) => `${formatDec(s.units_per_occupant, 1)} kWh`,
        },
        {
          key: 'power_cost_occupant',
          label: 'Power cost Per occupant per month - Hostel',
          fmt: (m) => formatINR(m.power_cost_occupant),
          fmtTotal: (s) => formatINR(s.total_power_cost_occupant),
          fmtAvg: (s) => formatINR(s.avg_power_cost_occupant ?? s.power_cost_occupant),
        },
      ],
    },
    normal_water: {
      key: 'normal_water',
      title: 'Normal Water Consumption',
      subtitle: `Hostels Normal Water • ${periodLabel}`,
      primaryVal: `${Math.round(summary.normal_water_litres).toLocaleString('en-IN')} L`,
      secondaryVal: formatINR(summary.normal_water_cost),
      meta: `${formatDec(summary.normal_water_ltr_day, 2)} L/day • ₹${formatDec(summary.normal_water_cost_day, 2)}/day`,
      accent: '#0F6B3A',
      bg: '#F6FCF9',
      border: '#A7F3D0',
      badgeBg: '#E4F6EC',
      badgeColor: '#0F6B3A',
      icon: <Droplets size={18} color="#0F6B3A" />,
      items: [
        {
          key: 'normal_water_litres',
          label: 'Normal Water Consumption Ltr Hostels',
          fmt: (m) => `${Math.round(m.normal_water_litres).toLocaleString('en-IN')} L`,
          fmtTotal: (s) => `${Math.round(s.normal_water_litres).toLocaleString('en-IN')} L`,
          fmtAvg: (s) => `${Math.round(s.avg_normal_water_litres).toLocaleString('en-IN')} L`,
        },
        {
          key: 'normal_water_cost',
          label: 'Normal Water Consumption Cost Hostels',
          fmt: (m) => formatINR(m.normal_water_cost),
          fmtTotal: (s) => formatINR(s.normal_water_cost),
          fmtAvg: (s) => formatINR(s.avg_normal_water_cost),
        },
        {
          key: 'students_nw',
          label: 'No of Staff + Students in Hostels',
          fmt: (m) => Math.round(m.occupants).toLocaleString('en-IN'),
          fmtTotal: (s) => Math.round(s.total_occupants).toLocaleString('en-IN'),
          fmtAvg: (s) => (s.occupants > 0 ? Math.round(s.occupants).toLocaleString('en-IN') : '—'),
        },
        {
          key: 'normal_water_ltr_day',
          label: 'Normal water Ltr per student per day - Hostels',
          fmt: (m) => `${formatDec(m.normal_water_ltr_day, 2)} L`,
          fmtTotal: (s) => `${formatDec(s.total_normal_water_ltr_day, 2)} L`,
          fmtAvg: (s) => `${formatDec(s.normal_water_ltr_day, 2)} L`,
        },
        {
          key: 'normal_water_cost_day',
          label: 'Normal Water cost Per student per day Hostels',
          fmt: (m) => `₹ ${formatDec(m.normal_water_cost_day, 2)}`,
          fmtTotal: (s) => `₹ ${formatDec(s.total_normal_water_cost_day, 2)}`,
          fmtAvg: (s) => `₹ ${formatDec(s.normal_water_cost_day, 2)}`,
        },
      ],
    },
    drinking_water: {
      key: 'drinking_water',
      title: 'Drinking Water Consumption',
      subtitle: `Hostels Drinking Water • ${periodLabel}`,
      primaryVal: `${Math.round(summary.drinking_water_litres).toLocaleString('en-IN')} L`,
      secondaryVal: formatINR(summary.drinking_water_cost),
      meta: `${formatDec(summary.drinking_water_ltr_day, 2)} L/day • ₹${formatDec(summary.drinking_water_cost_day, 2)}/day`,
      accent: '#0369a1',
      bg: '#F4FBFF',
      border: '#BAE6FD',
      badgeBg: '#E0F2FE',
      badgeColor: '#0369a1',
      icon: <GlassWater size={18} color="#0369a1" />,
      items: [
        {
          key: 'drinking_water_litres',
          label: 'Drinking Water Consumption Litres Hostels',
          fmt: (m) => `${Math.round(m.drinking_water_litres).toLocaleString('en-IN')} L`,
          fmtTotal: (s) => `${Math.round(s.drinking_water_litres).toLocaleString('en-IN')} L`,
          fmtAvg: (s) => `${Math.round(s.avg_drinking_water_litres).toLocaleString('en-IN')} L`,
        },
        {
          key: 'drinking_water_cost',
          label: 'Drinking Water Consumption Cost Hostels',
          fmt: (m) => formatINR(m.drinking_water_cost),
          fmtTotal: (s) => formatINR(s.drinking_water_cost),
          fmtAvg: (s) => formatINR(s.avg_drinking_water_cost),
        },
        {
          key: 'students_dw',
          label: 'No of Staff + Students in Hostels',
          fmt: (m) => Math.round(m.occupants).toLocaleString('en-IN'),
          fmtTotal: (s) => Math.round(s.total_occupants).toLocaleString('en-IN'),
          fmtAvg: (s) => (s.occupants > 0 ? Math.round(s.occupants).toLocaleString('en-IN') : '—'),
        },
        {
          key: 'drinking_water_ltr_day',
          label: 'Drinking water Litres per student per day- Hostels',
          fmt: (m) => `${formatDec(m.drinking_water_ltr_day, 2)} L`,
          fmtTotal: (s) => `${formatDec(s.total_drinking_water_ltr_day, 2)} L`,
          fmtAvg: (s) => `${formatDec(s.drinking_water_ltr_day, 2)} L`,
        },
        {
          key: 'drinking_water_cost_day',
          label: 'Drinking Water cost Per student per day Hostels',
          fmt: (m) => `₹ ${formatDec(m.drinking_water_cost_day, 2)}`,
          fmtTotal: (s) => `₹ ${formatDec(s.total_drinking_water_cost_day, 2)}`,
          fmtAvg: (s) => `₹ ${formatDec(s.drinking_water_cost_day, 2)}`,
        },
      ],
    },
  };

  const activeSection = activeModalKey ? sections[activeModalKey] : null;

  return (
    <>
      {/* 3 Separate Clickable Cards under Budget: Power, Normal Water, Drinking Water */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '16px',
        width: '100%'
      }}>
        {[sections.power, sections.normal_water, sections.drinking_water].map((sec) => (
          <button
            key={sec.key}
            type="button"
            onClick={() => setActiveModalKey(sec.key)}
            style={{
              backgroundColor: sec.bg,
              borderRadius: '18px',
              border: `1px solid ${sec.border}`,
              borderTop: `4px solid ${sec.accent}`,
              boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
              padding: '18px 20px',
              cursor: 'pointer',
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px',
              transition: 'box-shadow 0.2s ease, transform 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 8px 22px rgba(20, 36, 92, 0.10)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 2px 10px rgba(20, 36, 92, 0.04)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: sec.badgeBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {sec.icon}
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#14245C' }}>{sec.title}</div>
                  <div style={{ fontSize: '11px', fontWeight: '600', color: sec.badgeColor }}>{sec.subtitle}</div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px', width: '100%' }}>
              <span style={{ fontSize: '24px', fontWeight: '800', color: '#14245C' }} className="currency-font">
                {sec.primaryVal}
              </span>
              <span style={{ fontSize: '15px', fontWeight: '800', color: sec.accent }} className="currency-font">
                {sec.secondaryVal}
              </span>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              paddingTop: '10px',
              borderTop: `1px solid ${sec.border}`,
              fontSize: '11.5px',
              fontWeight: '700',
              color: '#475569'
            }}>
              <span>{sec.meta}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: sec.accent, fontWeight: '800' }}>
                {isAllMonths ? 'Month-by-Month' : 'View'} <ArrowRight size={13} />
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Dedicated Modal per Card (Power | Normal Water | Drinking Water) */}
      {activeSection && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.7)',
          backdropFilter: 'blur(6px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '18px'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #E1E6F2',
            boxShadow: '0 20px 50px rgba(15, 23, 42, 0.25)',
            width: '96vw',
            maxWidth: '1480px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '16px 24px',
              backgroundColor: '#14245C',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}>
              <div>
                <div style={{ fontSize: '16px', fontWeight: '800' }}>
                  {activeSection.title}
                </div>
                <div style={{ fontSize: '12px', color: '#cbd5e1', marginTop: '2px' }}>
                  {isAllMonths ? `Month-by-Month Breakdown (${displayPeriods.length} months)` : `Single Month Breakdown • ${periodLabel}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalKey(null)}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '12px',
                  fontWeight: '700'
                }}
              >
                <X size={15} />
                Close
              </button>
            </div>

            {/* Modal Table (Only the selected section's rows) */}
            <div style={{ overflow: 'auto', padding: '20px 24px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                    <th style={{ padding: '12px 14px', minWidth: '290px', position: 'sticky', left: 0, backgroundColor: '#1e293b', zIndex: 5, fontSize: '13.5px' }}>
                      Parameter
                    </th>
                    {displayPeriods.map((p) => (
                      <th key={p.id} style={{ padding: '12px 14px', textAlign: 'right', minWidth: '135px', whiteSpace: 'nowrap', fontSize: '13.5px' }}>
                        {p.period_label}
                      </th>
                    ))}
                    {isAllMonths && (
                      <>
                        <th style={{ padding: '12px 14px', textAlign: 'right', minWidth: '140px', whiteSpace: 'nowrap', backgroundColor: '#14245C', color: '#F5A524', fontSize: '13.5px' }}>
                          Total
                        </th>
                        <th style={{ padding: '12px 14px', textAlign: 'right', minWidth: '140px', whiteSpace: 'nowrap', backgroundColor: '#0F6B3A', color: '#ffffff', fontSize: '13.5px' }}>
                          Avg
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {activeSection.items.map((item) => (
                    <tr key={item.key} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '12px 14px', fontWeight: '700', color: '#1e293b', position: 'sticky', left: 0, backgroundColor: '#ffffff', fontSize: '13.5px' }}>
                        {item.label}
                      </td>
                      {displayPeriods.map((p) => {
                        const m = getMetrics(isAllMonths ? (allCensusMap[String(p.id)] || {}) : census);
                        return (
                          <td key={p.id} style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', color: '#0f172a', fontSize: '14.5px', whiteSpace: 'nowrap' }} className="currency-font">
                            {item.fmt(m)}
                          </td>
                        );
                      })}
                      {isAllMonths && (
                        <>
                          <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C', backgroundColor: '#f8fafc', fontSize: '14.5px', whiteSpace: 'nowrap' }} className="currency-font">
                            {item.fmtTotal ? item.fmtTotal(summary) : '—'}
                          </td>
                          <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', color: '#0F6B3A', backgroundColor: '#F6FCF9', fontSize: '14.5px', whiteSpace: 'nowrap' }} className="currency-font">
                            {item.fmtAvg ? item.fmtAvg(summary) : '—'}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
