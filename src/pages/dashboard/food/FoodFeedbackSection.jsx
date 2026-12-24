import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp, FileText,
  Table2, Lock, ChevronLeft, ChevronRight, Star, ClipboardCheck, ShieldAlert
} from 'lucide-react';
import { ObservationDashboardPanel, RcaDashboardPanel } from './FoodObservationRcaPanels';

const SLIDES = [
  { id: 'feedback', label: 'Feedback', title: 'Food Feedback Summary & Month-by-Month Trend', Icon: Star },
  { id: 'observation', label: 'Observation', title: 'Kitchen & Food Court Observation Trend', Icon: ClipboardCheck },
  { id: 'rca', label: 'RCA Report', title: 'Food Complaint RCA Report Trend', Icon: ShieldAlert }
];

const MEAL_SERIES = [
  { key: 'Overall', label: 'Overall Avg', color: '#14245C', width: 3.2 },
  { key: 'Breakfast', label: 'Breakfast', color: '#F5A524', width: 2.2 },
  { key: 'Lunch', label: 'Lunch', color: '#0FA3A3', width: 2.2 },
  { key: 'Snacks', label: 'Snacks', color: '#7A4DE0', width: 2.2 },
  { key: 'Dinner', label: 'Dinner', color: '#18A058', width: 2.2 }
];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmtInt = (v) => Math.round(num(v)).toLocaleString('en-IN');

const fmtScoreCell = (v) => {
  const n = num(v);
  if (n === 0) return '—';
  return n.toFixed(2);
};

const MEAL_BARS = MEAL_SERIES.filter((s) => s.key !== 'Overall');

const getSeriesVal = (pt, key) => {
  if (!pt) return 0;
  if (key === 'Overall') return num(pt.overall_avg);
  return num(pt.by_meal?.[key]?.avg_score);
};

const getSmoothSplinePath = (pts, getX, getY) => {
  if (!pts || pts.length === 0) return '';
  if (pts.length === 1) return `M ${getX(pts[0].idx).toFixed(1)} ${getY(pts[0].val).toFixed(1)}`;
  let d = `M ${getX(pts[0].idx).toFixed(1)} ${getY(pts[0].val).toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const x0 = getX(pts[i - 1].idx);
    const y0 = getY(pts[i - 1].val);
    const x1 = getX(pts[i].idx);
    const y1 = getY(pts[i].val);
    const cx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
};

function ScoreRadialGauge({ score = 0, maxScore = 5 }) {
  const size = 86;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const ratio = Math.max(0, Math.min(1, num(score) / maxScore));
  const offset = circ * (1 - ratio);
  const pct = Math.round(ratio * 100);
  const ringColor = num(score) >= 3.8 ? '#18A058' : num(score) >= 3.5 ? '#0FA3A3' : '#F5A524';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }} role="img" aria-label={`Overall rating ${num(score).toFixed(2)} out of ${maxScore}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EDF6" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={ringColor}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 0.35s ease' }}
      />
      <text x={size / 2} y={size / 2 - 1} textAnchor="middle" fontSize="16" fontWeight="900" fill="#14245C" fontFamily="'Plus Jakarta Sans', sans-serif">
        {num(score) > 0 ? num(score).toFixed(2) : '—'}
      </text>
      <text x={size / 2} y={size / 2 + 13} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#64748B" fontFamily="'Plus Jakarta Sans', sans-serif">
        {num(score) > 0 ? `${pct}% / 5★` : 'No score'}
      </text>
    </svg>
  );
}

