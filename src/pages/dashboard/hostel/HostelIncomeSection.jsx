import React, { useMemo } from 'react';
import { IndianRupee, CheckCircle2, Clock } from 'lucide-react';
import { formatINR } from '../../../utils/formatters';

const num = (value) => {
  if (value === undefined || value === null || value === '') return 0;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getIncomeVals = (record = {}) => {
  const demand = num(record.income_demand);
  const paid = num(record.income_paid);
  const unpaid = record.income_unpaid !== undefined && record.income_unpaid !== null && String(record.income_unpaid).trim() !== ''
    ? num(record.income_unpaid)
    : Math.max(0, demand - paid);
  return {
    demand,
    paid,
    unpaid,
    pct: demand > 0 ? Math.round((paid / demand) * 1000) / 10 : 0,
    unpaidPct: demand > 0 ? Math.round((unpaid / demand) * 1000) / 10 : 0
  };
};

export default function HostelIncomeSection({ allCensusMap = {} }) {
  const latestReport = useMemo(() => {
    return Object.entries(allCensusMap || {})
      .map(([periodId, record]) => ({
        ...getIncomeVals(record),
        periodId,
        asOfDate: record?.income_as_of_date ? String(record.income_as_of_date).slice(0, 10) : '',
        periodType: record?.income_period_type || ''
      }))
      .filter(report => report.asOfDate && (report.demand > 0 || report.paid > 0 || report.unpaid > 0))
      .sort((a, b) => b.asOfDate.localeCompare(a.asOfDate) || b.periodId.localeCompare(a.periodId))[0] || null;
  }, [allCensusMap]);

  const totals = latestReport || getIncomeVals();
  const periodTypeLabel = latestReport?.periodType === 'half_year'
    ? 'Every 6 months'
    : latestReport?.periodType === 'annual'
      ? 'Yearly'
      : '';
  const asOfDateLabel = useMemo(() => {
    if (!latestReport) return '';
    const date = new Date(`${latestReport.asOfDate}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? latestReport.asOfDate
      : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }, [latestReport]);

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '20px',
      border: '1px solid #E1E6F2',
      boxShadow: '0 4px 18px rgba(20, 36, 92, 0.04)',
      overflow: 'hidden',
      fontFamily: "'Plus Jakarta Sans', sans-serif"
    }}>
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
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0' }}>
              {latestReport
                ? `Latest report${periodTypeLabel ? ` · ${periodTypeLabel}` : ''} · As of ${asOfDateLabel}`
                : 'No yearly or 6-month income report has been entered'}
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #BFDBFE', backgroundColor: '#F8FAFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#1E40AF', textTransform: 'uppercase' }}>Demand</span>
              <IndianRupee size={16} color="#2563EB" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#14245C', marginTop: '6px' }} className="currency-font">
              {latestReport && totals.demand > 0 ? formatINR(totals.demand) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '3px', fontWeight: '600' }}>Latest reported fee demand</div>
          </div>

          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #A7F3D0', backgroundColor: '#F2FBF7' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Paid</span>
              <CheckCircle2 size={16} color="#059669" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#059669', marginTop: '6px' }} className="currency-font">
              {latestReport && totals.paid > 0 ? formatINR(totals.paid) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#047857', marginTop: '3px', fontWeight: '700' }}>
              {latestReport ? `${totals.pct}% collected` : 'Waiting for first report'}
            </div>
          </div>

          <div style={{ padding: '16px 18px', borderRadius: '14px', border: '1.5px solid #FECACA', backgroundColor: '#FFF9F9' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#B91C1C', textTransform: 'uppercase' }}>Unpaid</span>
              <Clock size={16} color="#DC2626" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: '800', color: '#DC2626', marginTop: '6px' }} className="currency-font">
              {latestReport && (totals.demand > 0 || totals.unpaid > 0) ? formatINR(totals.unpaid) : '—'}
            </div>
            <div style={{ fontSize: '11.5px', color: '#B91C1C', marginTop: '3px', fontWeight: '700' }}>
              {latestReport ? `${totals.unpaidPct}% pending balance` : 'Waiting for first report'}
            </div>
          </div>
        </div>

        {latestReport && totals.demand > 0 && (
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
      </div>
    </div>
  );
}
