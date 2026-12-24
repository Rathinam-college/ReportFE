import React, { useState } from 'react';

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function getSmoothPath(pts, getX, getY) {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${getX(0)} ${getY(pts[0].val)}`;
  let d = `M ${getX(0).toFixed(1)} ${getY(pts[0].val).toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const x0 = getX(i);
    const y0 = getY(pts[i].val);
    const x1 = getX(i + 1);
    const y1 = getY(pts[i + 1].val);
    const mx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${mx} ${y0.toFixed(1)}, ${mx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

export function ObservationDashboardPanel({ data, viewMode = 'graph' }) {
  const rows = data?.rows || [];
  const totals = data?.totals || { total_complaints: 0, finished: 0, open: 0, closure_rate: 100 };
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (rows.length === 0) {
    return (
      <div style={{ padding: '34px', textAlign: 'center', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1.5px dashed #CBD5E1', color: '#64748B', fontSize: '13px', fontWeight: '600' }}>
        No Observation records yet. Open Data Entry → Observation to add monthly records.
      </div>
    );
  }

  if (viewMode === 'month') {
    return (
      <div style={{ borderRadius: '14px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F3F5FA', borderBottom: '1.5px solid #E1E6F2', color: '#14245C' }}>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800' }}>S.No</th>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800' }}>Month</th>
                <th style={{ padding: '11px 14px', textAlign: 'right', fontWeight: '800' }}>Total Complaints</th>
                <th style={{ padding: '11px 14px', textAlign: 'right', fontWeight: '800' }}>Finished</th>
                <th style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '800' }}>Open</th>
                <th style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '800' }}>Closure %</th>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800' }}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id || r.period_label} style={{ borderBottom: '1px solid #EEF2F8' }}>
                  <td style={{ padding: '10px 14px', color: '#64748B', fontWeight: '700' }}>{i + 1}</td>
                  <td style={{ padding: '10px 14px', color: '#14245C', fontWeight: '800' }}>{r.period_label}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '700', color: '#14245C' }}>{r.total_complaints}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: '700', color: '#0F6B3A' }}>{r.finished}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                    <span style={{
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      fontSize: '11.5px',
                      fontWeight: '800',
                      backgroundColor: r.open > 0 ? '#FEF3C7' : '#DCFCE7',
                      color: r.open > 0 ? '#92400E' : '#166534'
                    }}>
                      {r.open}
                    </span>
                  </td>
                  <td style={{ padding: '10px 14px', textAlign: 'center', fontWeight: '800', color: r.open > 0 ? '#D97706' : '#0F6B3A' }}>
                    {Number(r.closure_rate).toFixed(1)}%
                  </td>
                  <td style={{ padding: '10px 14px', color: '#475569', fontSize: '12.5px' }}>{r.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Graph view: Smooth Trajectory + Summary Pulse Card
  const width = 580;
  const height = 294;
  const padL = 50;
  const padR = 28;
  const padT = 36;
  const padB = 62;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baselineY = padT + plotH;

  const rawMax = Math.max(...rows.map((r) => Math.max(num(r.total_complaints), num(r.finished))), 10);
  const step = rawMax <= 10 ? 2 : rawMax <= 50 ? 10 : rawMax <= 120 ? 20 : 50;
  const maxY = Math.ceil(rawMax / step) * step;
  const yTicks = [];
  for (let t = 0; t <= maxY; t += step) yTicks.push(t);

  const getX = (idx) => (rows.length <= 1 ? padL + plotW / 2 : padL + (idx / (rows.length - 1)) * plotW);
  const getY = (val) => padT + ((maxY - Math.max(0, Math.min(maxY, num(val)))) / maxY) * plotH;

  const totalPts = rows.map((r) => ({ val: num(r.total_complaints), label: r.period_label }));
  const finPts = rows.map((r) => ({ val: num(r.finished), label: r.period_label }));
  const totalPath = getSmoothPath(totalPts, getX, getY);
  const finPath = getSmoothPath(finPts, getX, getY);
  const areaD = rows.length > 1
    ? `${totalPath} L ${getX(rows.length - 1).toFixed(1)} ${baselineY.toFixed(1)} L ${getX(0).toFixed(1)} ${baselineY.toFixed(1)} Z`
    : '';

  const activeIdx = hoveredIdx !== null ? hoveredIdx : rows.length - 1;
  const activeRow = rows[activeIdx] || rows[rows.length - 1];
  const openItems = rows.filter((r) => num(r.open) > 0 || (r.notes && r.notes.trim().length > 0));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px', alignItems: 'stretch' }}>
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
            Kitchen &amp; Food Court Complaints vs Finished
          </div>
          <div style={{ display: 'flex', gap: '12px', fontSize: '11px', fontWeight: '800' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#14245C' }}>
              <span style={{ width: '10px', height: '3px', borderRadius: '99px', backgroundColor: '#14245C' }} /> Complaints Raised
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#18A058' }}>
              <span style={{ width: '10px', height: '3px', borderRadius: '99px', backgroundColor: '#18A058' }} /> Finished
            </span>
          </div>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', minWidth: '420px', height: 'auto', display: 'block' }}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="obsTotalGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14245C" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#14245C" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((t) => {
              const y = getY(t);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EEF2F8" strokeWidth="1" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#64748B" fontFamily="'Plus Jakarta Sans', sans-serif">
                    {t}
                  </text>
                </g>
              );
            })}

            <line x1={padL} y1={baselineY} x2={width - padR} y2={baselineY} stroke="#CBD5E1" strokeWidth="1.2" />

            {rows.map((r, idx) => {
              const x = getX(idx);
              const isAct = idx === activeIdx;
              return (
                <g key={r.id || r.period_label} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredIdx(idx)}>
                  <line x1={x} y1={padT} x2={x} y2={baselineY} stroke={isAct ? '#14245C' : '#F1F5F9'} strokeDasharray={isAct ? '3 3' : 'none'} strokeOpacity={isAct ? 0.35 : 1} strokeWidth="1.2" />
                  <text x={x} y={baselineY + 18} textAnchor="middle" fontSize="11" fontWeight={isAct ? '900' : '700'} fill={isAct ? '#14245C' : '#475569'} fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.period_label}
                  </text>
                  <text x={x} y={baselineY + 32} textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#14245C" fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.total_complaints} raised
                  </text>
                  <text x={x} y={baselineY + 44} textAnchor="middle" fontSize="9.2" fontWeight="800" fill={r.open > 0 ? '#D97706' : '#0F6B3A'} fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.finished} done
                  </text>
                </g>
              );
            })}

            {areaD && <path d={areaD} fill="url(#obsTotalGrad)" />}
            {rows.length > 1 && (
              <>
                <path d={totalPath} fill="none" stroke="#14245C" strokeWidth="2.8" strokeLinecap="round" />
                <path d={finPath} fill="none" stroke="#18A058" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" />
              </>
            )}

            {rows.map((r, idx) => {
              const cx = getX(idx);
              const cyT = getY(r.total_complaints);
              const isAct = idx === activeIdx;
              return (
                <g key={`pt-${idx}`} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredIdx(idx)}>
                  <circle cx={cx} cy={cyT} r={isAct ? 5.5 : 4} fill={isAct ? '#14245C' : '#ffffff'} stroke="#14245C" strokeWidth="2.5" />
                  <rect x={cx - 22} y={cyT - 25} width="44" height="18" rx="9" fill={isAct ? '#14245C' : '#ffffff'} stroke={r.open > 0 ? '#D97706' : '#14245C'} strokeWidth="1.4" />
                  <text x={cx} y={cyT - 12.5} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={isAct ? '#ffffff' : r.open > 0 ? '#B45309' : '#14245C'} fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.finished}/{r.total_complaints}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right Summary Pulse Card */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
            Observation Closure Summary
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
            Hover a month on the chart to inspect complaint count
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748B' }}>Total</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#14245C' }}>{totals.total_complaints}</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#166534' }}>Finished</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#0F6B3A' }}>{totals.finished}</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: totals.open > 0 ? '#FFFBEB' : '#F0FDF4', border: `1px solid ${totals.open > 0 ? '#FDE68A' : '#BBF7D0'}` }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: totals.open > 0 ? '#92400E' : '#166534' }}>Open</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: totals.open > 0 ? '#D97706' : '#0F6B3A' }}>{totals.open}</div>
          </div>
        </div>

        <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FAFBFF', border: '1px solid #E1E6F2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>
              {activeRow.period_label} Snapshot
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: '600', marginTop: '2px' }}>
              {activeRow.finished} finished out of {activeRow.total_complaints} total
            </div>
          </div>
          <span style={{ padding: '4px 10px', borderRadius: '9999px', fontSize: '12px', fontWeight: '800', backgroundColor: activeRow.open > 0 ? '#FEF3C7' : '#DCFCE7', color: activeRow.open > 0 ? '#92400E' : '#166534' }}>
            {Number(activeRow.closure_rate).toFixed(1)}% closed
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#475569' }}>Overall Closure Rate: {Number(totals.closure_rate).toFixed(1)}%</div>
          <div style={{ height: '8px', borderRadius: '999px', backgroundColor: '#E2E8F0', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(100, num(totals.closure_rate))}%`, height: '100%', backgroundColor: '#18A058', borderRadius: '999px' }} />
          </div>
        </div>

        {openItems.length > 0 && (
          <div style={{ fontSize: '12px', color: '#475569', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontWeight: '800', color: '#92400E' }}>Open / Highlighted Notes</div>
            {openItems.map((item) => (
              <div key={item.period_label}>
                <strong>{item.period_label}:</strong> {item.open > 0 ? `(${item.open} open) ` : ''}{item.notes || 'Pending closure'}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function RcaDashboardPanel({ data, viewMode = 'graph' }) {
  const rows = data?.rows || [];
  const totals = data?.totals || { total_complaints: 0, peak_month: '—', peak_count: 0 };
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (rows.length === 0) {
    return (
      <div style={{ padding: '34px', textAlign: 'center', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1.5px dashed #CBD5E1', color: '#64748B', fontSize: '13px', fontWeight: '600' }}>
        No RCA Report records yet. Open Data Entry → RCA Report to add monthly records.
      </div>
    );
  }

  if (viewMode === 'month') {
    return (
      <div style={{ borderRadius: '14px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F3F5FA', borderBottom: '1.5px solid #E1E6F2', color: '#14245C' }}>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800', width: '64px' }}>S.No</th>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800', width: '140px' }}>Month</th>
                <th style={{ padding: '11px 14px', textAlign: 'center', fontWeight: '800', width: '160px' }}>Food Complaints (RCA)</th>
                <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800' }}>Incident Details / RCA Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id || r.period_label} style={{ borderBottom: '1px solid #EEF2F8' }}>
                  <td style={{ padding: '10px 14px', color: '#64748B', fontWeight: '700' }}>{i + 1}</td>
                  <td style={{ padding: '10px 14px', color: '#14245C', fontWeight: '800' }}>{r.period_label}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                    <span style={{
                      padding: '3px 12px',
                      borderRadius: '9999px',
                      fontSize: '12px',
                      fontWeight: '800',
                      backgroundColor: r.food_complaints > 0 ? '#FEE2E2' : '#DCFCE7',
                      color: r.food_complaints > 0 ? '#991B1B' : '#166534'
                    }}>
                      {r.food_complaints}
                    </span>
                  </td>
                  <td style={{ padding: '10px 14px', color: '#475569', fontSize: '12.5px' }}>{r.notes || 'No incidents reported'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const width = 580;
  const height = 278;
  const padL = 42;
  const padR = 24;
  const padT = 36;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baselineY = padT + plotH;

  const rawMax = Math.max(...rows.map((r) => num(r.food_complaints)), 3);
  const maxY = Math.max(4, Math.ceil(rawMax) + 1);
  const yTicks = [];
  for (let t = 0; t <= maxY; t += 1) yTicks.push(t);

  const getX = (idx) => (rows.length <= 1 ? padL + plotW / 2 : padL + (idx / (rows.length - 1)) * plotW);
  const getY = (val) => padT + ((maxY - Math.max(0, Math.min(maxY, num(val)))) / maxY) * plotH;

  const pts = rows.map((r) => ({ val: num(r.food_complaints), label: r.period_label }));
  const linePath = getSmoothPath(pts, getX, getY);
  const areaD = rows.length > 1
    ? `${linePath} L ${getX(rows.length - 1).toFixed(1)} ${baselineY.toFixed(1)} L ${getX(0).toFixed(1)} ${baselineY.toFixed(1)} Z`
    : '';

  const activeIdx = hoveredIdx !== null ? hoveredIdx : rows.length - 1;
  const activeRow = rows[activeIdx] || rows[rows.length - 1];
  const zeroMonths = rows.filter((r) => num(r.food_complaints) === 0).length;
  const notedRows = rows.filter((r) => r.notes && r.notes.trim().length > 0);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px', alignItems: 'stretch' }}>
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', color: '#475569' }}>
            Monthly Food Complaints Requiring RCA
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: '800', color: '#DC2626' }}>
            <span style={{ width: '10px', height: '3px', borderRadius: '99px', backgroundColor: '#DC2626' }} /> RCA Incidents
          </span>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            style={{ width: '100%', minWidth: '420px', height: 'auto', display: 'block' }}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="rcaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DC2626" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#DC2626" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((t) => {
              const y = getY(t);
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EEF2F8" strokeWidth="1" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fontWeight="700" fill="#64748B" fontFamily="'Plus Jakarta Sans', sans-serif">
                    {t}
                  </text>
                </g>
              );
            })}

            <line x1={padL} y1={baselineY} x2={width - padR} y2={baselineY} stroke="#CBD5E1" strokeWidth="1.2" />

            {rows.map((r, idx) => {
              const x = getX(idx);
              const isAct = idx === activeIdx;
              return (
                <g key={r.id || r.period_label} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredIdx(idx)}>
                  <line x1={x} y1={padT} x2={x} y2={baselineY} stroke={isAct ? '#DC2626' : '#F1F5F9'} strokeDasharray={isAct ? '3 3' : 'none'} strokeOpacity={isAct ? 0.35 : 1} strokeWidth="1.2" />
                  <text x={x} y={baselineY + 20} textAnchor="middle" fontSize="11.5" fontWeight={isAct ? '900' : '700'} fill={isAct ? '#14245C' : '#475569'} fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.period_label}
                  </text>
                </g>
              );
            })}

            {areaD && <path d={areaD} fill="url(#rcaGrad)" />}
            {rows.length > 1 && <path d={linePath} fill="none" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" />}

            {rows.map((r, idx) => {
              const cx = getX(idx);
              const cy = getY(r.food_complaints);
              const isAct = idx === activeIdx;
              return (
                <g key={`rca-pt-${idx}`} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredIdx(idx)}>
                  <circle cx={cx} cy={cy} r={isAct ? 5.5 : 4} fill={isAct ? '#DC2626' : '#ffffff'} stroke="#DC2626" strokeWidth="2.5" />
                  <rect x={cx - 15} y={cy - 25} width="30" height="18" rx="9" fill={isAct ? '#DC2626' : '#ffffff'} stroke="#DC2626" strokeWidth="1.4" />
                  <text x={cx} y={cy - 12.5} textAnchor="middle" fontSize="10" fontWeight="800" fill={isAct ? '#ffffff' : '#DC2626'} fontFamily="'Plus Jakarta Sans', sans-serif">
                    {r.food_complaints}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right RCA Summary Card */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
            RCA Incident Summary
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: '500', marginTop: '2px' }}>
            Hover a month on the chart to inspect documented incidents
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#991B1B' }}>Total RCAs</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#DC2626' }}>{totals.total_complaints}</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#92400E' }}>Peak Month</div>
            <div style={{ fontSize: '16px', fontWeight: '900', color: '#B45309' }}>{totals.peak_month || '—'} ({totals.peak_count})</div>
          </div>
          <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: '#166534' }}>Zero-RCA Mo.</div>
            <div style={{ fontSize: '20px', fontWeight: '900', color: '#0F6B3A' }}>{zeroMonths}</div>
          </div>
        </div>

        <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FAFBFF', border: '1px solid #E1E6F2' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
            {activeRow.period_label}: {activeRow.food_complaints} incident{activeRow.food_complaints === 1 ? '' : 's'}
          </div>
          <div style={{ fontSize: '12px', color: '#475569' }}>
            {activeRow.notes || 'No food complaint RCA incidents recorded for this month.'}
          </div>
        </div>

        {notedRows.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '115px', overflowY: 'auto' }}>
            <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#475569' }}>Documented RCA Log</div>
            {notedRows.map((item) => (
              <div key={item.period_label} style={{ fontSize: '12px', color: '#334155', padding: '6px 10px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <strong style={{ color: '#DC2626' }}>{item.period_label} ({item.food_complaints}):</strong> {item.notes}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