function NeatTrajectoryPanel({
  trend = [],
  activeMetric = 'Overall',
  onSelectMetric,
  activeFocusPid,
  onSelectPeriod
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const ser = MEAL_SERIES.find((s) => s.key === activeMetric) || MEAL_SERIES[0];
  const rawPts = trend.map((pt, idx) => ({ idx, pt, val: getSeriesVal(pt, ser.key) }));
  const validPts = rawPts.filter((p) => p.val > 0);

  const minY = 1;
  const maxY = 5;
  const spanY = maxY - minY;

  const width = 560;
  const height = 278;
  const padL = 42;
  const padR = 46;
  const padT = 36;
  const padB = 56;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baselineY = padT + plotH;

  const getX = (idx) => {
    if (trend.length <= 1) return padL + plotW / 2;
    return padL + (idx / (trend.length - 1)) * plotW;
  };
  const getY = (val) => {
    const clamped = Math.max(minY, Math.min(maxY, num(val)));
    return padT + ((maxY - clamped) / spanY) * plotH;
  };

  const yTicks = [1, 2, 3, 4, 5];

  const gradId = `neatArea_${ser.key}`;
  const pathD = getSmoothSplinePath(validPts, getX, getY);
  const areaD = validPts.length > 1
    ? `${pathD} L ${getX(validPts[validPts.length - 1].idx).toFixed(1)} ${baselineY.toFixed(1)} L ${getX(validPts[0].idx).toFixed(1)} ${baselineY.toFixed(1)} Z`
    : '';

  const targetY = 3.5 >= minY && 3.5 <= maxY ? getY(3.5) : null;
  const activeHoverPt = hoveredIdx !== null ? trend[hoveredIdx] : null;
  const hoverVal = activeHoverPt ? getSeriesVal(activeHoverPt, ser.key) : 0;

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '14px',
      border: '1px solid #E1E6F2',
      padding: '16px 18px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '6px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
          {MEAL_SERIES.map((s) => {
            const on = activeMetric === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => onSelectMetric?.(s.key)}
                style={{
                  padding: '4px 9px',
                  borderRadius: '9999px',
                  border: `1.5px solid ${on ? s.color : '#DCE3EF'}`,
                  backgroundColor: on ? s.color : '#F8FAFC',
                  color: on ? '#ffffff' : '#475569',
                  fontSize: '11px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: on ? '#ffffff' : s.color }} />
                <span>{s.key === 'Overall' ? 'Overall' : s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', minWidth: '420px', height: 'auto', display: 'block' }}
          role="img"
          aria-label={`${ser.label} smooth rating trajectory`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ser.color} stopOpacity="0.24" />
              <stop offset="100%" stopColor={ser.color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Y gridlines */}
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

          {/* 3.5 Target Benchmark Line */}
          {targetY !== null && (
            <g>
              <line x1={padL} y1={targetY} x2={width - padR} y2={targetY} stroke="#F5A524" strokeDasharray="4 4" strokeWidth="1.4" strokeOpacity="0.85" />
              <text x={width - padR + 4} y={targetY + 3.5} textAnchor="start" fontSize="9.5" fontWeight="800" fill="#D97706" fontFamily="'Plus Jakarta Sans', sans-serif">
                3.5★
              </text>
            </g>
          )}

          {/* Baseline */}
          <line x1={padL} y1={baselineY} x2={width - padR} y2={baselineY} stroke="#CBD5E1" strokeWidth="1.2" />

          {/* Hover vertical guide & X-axis labels */}
          {trend.map((pt, idx) => {
            const x = getX(idx);
            const isFocus = String(pt.period_id) === String(activeFocusPid);
            const isHovered = hoveredIdx === idx;
            const prevPt = idx > 0 ? trend[idx - 1] : null;
            const curV = getSeriesVal(pt, ser.key);
            const prevV = prevPt ? getSeriesVal(prevPt, ser.key) : 0;
            const diff = curV > 0 && prevV > 0 ? (curV - prevV) : null;
            const diffStr = diff === null
              ? (pt.total_persons ? `${fmtInt(pt.total_persons)} resp.` : '')
              : '';
            const diffColor = '#64748B';

            return (
              <g
                key={pt.period_id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => onSelectPeriod?.(pt.period_id)}
              >
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={baselineY}
                  stroke={isHovered || isFocus ? ser.color : '#F1F5F9'}
                  strokeDasharray={isHovered || isFocus ? '3 3' : 'none'}
                  strokeOpacity={isHovered || isFocus ? 0.45 : 1}
                  strokeWidth="1.2"
                />
                <text x={x} y={baselineY + 19} textAnchor="middle" fontSize="12" fontWeight={isFocus ? '900' : '700'} fill={isFocus ? '#14245C' : '#475569'} fontFamily="'Plus Jakarta Sans', sans-serif">
                  {pt.period_label}
                </text>
                <text x={x} y={baselineY + 35} textAnchor="middle" fontSize="10" fontWeight="800" fill={diffColor} fontFamily="'Plus Jakarta Sans', sans-serif">
                  {curV > 0 ? diffStr : 'No data'}
                </text>
              </g>
            );
          })}

          {/* Smooth Area & Spline */}
          {areaD && <path d={areaD} fill={`url(#${gradId})`} />}
          {validPts.length > 1 && (
            <path d={pathD} fill="none" stroke={ser.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* Nodes & Floating Score Pills */}
          {validPts.map((p) => {
            const cx = getX(p.idx);
            const cy = getY(p.val);
            const isFocus = String(p.pt.period_id) === String(activeFocusPid);
            const isHovered = hoveredIdx === p.idx;
            return (
              <g
                key={p.pt.period_id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(p.idx)}
                onClick={() => onSelectPeriod?.(p.pt.period_id)}
              >
                {(isFocus || isHovered) && (
                  <circle cx={cx} cy={cy} r={12} fill={ser.color} fillOpacity="0.16" />
                )}
                <circle cx={cx} cy={cy} r={isFocus || isHovered ? 6 : 5} fill="#ffffff" stroke={ser.color} strokeWidth="3" />
                <g transform={`translate(${cx}, ${cy - 17})`}>
                  <rect
                    x="-24"
                    y="-11"
                    width="48"
                    height="19"
                    rx="9.5"
                    fill={isFocus || isHovered ? ser.color : '#ffffff'}
                    stroke={ser.color}
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="900"
                    fill={isFocus || isHovered ? '#ffffff' : '#14245C'}
                    fontFamily="'Plus Jakarta Sans', sans-serif"
                  >
                    {p.val.toFixed(2)}★
                  </text>
                </g>
              </g>
            );
          })}

          {/* Hover Crosshair Analytics Tooltip */}
          {activeHoverPt && hoverVal > 0 && (() => {
            const hx = getX(hoveredIdx);
            const hy = getY(hoverVal);
            const tipW = 176;
            const tipH = 56;
            const tx = Math.max(padL, Math.min(width - padR - tipW, hx - tipW / 2));
            const ty = hy > padT + 76 ? Math.max(4, hy - tipH - 34) : Math.min(baselineY - tipH - 6, hy + 18);
            const resp = ser.key === 'Overall'
              ? num(activeHoverPt.total_persons)
              : num(activeHoverPt.by_meal?.[ser.key]?.persons);
            return (
              <g transform={`translate(${tx}, ${ty})`} style={{ pointerEvents: 'none' }}>
                <rect x="0" y="0" width={tipW} height={tipH} rx="10" fill="#14245C" fillOpacity="0.96" />
                <text x="11" y="17" fontSize="11" fontWeight="800" fill="#F5A524" fontFamily="'Plus Jakarta Sans', sans-serif">
                  {activeHoverPt.period_label} • {hoverVal.toFixed(2)} / 5.00★
                </text>
                <text x="11" y="34" fontSize="10" fontWeight="700" fill="#E2E8F0" fontFamily="'Plus Jakarta Sans', sans-serif">
                  1st–15th: {fmtScoreCell(activeHoverPt.half1_avg)} · 16th+: {fmtScoreCell(activeHoverPt.half2_avg)}
                </text>
                <text x="11" y="48" fontSize="9.5" fontWeight="600" fill="#94A3B8" fontFamily="'Plus Jakarta Sans', sans-serif">
                  {fmtInt(resp)} surveyed respondents
                </text>
              </g>
            );
          })()}

          {/* Invisible wide hit zones per month for effortless hover */}
          {trend.map((pt, idx) => {
            const x = getX(idx);
            const sliceW = trend.length > 1 ? plotW / (trend.length - 1) : plotW;
            const hx = Math.max(padL, x - sliceW / 2);
            const hw = Math.min(width - padR - hx, idx === 0 || idx === trend.length - 1 ? sliceW / 2 + 12 : sliceW);
            return (
              <rect
                key={`hit-${pt.period_id}`}
                x={hx}
                y={padT}
                width={Math.max(24, hw)}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => onSelectPeriod?.(pt.period_id)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function MealBreakdownAnalyticsPanel({
  focusPoint,
  activeMetric = 'Overall',
  onSelectMetric
}) {
  if (!focusPoint) return null;
  const overall = num(focusPoint.overall_avg);
  const delta = focusPoint.delta_vs_prev;
  const h1 = num(focusPoint.half1_avg);
  const h2 = num(focusPoint.half2_avg);
  const hDiff = h1 > 0 && h2 > 0 ? h2 - h1 : null;

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '14px',
      border: '1px solid #E1E6F2',
      padding: '16px 18px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      gap: '14px'
    }}>
      <div>
        <div style={{ fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
          {focusPoint.period_label} Meal Pulse
        </div>
        <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: '600' }}>
          Click a month on the chart or pick a meal row below
        </div>
      </div>

      {/* Radial Gauge + Fortnight & Respondent Pulse */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '10px 14px',
        borderRadius: '12px',
        backgroundColor: '#F8FAFC',
        border: '1px solid #EEF2F8'
      }}>
        <ScoreRadialGauge score={overall} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', fontWeight: '900', color: '#14245C' }}>
              Monthly Mean
            </span>
            {delta !== null && delta !== undefined && (
              <span style={{
                padding: '2px 7px',
                borderRadius: '9999px',
                fontSize: '10.5px',
                fontWeight: '800',
                backgroundColor: Number(delta) >= 0 ? '#ECFDF5' : '#FFF1F2',
                color: Number(delta) >= 0 ? '#047857' : '#BE123C'
              }}>
                {Number(delta) >= 0 ? `+${Number(delta).toFixed(2)}` : Number(delta).toFixed(2)} vs prev
              </span>
            )}
          </div>
          <div style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>
            1st–15th: <strong style={{ color: '#14245C' }}>{fmtScoreCell(h1)}</strong>
            {'  •  '}
            16th–End: <strong style={{ color: '#0FA3A3' }}>{fmtScoreCell(h2)}</strong>
            {hDiff !== null && (
              <span style={{ marginLeft: '6px', fontSize: '11px', fontWeight: '800', color: hDiff >= 0 ? '#0F6B3A' : '#DC2626' }}>
                ({hDiff >= 0 ? '+' : ''}{hDiff.toFixed(2)})
              </span>
            )}
          </div>
          <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: '600' }}>
            {fmtInt(focusPoint.total_persons)} respondents • {fmtInt(focusPoint.total_score)} score pts
          </div>
        </div>
      </div>

      {/* Horizontal Benchmark Bars for each Meal */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {MEAL_BARS.map((meal) => {
          const mData = focusPoint.by_meal?.[meal.key];
          const val = num(mData?.avg_score);
          const persons = num(mData?.persons);
          const pct = val > 0 ? Math.min(100, Math.max(4, (val / 5) * 100)) : 0;
          const isSelected = activeMetric === meal.key;

          return (
            <button
              key={meal.key}
              type="button"
              onClick={() => onSelectMetric?.(isSelected ? 'Overall' : meal.key)}
              style={{
                textAlign: 'left',
                border: `1px solid ${isSelected ? meal.color : 'transparent'}`,
                backgroundColor: isSelected ? '#FAFBFF' : 'transparent',
                borderRadius: '10px',
                padding: '6px 8px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: '800', color: '#14245C' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: meal.color }} />
                  <span>{meal.label}</span>
                  {persons > 0 && (
                    <span style={{ fontSize: '11px', fontWeight: '600', color: '#64748B' }}>
                      ({fmtInt(persons)})
                    </span>
                  )}
                </span>
                <span style={{ fontSize: '12.5px', fontWeight: '900', color: val > 0 ? '#14245C' : '#94A3B8' }}>
                  {val > 0 ? `${val.toFixed(2)}★` : 'Not recorded'}
                </span>
              </div>

              <div style={{ position: 'relative', height: '9px', borderRadius: '9999px', backgroundColor: '#EDF1F8', overflow: 'hidden' }}>
                {val > 0 && (
                  <div style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: '9999px',
                    backgroundColor: meal.color,
                    transition: 'width 0.35s ease'
                  }} />
                )}
                {/* 3.5 benchmark tick (70%) */}
                <div
                  title="3.50★ Benchmark"
                  style={{
                    position: 'absolute',
                    left: '70%',
                    top: 0,
                    bottom: 0,
                    width: '1.5px',
                    backgroundColor: 'rgba(20, 36, 92, 0.25)'
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function FoodFeedbackSection({
  periods = [],
  activePeriod = 'all'
}) {
  const [feedbackData, setFeedbackData] = useState(null);
  const [obsData, setObsData] = useState(null);
  const [rcaData, setRcaData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState('feedback'); // 'feedback' | 'observation' | 'rca'
  const [viewMode, setViewMode] = useState('graph'); // 'graph' | 'month'
  const [activeMetric, setActiveMetric] = useState('Overall'); // 'Overall' | 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner'
  const [selectedDetailPid, setSelectedDetailPid] = useState(null);

  const isAllMonths = !activePeriod || activePeriod === 'all';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch('/api/food/feedback').then((r) => r.json()).catch(() => null),
      fetch('/api/food/observations').then((r) => r.json()).catch(() => null),
      fetch('/api/food/rca-reports').then((r) => r.json()).catch(() => null)
    ])
      .then(([fb, obs, rca]) => {
        if (cancelled) return;
        if (fb?.status === 'success') setFeedbackData(fb);
        if (obs?.status === 'success') setObsData(obs);
        if (rca?.status === 'success') setRcaData(rca);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePeriod, periods.length]);

  const currentSlideIdx = SLIDES.findIndex((s) => s.id === activeSlide);
  const currentSlideMeta = SLIDES[currentSlideIdx] || SLIDES[0];
  const stepSlide = (dir) => {
    const nextIdx = (currentSlideIdx + dir + SLIDES.length) % SLIDES.length;
    setActiveSlide(SLIDES[nextIdx].id);
  };

  const trend = useMemo(() => feedbackData?.trend || [], [feedbackData]);
  const allPeriodsData = useMemo(() => feedbackData?.all_periods_data || {}, [feedbackData]);

  // Determine which month's fortnight details to spotlight
  const focusPeriodId = useMemo(() => {
    if (!isAllMonths) return String(activePeriod);
    if (selectedDetailPid && allPeriodsData[String(selectedDetailPid)]) return String(selectedDetailPid);
    if (trend.length > 0) return String(trend[trend.length - 1].period_id);
    return feedbackData?.period_id ? String(feedbackData.period_id) : '';
  }, [isAllMonths, activePeriod, selectedDetailPid, allPeriodsData, trend, feedbackData]);

  const focusDetail = allPeriodsData[focusPeriodId] || null;
  const focusTrendPoint = useMemo(
    () => trend.find((t) => String(t.period_id) === String(focusPeriodId)) || trend[trend.length - 1] || null,
    [trend, focusPeriodId]
  );

  return (
    <section style={{
      backgroundColor: '#ffffff',
      borderRadius: '18px',
      border: '1px solid #E1E6F2',
      boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)',
      overflow: 'hidden',
      width: '100%',
      fontFamily: "'Plus Jakarta Sans', sans-serif"
    }}>
      {/* Clean Header: Title + Graph/Month View Toggle */}
      <div style={{
        backgroundColor: '#ffffff',
        padding: '18px 22px 14px 22px',
        borderBottom: '1px solid #E1E6F2',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <h2 style={{
          margin: 0,
          fontSize: '18px',
          fontWeight: '800',
          color: 'var(--primary, #14245C)',
          letterSpacing: '-0.02em',
          lineHeight: 1.2
        }}>
          {currentSlideMeta.title}
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          {/* Slide Switcher: Feedback | Observation | RCA Report */}
          <div style={{ display: 'inline-flex', alignItems: 'center', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2', padding: '3px', borderRadius: '10px', gap: '2px' }}>
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              title="Previous slide"
              style={{
                width: '28px',
                height: '32px',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#14245C',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ChevronLeft size={15} />
            </button>
            {SLIDES.map(({ id, label, Icon }) => {
              const active = activeSlide === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveSlide(id)}
                  style={{
                    minHeight: '32px',
                    padding: '5px 11px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: active ? '#14245C' : 'transparent',
                    color: active ? '#F5A524' : '#5A6590',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    transition: 'all 150ms ease'
                  }}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => stepSlide(1)}
              title="Next slide"
              style={{
                width: '28px',
                height: '32px',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#14245C',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div style={{ display: 'inline-flex', backgroundColor: '#F3F5FA', border: '1px solid #E1E6F2', padding: '3px', borderRadius: '10px', gap: '3px' }}>
            {[
              { id: 'graph', label: 'Graph', Icon: TrendingUp },
              { id: 'month', label: 'Month', Icon: Table2 }
            ].map(({ id, label, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  style={{
                    minHeight: '32px',
                    padding: '5px 12px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: active ? '#14245C' : 'transparent',
                    color: active ? '#ffffff' : '#5A6590',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {loading ? (
          <div style={{ padding: '30px', textAlign: 'center', color: '#64748b', fontWeight: '700', fontSize: '13px' }}>
            Loading QHSE summary &amp; trends from PostgreSQL...
          </div>
        ) : activeSlide === 'observation' ? (
          <ObservationDashboardPanel data={obsData} viewMode={viewMode} />
        ) : activeSlide === 'rca' ? (
          <RcaDashboardPanel data={rcaData} viewMode={viewMode} />
        ) : trend.length === 0 ? (
          <div style={{ padding: '34px', textAlign: 'center', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1.5px dashed #CBD5E1', color: '#64748b', fontSize: '13px', fontWeight: '600' }}>
            No Food Feedback scores recorded in the database yet. Open Feedback Entry to add monthly scores.
          </div>
        ) : (
          <>
            {viewMode === 'graph' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px', alignItems: 'stretch' }}>
                <NeatTrajectoryPanel
                  trend={trend}
                  activeMetric={activeMetric}
                  onSelectMetric={setActiveMetric}
                  activeFocusPid={focusPeriodId}
                  onSelectPeriod={(pid) => setSelectedDetailPid(pid)}
                />
                <MealBreakdownAnalyticsPanel
                  focusPoint={focusTrendPoint}
                  activeMetric={activeMetric}
                  onSelectMetric={setActiveMetric}
                />
              </div>
            )}

            {/* Month View: Fortnight Scorecards & Month-by-Month Consolidated Table */}
            {viewMode === 'month' && focusDetail && (
              <div style={{ borderRadius: '16px', border: '1px solid #E1E6F2', padding: '16px 18px', backgroundColor: '#FAFBFF', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ fontSize: '14px', fontWeight: '800', color: '#14245C', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>Fortnight Scorecards — {focusDetail.stats?.period_label}</span>
                    {focusDetail.stats?.is_closed && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '9999px', backgroundColor: '#FEE2E2', color: '#991B1B', fontSize: '11px', fontWeight: '800' }}>
                        <Lock size={10} /> Locked
                      </span>
                    )}
                  </div>
                  {isAllMonths && trend.length > 0 && (
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {trend.map((t) => (
                        <button
                          key={t.period_id}
                          type="button"
                          onClick={() => setSelectedDetailPid(t.period_id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '8px',
                            border: String(t.period_id) === String(focusPeriodId) ? '1.5px solid #14245C' : '1px solid #CBD5E1',
                            backgroundColor: String(t.period_id) === String(focusPeriodId) ? '#14245C' : '#ffffff',
                            color: String(t.period_id) === String(focusPeriodId) ? '#ffffff' : '#475569',
                            fontSize: '11.5px',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                        >
                          {t.period_label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Written Content Notes if present */}
                {(focusDetail.summary?.month_content || focusDetail.summary?.half1_content || focusDetail.summary?.half2_content) && (
                  <div style={{ padding: '12px 14px', borderRadius: '12px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#92400E', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileText size={14} /> Monthly Observations &amp; Content Notes ({focusDetail.stats?.period_label})
                    </div>
                    {focusDetail.summary?.month_content && (
                      <div style={{ fontSize: '12.5px', color: '#1E293B', fontWeight: '600' }}>
                        <strong>Overall:</strong> {focusDetail.summary.month_content}
                      </div>
                    )}
                    {focusDetail.summary?.half1_content && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>1st–15th:</strong> {focusDetail.summary.half1_content}
                      </div>
                    )}
                    {focusDetail.summary?.half2_content && (
                      <div style={{ fontSize: '12px', color: '#334155' }}>
                        <strong>16th–End:</strong> {focusDetail.summary.half2_content}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px' }}>
                  {['1', '2'].map((hk) => {
                    const rows = focusDetail.entries_by_half?.[hk] || [];
                    const title = hk === '1'
                      ? (focusDetail.summary?.half1_title || '1-15th Food Feedback score')
                      : (focusDetail.summary?.half2_title || '16-End Food Feedback score');
                    const hScore = hk === '1' ? focusDetail.stats?.half1_score : focusDetail.stats?.half2_score;
                    const hPersons = hk === '1' ? focusDetail.stats?.half1_persons : focusDetail.stats?.half2_persons;
                    const hAvg = hk === '1' ? focusDetail.stats?.half1_avg : focusDetail.stats?.half2_avg;
                    return (
                      <div key={hk} style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                        <div style={{
                          padding: '10px 14px',
                          backgroundColor: hk === '1' ? '#EEF2FF' : '#ECFDF5',
                          borderBottom: '1px solid #CBD5E1',
                          fontWeight: '800',
                          fontSize: '13px',
                          color: '#14245C',
                          display: 'flex',
                          justifyContent: 'space-between'
                        }}>
                          <span>{title}</span>
                          <span>Mean: {num(hAvg).toFixed(2)}★</span>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                          <thead>
                            <tr style={{ backgroundColor: '#1E293B', color: '#ffffff' }}>
                              <th style={{ padding: '8px 10px', textAlign: 'left' }}>Meal</th>
                              <th style={{ padding: '8px 10px', textAlign: 'right' }}>Score</th>
                              <th style={{ padding: '8px 10px', textAlign: 'right' }}>No.of Persons</th>
                              <th style={{ padding: '8px 10px', textAlign: 'right' }}>Avg Score</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.length === 0 ? (
                              <tr>
                                <td colSpan={4} style={{ padding: '14px', textAlign: 'center', color: '#94A3B8' }}>
                                  No entries recorded for this half.
                                </td>
                              </tr>
                            ) : (
                              rows.map((r, i) => (
                                <tr key={`${hk}-${i}`} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                  <td style={{ padding: '8px 10px', fontWeight: '700', color: '#14245C' }}>
                                    <div>{r.meal_type}</div>
                                    {r.content && <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '500' }}>{r.content}</div>}
                                  </td>
                                  <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '700' }}>{fmtInt(r.score)}</td>
                                  <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '700' }}>{fmtInt(r.persons_count)}</td>
                                  <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: '900', color: '#0F6B3A' }}>{fmtScoreCell(r.avg_score)}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          <tfoot>
                            <tr style={{ backgroundColor: '#FFF8EA', borderTop: '2px solid #F5A524', fontWeight: '900', color: '#14245C' }}>
                              <td style={{ padding: '8px 10px' }}>Total / Mean</td>
                              <td style={{ padding: '8px 10px', textAlign: 'right' }}>{fmtInt(hScore)}</td>
                              <td style={{ padding: '8px 10px', textAlign: 'right' }}>{fmtInt(hPersons)}</td>
                              <td style={{ padding: '8px 10px', textAlign: 'right' }}>{num(hAvg).toFixed(2)}★</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </>
        )}
      </div>
    </section>
  );
}
