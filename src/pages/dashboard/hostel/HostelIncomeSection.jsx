import React, { useMemo } from 'react';
import { IndianRupee, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
import { formatINR, formatIndianCompact } from '../../../utils/formatters';

const num = (v, fb = 0) => {
  if (v === undefined || v === null || v === '') return fb;
  const n = Number(v);
  return Number.isNaN(n) ? fb : n;
};

const getIncomeVals = (c = {}) => {
  const demand = num(c.income_demand, 0);
  const paid = num(c.income_paid, 0);
  const hasExplicitUnpaid = c.income_unpaid !== undefined && c.income_unpaid !== null && String(c.income_unpaid).trim() !== '';
  const unpaid = hasExplicitUnpaid ? num(c.income_unpaid, 0) : Math.max(0, demand - paid);
  return {
    demand,
    paid,
    unpaid,
    pct: demand > 0 ? Math.round((paid / demand) * 1000) / 10 : 0,
    unpaidPct: demand > 0 ? Math.round((unpaid / demand) * 1000) / 10 : 0
  };
};

export default function HostelIncomeSection({
  census = {},
  prevCensus = {},
  allCensusMap = {},
  periods = [],
  activePeriod = 'all',
  activePeriodLabel = '',
  onPeriodSelect = null
}) {
  const isAllMonths = activePeriod === 'all';

  const monthlySeries = useMemo(() => {
    return (periods || []).map((p) => {
      const rec = allCensusMap?.[String(p.id)] || {};
      const vals = getIncomeVals(rec);
      return {
        id: p.id,
        label: p.period_label || p.period_code,
        ...vals,
        hasData: vals.demand > 0 || vals.paid > 0 || vals.unpaid > 0
      };
    });
  }, [periods, allCensusMap]);

  const totals = useMemo(() => {
    if (!isAllMonths) return getIncomeVals(census);
    const demand = monthlySeries.reduce((s, r) => s + r.demand, 0);
    const paid = monthlySeries.reduce((s, r) => s + r.paid, 0);
    const unpaid = monthlySeries.reduce((s, r) => s + r.unpaid, 0);
    return {
      demand: Math.round(demand * 100) / 100,
      paid: Math.round(paid * 100) / 100,
      unpaid: Math.round(unpaid * 100) / 100,
      pct: demand > 0 ? Math.round((paid / demand) * 1000) / 10 : 0,
      unpaidPct: demand > 0 ? Math.round((unpaid / demand) * 1000) / 10 : 0
    };
  }, [isAllMonths, census, monthlySeries]);

  const prevVals = useMemo(() => getIncomeVals(prevCensus), [prevCensus]);
  const recordedMonths = monthlySeries.filter((m) => m.hasData);
  const barSeries = recordedMonths.length > 0 ? recordedMonths : monthlySeries.slice(-6);
  const maxBar = Math.max(1, ...barSeries.flatMap((m) => [m.demand, m.paid, m.unpaid]));

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '20px',
      border: '1px solid #E1E6F2',
      boxShadow: '0 4px 18px rgba(20, 36, 92, 0.04)',
      overflow: 'hidden',
      fontFamily: "'Plus Jakarta Sans', sans-serif"
    }}>
      {/* Section Header */}
      <div style={{
        padding: '18px 24px',
        backgroundColor: '#14245C',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <IndianRupee size={19} strokeWidth={2.5} />
          </div>
          <div>
            <h2 style={{ fontSize: '16.5px', fontWeight: '800', margin: 0 }}>
              Income &amp; Fee Collection
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Synced from Hostel Master Data &amp; Monthly Data Entry · {isAllMonths ? `All ${periods.length} Months` : activePeriodLabel}
            </p>
          </div>
        </div>

        <span style={{
          fontSize: '12px',
          fontWeight: '800',
          padding: '5px 13px',
          borderRadius: '9999px',
          backgroundColor: totals.pct >= 80 ? '#10B981' : '#F5A524',
          color: totals.pct >= 80 ? '#ffffff' : '#14245C'
        }}>
          Collection Rate: {totals.pct}%
        </span>
      </div>

      <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* 3 KPI Summary Cards (Demand / Paid / Unpaid) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #BFDBFE', backgroundColor: '#F8FAFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#1E40AF', textTransform: 'uppercase' }}>Demand</span>
              <IndianRupee size={16} color="#2563EB" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#14245C', marginTop: '6px' }} className="currency-font">
              {totals.demand > 0 ? formatINR(totals.demand) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px', fontWeight: '600' }}>
              Total hostel fee demand
            </div>
          </div>

          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #A7F3D0', backgroundColor: '#F2FBF7' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Paid</span>
              <CheckCircle2 size={16} color="#059669" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#059669', marginTop: '6px' }} className="currency-font">
              {totals.paid > 0 ? formatINR(totals.paid) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#047857', marginTop: '3px', fontWeight: '700' }}>
              {totals.pct}% collected
            </div>
          </div>

          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #FECACA', backgroundColor: '#FFF9F9' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#B91C1C', textTransform: 'uppercase' }}>Unpaid</span>
              <Clock size={16} color="#DC2626" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#DC2626', marginTop: '6px' }} className="currency-font">
              {(totals.demand > 0 || totals.unpaid > 0) ? formatINR(totals.unpaid) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#B91C1C', marginTop: '3px', fontWeight: '700' }}>
              {totals.unpaidPct}% pending balance
            </div>
          </div>
        </div>

        {/* Collection Progress Bar */}
        {totals.demand > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '700', color: '#475569' }}>
              <span>Collection vs Pending Progress</span>
              <span>
                <span style={{ color: '#059669' }}>Paid {totals.pct}%</span>
                {' · '}
                <span style={{ color: '#DC2626' }}>Unpaid {totals.unpaidPct}%</span>
              </span>
            </div>
            <div style={{ width: '100%', height: '10px', borderRadius: '9999px', backgroundColor: '#F1F5F9', overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${Math.min(100, totals.pct)}%`, backgroundColor: '#10B981', transition: 'width 0.3s ease' }} />
              <div style={{ width: `${Math.min(100 - Math.min(100, totals.pct), totals.unpaidPct)}%`, backgroundColor: '#EF4444', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        )}

        {/* Monthly Demand vs Paid vs Unpaid Comparison Chart (when multiple months exist with data) */}
        {barSeries.length > 0 && (
          <div style={{ border: '1px solid #EDF0F8', borderRadius: '14px', padding: '14px 16px', backgroundColor: '#FAFBFD' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <TrendingUp size={15} color="#14245C" />
                <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
                  Monthly Income &amp; Fee Collection Comparison
                </span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', fontSize: '11.5px', fontWeight: '700' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563EB' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#2563EB' }} /> Demand
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#059669' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#059669' }} /> Paid
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#DC2626' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: '#DC2626' }} /> Unpaid
                </span>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', minHeight: '115px', paddingTop: '18px', minWidth: `${Math.max(420, barSeries.length * 64)}px` }}>
                {barSeries.map((m) => {
                  const isSel = !isAllMonths && String(m.id) === String(activePeriod);
                  const dH = Math.round((m.demand / maxBar) * 82);
                  const pH = Math.round((m.paid / maxBar) * 82);
                  const uH = Math.round((m.unpaid / maxBar) * 82);
                  return (
                    <div
                      key={m.id}
                      onClick={() => onPeriodSelect?.(String(m.id))}
                      title={`${m.label}\nDemand: ${formatINR(m.demand)}\nPaid: ${formatINR(m.paid)} (${m.pct}%)\nUnpaid: ${formatINR(m.unpaid)}`}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: onPeriodSelect ? 'pointer' : 'default',
                        padding: '4px',
                        borderRadius: '8px',
                        backgroundColor: isSel ? '#EEF2FF' : 'transparent'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '86px' }}>
                        <div style={{ width: '11px', height: `${Math.max(m.demand > 0 ? 4 : 2, dH)}px`, backgroundColor: '#2563EB', borderRadius: '3px 3px 0 0' }} />
                        <div style={{ width: '11px', height: `${Math.max(m.paid > 0 ? 4 : 2, pH)}px`, backgroundColor: '#10B981', borderRadius: '3px 3px 0 0' }} />
                        <div style={{ width: '11px', height: `${Math.max(m.unpaid > 0 ? 4 : 2, uH)}px`, backgroundColor: '#EF4444', borderRadius: '3px 3px 0 0' }} />
                      </div>
                      <div style={{ fontSize: '10.5px', fontWeight: isSel ? '800' : '600', color: isSel ? '#14245C' : '#64748b', whiteSpace: 'nowrap' }}>
                        {m.label}
                      </div>
                      {m.demand > 0 && (
                        <div style={{ fontSize: '9.5px', fontWeight: '700', color: '#059669' }}>
                          {formatIndianCompact(m.paid)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Stacked 3-Row Table: Demand / Paid / Unpaid */}
        <div style={{ border: '1px solid #E2E8F0', borderRadius: '14px', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            {isAllMonths ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '720px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{ padding: '10px 14px', textAlign: 'left', minWidth: '150px' }}>Income &amp; Fee Collection</th>
                    {monthlySeries.map((m) => (
                      <th
                        key={m.id}
                        onClick={() => onPeriodSelect?.(String(m.id))}
                        style={{ padding: '10px 10px', textAlign: 'right', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {m.label}
                      </th>
                    ))}
                    <th style={{ padding: '10px 14px', textAlign: 'right', color: '#F5A524' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { key: 'demand', label: 'Demand', color: '#1D4ED8', bg: '#ffffff' },
                    { key: 'paid', label: 'Paid', color: '#059669', bg: '#FAFDFB' },
                    { key: 'unpaid', label: 'Unpaid', color: '#DC2626', bg: '#FFF9F9' }
                  ].map((row) => (
                    <tr key={row.key} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: row.bg }}>
                      <td style={{ padding: '10px 14px', fontWeight: '800', color: row.color }}>{row.label}</td>
                      {monthlySeries.map((m) => (
                        <td key={m.id} style={{ padding: '10px 10px', textAlign: 'right', fontWeight: '700', color: m[row.key] > 0 ? '#0f172a' : '#94a3b8' }} className="currency-font">
                          {m[row.key] > 0 ? formatINR(m[row.key]) : '—'}
                        </td>
                      ))}
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '800', color: row.color }} className="currency-font">
                        {formatINR(totals[row.key])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left' }}>Income &amp; Fee Collection</th>
                    <th style={{ padding: '10px 16px', textAlign: 'right' }}>{activePeriodLabel || 'Active Month'}</th>
                    <th style={{ padding: '10px 16px', textAlign: 'right' }}>Share / Status</th>
                    <th style={{ padding: '10px 16px', textAlign: 'right' }}>Prev Month</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '11px 16px', fontWeight: '800', color: '#1D4ED8' }}>Demand</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontWeight: '800', color: '#14245C' }} className="currency-font">
                      {formatINR(totals.demand)}
                    </td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: '#64748b', fontWeight: '600' }}>100% Billed</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: '#64748b' }} className="currency-font">
                      {prevVals.demand > 0 ? formatINR(prevVals.demand) : '—'}
                    </td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#FAFDFB' }}>
                    <td style={{ padding: '11px 16px', fontWeight: '800', color: '#059669' }}>Paid</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontWeight: '800', color: '#059669' }} className="currency-font">
                      {formatINR(totals.paid)}
                    </td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: '#059669', fontWeight: '700' }}>{totals.pct}% Collected</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: '#64748b' }} className="currency-font">
                      {prevVals.paid > 0 ? formatINR(prevVals.paid) : '—'}
                    </td>
                  </tr>
                  <tr style={{ backgroundColor: totals.unpaid > 0 ? '#FFF9F9' : '#ffffff' }}>
                    <td style={{ padding: '11px 16px', fontWeight: '800', color: '#DC2626' }}>Unpaid</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontWeight: '800', color: totals.unpaid > 0 ? '#DC2626' : '#64748b' }} className="currency-font">
                      {formatINR(totals.unpaid)}
                    </td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: totals.unpaid > 0 ? '#DC2626' : '#64748b', fontWeight: '700' }}>{totals.unpaidPct}% Pending</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', color: '#64748b' }} className="currency-font">
                      {(prevVals.demand > 0 || prevVals.unpaid > 0) ? formatINR(prevVals.unpaid) : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
