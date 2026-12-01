import React from 'react';
import { MessageSquare } from 'lucide-react';

function formatRemarkKey(key) {
  return String(key || '')
    .replace(/^remark_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Extracts general `remarks` and per-parameter `custom_metrics.remark_*` entries
 * from a `{ [periodId]: record }` map for the active period (or all periods).
 */
export function extractPeriodRecordRemarks(recordMap = {}, periods = [], activePeriod = 'all', prefix = '') {
  const out = [];
  const isAll = !activePeriod || activePeriod === 'all';
  const targetPeriods = isAll
    ? (periods || [])
    : (periods || []).filter((p) => String(p.id) === String(activePeriod));

  const seenPeriodIds = new Set();
  const pushFromRecord = (rec, periodLabel) => {
    if (!rec || typeof rec !== 'object') return;
    const general = String(rec.remarks || '').trim();
    if (general) {
      out.push({
        label: prefix ? `${prefix} — General Remarks` : 'General Remarks',
        text: general,
        period: isAll ? periodLabel : ''
      });
    }
    const cm = rec.custom_metrics && typeof rec.custom_metrics === 'object' ? rec.custom_metrics : {};
    Object.keys(cm).forEach((k) => {
      if (!k.startsWith('remark_')) return;
      const val = String(cm[k] || '').trim();
      if (!val) return;
      out.push({
        label: prefix ? `${prefix} — ${formatRemarkKey(k)}` : formatRemarkKey(k),
        text: val,
        period: isAll ? periodLabel : ''
      });
    });
  };

  targetPeriods.forEach((p) => {
    const pid = String(p.id);
    seenPeriodIds.add(pid);
    pushFromRecord(recordMap[pid] || recordMap[p.id], p.period_label || p.period_code || pid);
  });

  if (!isAll && !seenPeriodIds.has(String(activePeriod))) {
    pushFromRecord(recordMap[String(activePeriod)] || recordMap[activePeriod], '');
  }

  return out;
}

export default function DashboardRemarksBanner({
  title = 'Operational Remarks & Notes',
  remarks = []
}) {
  const validRemarks = (remarks || []).filter((r) => r && String(r.text || '').trim() !== '');
  if (validRemarks.length === 0) return null;

  return (
    <div
      style={{
        backgroundColor: '#FFFDF5',
        borderRadius: '16px',
        border: '1.5px solid #F5D08A',
        padding: '16px 20px',
        boxShadow: '0 2px 10px rgba(245, 165, 36, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              backgroundColor: '#FFF1DD',
              color: '#8A4A00',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <MessageSquare size={15} />
          </span>
          <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
            {title}
          </h3>
        </div>
        <span
          style={{
            fontSize: '11px',
            fontWeight: '800',
            padding: '3px 10px',
            borderRadius: '9999px',
            backgroundColor: '#FFF1DD',
            color: '#8A4A00'
          }}
        >
          {validRemarks.length} {validRemarks.length === 1 ? 'Remark' : 'Remarks'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
        {validRemarks.map((item, idx) => (
          <div
            key={idx}
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #F3E3C2',
              borderRadius: '10px',
              padding: '9px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#8A4A00' }}>
                {item.label}
              </span>
              {item.period && (
                <span style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748b', backgroundColor: '#F3F5FA', padding: '1px 7px', borderRadius: '9999px' }}>
                  {item.period}
                </span>
              )}
            </div>
            <div style={{ fontSize: '12.5px', color: '#10183A', fontWeight: '600', lineHeight: 1.4 }}>
              {item.text}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
