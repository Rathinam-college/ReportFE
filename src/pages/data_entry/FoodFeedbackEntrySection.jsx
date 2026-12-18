import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Save, Lock, Unlock, Star, Plus, Trash2, Copy, RefreshCw,
  CheckCircle2, AlertCircle, CalendarPlus, FileText, TrendingUp, RotateCcw
} from 'lucide-react';

const DEFAULT_MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmtInt = (v) => Math.round(num(v)).toLocaleString('en-IN');

const getRatingColor = (avg) => {
  const n = num(avg);
  if (n >= 4.0) return { bg: '#E4F6EC', text: '#0F6B3A', border: '#A7F3D0' };
  if (n >= 3.5) return { bg: '#EEF2FF', text: '#1E40AF', border: '#BFDBFE' };
  if (n >= 3.0) return { bg: '#FFF8EA', text: '#92400E', border: '#FDE68A' };
  if (n > 0) return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
  return { bg: '#F8FAFC', text: '#64748B', border: '#E2E8F0' };
};

const buildDefaultHalfTitle = (periodObj, halfNo) => {
  const label = String(periodObj?.period_label || '').trim();
  const shortMonth = label ? label.split("'")[0].trim() : 'Month';
  const endParts = String(periodObj?.end_date || '').split('-');
  const lastDay = endParts.length === 3 ? endParts[2] : '30';
  const endSuffix = lastDay === '31' ? '31th' : `${lastDay}th`;
  return halfNo === 1
    ? `${shortMonth} 1-15th Food Feedback score`
    : `${shortMonth} 16-${endSuffix} Food Feedback score`;
};

const buildBlankHalfRows = (halfNo) =>
  DEFAULT_MEALS.map((meal, idx) => ({
    row_order: idx + 1,
    half_no: halfNo,
    meal_type: meal,
    score: '',
    persons_count: '',
    avg_score: '',
    content: '',
    is_template: true
  }));

export default function FoodFeedbackEntrySection({
  periods = [],
  editingPeriodId,
  setEditingPeriodId,
  activePeriodObj,
  handleToggleLock,
  onRefreshData,
  setShowAddMonthModal = null,
  currentUser = null
}) {
  const [serverPeriods, setServerPeriods] = useState([]);
  const [allPeriodsData, setAllPeriodsData] = useState({});
  const [trendRows, setTrendRows] = useState([]);
  const [summaryDraft, setSummaryDraft] = useState({
    half1_title: '',
    half2_title: '',
    month_content: '',
    half1_content: '',
    half2_content: ''
  });
  const [halfRows, setHalfRows] = useState({ '1': [], '2': [] });
  const [autoCalcAvg, setAutoCalcAvg] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [isDirty, setIsDirty] = useState(false);

  const currStr = String(editingPeriodId || '');
  const resolvedPeriodObj = useMemo(() => {
    return (
      serverPeriods.find((p) => String(p.id) === currStr) ||
      periods.find((p) => String(p.id) === currStr) ||
      activePeriodObj ||
      null
    );
  }, [serverPeriods, periods, currStr, activePeriodObj]);

  const isClosed = !!(activePeriodObj?.is_closed ?? resolvedPeriodObj?.is_closed);

  const hydratePeriodDraft = useCallback(
    (pidStr, dataMap, periodsList) => {
      const pObj = periodsList.find((p) => String(p.id) === pidStr) || {};
      const pData = dataMap?.[pidStr];
      if (pData) {
        setSummaryDraft({
          half1_title: pData.summary?.half1_title || buildDefaultHalfTitle(pObj, 1),
          half2_title: pData.summary?.half2_title || buildDefaultHalfTitle(pObj, 2),
          month_content: pData.summary?.month_content || '',
          half1_content: pData.summary?.half1_content || '',
          half2_content: pData.summary?.half2_content || ''
        });
        const h1 = Array.isArray(pData.entries_by_half?.['1']) ? pData.entries_by_half['1'] : [];
        const h2 = Array.isArray(pData.entries_by_half?.['2']) ? pData.entries_by_half['2'] : [];
        const mapRows = (list, halfNo) =>
          list.length > 0
            ? list.map((r, i) => ({
                row_order: r.row_order || i + 1,
                half_no: halfNo,
                meal_type: r.meal_type || '',
                score: r.score ?? '',
                persons_count: r.persons_count ?? '',
                avg_score: r.avg_score ?? '',
                content: r.content || '',
                is_template: !!r.is_template
              }))
            : buildBlankHalfRows(halfNo);

        setHalfRows({
          '1': mapRows(h1, 1),
          '2': mapRows(h2, 2)
        });
      } else {
        setSummaryDraft({
          half1_title: buildDefaultHalfTitle(pObj, 1),
          half2_title: buildDefaultHalfTitle(pObj, 2),
          month_content: '',
          half1_content: '',
          half2_content: ''
        });
        setHalfRows({ '1': buildBlankHalfRows(1), '2': buildBlankHalfRows(2) });
      }
      setIsDirty(false);
    },
    []
  );

  const loadFeedback = useCallback(
    async (targetPid = null) => {
      setLoading(true);
      try {
        const pidNum = targetPid || editingPeriodId;
        const qs = pidNum ? `?period_id=${Number(pidNum)}&include_template=true` : '?include_template=true';
        const res = await fetch(`/api/food/feedback${qs}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data?.detail || 'Failed to load Food Feedback');

        const sPeriods = Array.isArray(data.periods) ? data.periods : [];
        const allMap = data.all_periods_data || {};
        setServerPeriods(sPeriods);
        setAllPeriodsData(allMap);
        setTrendRows(Array.isArray(data.trend) ? data.trend : []);

        const usePid = String(pidNum || data.period_id || '');
        if (usePid) {
          hydratePeriodDraft(usePid, allMap, sPeriods);
        }
      } catch (err) {
        setStatusMsg({ type: 'error', text: err.message || 'Could not load Food Feedback data' });
      } finally {
        setLoading(false);
      }
    },
    [editingPeriodId, hydratePeriodDraft]
  );

  useEffect(() => {
    loadFeedback(editingPeriodId);
  }, [periods.length, activePeriodObj?.is_closed]);

  useEffect(() => {
    if (currStr && Object.keys(allPeriodsData).length > 0) {
      hydratePeriodDraft(currStr, allPeriodsData, serverPeriods);
    }
  }, [currStr, allPeriodsData, serverPeriods, hydratePeriodDraft]);

  const handleRowChange = (halfKey, idx, field, value) => {
    if (isClosed) return;
    setHalfRows((prev) => ({
      ...prev,
      [halfKey]: (prev[halfKey] || []).map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: value, is_template: false };
        if (autoCalcAvg && (field === 'score' || field === 'persons_count')) {
          const sc = num(field === 'score' ? value : next.score);
          const pr = num(field === 'persons_count' ? value : next.persons_count);
          next.avg_score = pr > 0 ? Number((sc / pr).toFixed(2)) : 0;
        }
        return next;
      })
    }));
    setIsDirty(true);
  };

  const handleAddRow = (halfKey) => {
    if (isClosed) return;
    setHalfRows((prev) => {
      const list = prev[halfKey] || [];
      return {
        ...prev,
        [halfKey]: [
          ...list,
          {
            row_order: list.length + 1,
            half_no: Number(halfKey),
            meal_type: '',
            score: '',
            persons_count: '',
            avg_score: '',
            content: '',
            is_template: false
          }
        ]
      };
    });
    setIsDirty(true);
  };

  const handleDeleteRow = (halfKey, idx) => {
    if (isClosed) return;
    setHalfRows((prev) => ({
      ...prev,
      [halfKey]: (prev[halfKey] || []).filter((_, i) => i !== idx)
    }));
    setIsDirty(true);
  };

  const handleRecalcHalfAvgs = () => {
    if (isClosed) return;
    setHalfRows((prev) => {
      const upd = {};
      ['1', '2'].forEach((hk) => {
        upd[hk] = (prev[hk] || []).map((r) => {
          const sc = num(r.score);
          const pr = num(r.persons_count);
          return pr > 0 ? { ...r, avg_score: Number((sc / pr).toFixed(2)) } : r;
        });
      });
      return upd;
    });
    setIsDirty(true);
  };

  const handleLoadDefaults = () => {
    if (isClosed) return;
    setHalfRows({ '1': buildBlankHalfRows(1), '2': buildBlankHalfRows(2) });
    setSummaryDraft((prev) => ({
      ...prev,
      half1_title: prev.half1_title || buildDefaultHalfTitle(resolvedPeriodObj, 1),
      half2_title: prev.half2_title || buildDefaultHalfTitle(resolvedPeriodObj, 2)
    }));
    setIsDirty(true);
    setStatusMsg({ type: 'success', text: 'Loaded default 4 meal slots (Breakfast, Lunch, Snacks, Dinner). Click Save to store.' });
  };

  const handleSave = async () => {
    if (!editingPeriodId || isClosed) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const cleanRows = (hk) =>
        (halfRows[hk] || [])
          .filter((r) => String(r.meal_type || '').trim() !== '')
          .map((r, idx) => ({
            row_order: idx + 1,
            meal_type: String(r.meal_type || '').trim(),
            score: num(r.score),
            persons_count: Math.max(0, Math.round(num(r.persons_count))),
            avg_score: num(r.avg_score),
            content: String(r.content || '').trim()
          }));

      const payload = {
        period_id: Number(editingPeriodId),
        half1_title: String(summaryDraft.half1_title || '').trim(),
        half2_title: String(summaryDraft.half2_title || '').trim(),
        month_content: String(summaryDraft.month_content || '').trim(),
        half1_content: String(summaryDraft.half1_content || '').trim(),
        half2_content: String(summaryDraft.half2_content || '').trim(),
        entries_by_half: {
          '1': cleanRows('1'),
          '2': cleanRows('2')
        },
        updated_by: currentUser?.username || currentUser?.full_name || 'user'
      };

      const res = await fetch('/api/food/feedback/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || 'Failed to save Food Feedback');

      setServerPeriods(Array.isArray(data.periods) ? data.periods : []);
      setAllPeriodsData(data.all_periods_data || {});
      setTrendRows(Array.isArray(data.trend) ? data.trend : []);
      setIsDirty(false);
      setStatusMsg({ type: 'success', text: data.message || 'Food Feedback saved successfully!' });
      onRefreshData?.();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLastMonth = async () => {
    if (!editingPeriodId || isClosed) return;
    setCopying(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/food/feedback/copy-last-month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          include_content: false,
          updated_by: currentUser?.username || currentUser?.full_name || 'user'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || 'Could not copy previous month feedback');

      setServerPeriods(Array.isArray(data.periods) ? data.periods : []);
      setAllPeriodsData(data.all_periods_data || {});
      setTrendRows(Array.isArray(data.trend) ? data.trend : []);
      hydratePeriodDraft(String(editingPeriodId), data.all_periods_data || {}, data.periods || []);
      setStatusMsg({ type: 'success', text: data.message || 'Copied Food Feedback from previous month!' });
      onRefreshData?.();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Copy failed' });
    } finally {
      setCopying(false);
    }
  };

  const computeHalfStats = (rows = []) => {
    const valid = rows.filter((r) => String(r.meal_type || '').trim() !== '');
    const scoreSum = valid.reduce((s, r) => s + num(r.score), 0);
    const personsSum = valid.reduce((s, r) => s + Math.round(num(r.persons_count)), 0);
    const rated = valid.filter((r) => num(r.avg_score) > 0 || num(r.persons_count) > 0);
    const avgMean = rated.length > 0 ? rated.reduce((s, r) => s + num(r.avg_score), 0) / rated.length : 0;
    return { scoreSum, personsSum, avgMean };
  };

  const h1Stats = computeHalfStats(halfRows['1']);
  const h2Stats = computeHalfStats(halfRows['2']);
  const combinedRated = [...(halfRows['1'] || []), ...(halfRows['2'] || [])].filter(
    (r) => String(r.meal_type || '').trim() !== '' && (num(r.avg_score) > 0 || num(r.persons_count) > 0)
  );
  const monthlyAvg = combinedRated.length > 0
    ? combinedRated.reduce((s, r) => s + num(r.avg_score), 0) / combinedRated.length
    : 0;

  const renderFortnightCard = (halfKey, titleField, contentField, defaultHeader) => {
    const rows = halfRows[halfKey] || [];
    const st = halfKey === '1' ? h1Stats : h2Stats;
    return (
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #E1E6F2',
        boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Card Header with Editable Fortnight Title */}
        <div style={{
          padding: '14px 18px',
          backgroundColor: halfKey === '1' ? '#EEF2FF' : '#ECFDF5',
          borderBottom: `2px solid ${halfKey === '1' ? '#C7D2FE' : '#A7F3D0'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ flex: 1, minWidth: '240px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              fontSize: '11px',
              fontWeight: '900',
              padding: '4px 10px',
              borderRadius: '9999px',
              backgroundColor: halfKey === '1' ? '#14245C' : '#065F46',
              color: '#ffffff',
              whiteSpace: 'nowrap'
            }}>
              {halfKey === '1' ? '1st – 15th' : '16th – End'}
            </span>
            <input
              type="text"
              value={summaryDraft[titleField] || ''}
              placeholder={defaultHeader}
              disabled={isClosed}
              onChange={(e) => {
                setSummaryDraft((prev) => ({ ...prev, [titleField]: e.target.value }));
                setIsDirty(true);
              }}
              style={{
                flex: 1,
                minWidth: '200px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
                fontSize: '13.5px',
                fontWeight: '800',
                color: '#14245C'
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => handleAddRow(halfKey)}
            disabled={isClosed}
            style={{
              minHeight: '32px',
              padding: '5px 12px',
              borderRadius: '8px',
              border: '1px solid #2F4BB8',
              backgroundColor: isClosed ? '#E2E8F0' : '#ffffff',
              color: isClosed ? '#64748B' : '#14245C',
              fontSize: '12px',
              fontWeight: '800',
              cursor: isClosed ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <Plus size={13} />
            <span>Add Meal Row</span>
          </button>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '640px' }}>
            <thead>
              <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                <th style={{ padding: '10px 10px', width: '48px', textAlign: 'center' }}>S.No</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '140px' }}>Meal / Slot</th>
                <th style={{ padding: '10px 12px', textAlign: 'right', width: '115px' }}>Score</th>
                <th style={{ padding: '10px 12px', textAlign: 'right', width: '125px' }}>No. of Persons</th>
                <th style={{ padding: '10px 12px', textAlign: 'right', width: '115px' }}>Avg Score</th>
                <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '170px' }}>Meal Notes / Content</th>
                <th style={{ padding: '10px 8px', width: '54px', textAlign: 'center' }}>Del</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '20px', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>
                    No meal rows added for this half. Click &ldquo;Add Meal Row&rdquo; to begin.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const badge = getRatingColor(row.avg_score);
                  return (
                    <tr key={`${halfKey}-${idx}`} style={{ borderBottom: '1px solid #EEF2F6', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#FAFBFF' }}>
                      <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '700', color: '#64748b' }}>
                        {idx + 1}
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        <input
                          type="text"
                          value={row.meal_type}
                          disabled={isClosed}
                          placeholder="e.g. Breakfast"
                          onChange={(e) => handleRowChange(halfKey, idx, 'meal_type', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
                            fontWeight: '700',
                            color: '#14245C',
                            fontSize: '12.5px'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        <input
                          type="number"
                          step="any"
                          value={row.score}
                          disabled={isClosed}
                          placeholder="0"
                          onChange={(e) => handleRowChange(halfKey, idx, 'score', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
                            textAlign: 'right',
                            fontWeight: '700',
                            color: '#0F172A',
                            fontSize: '12.5px'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={row.persons_count}
                          disabled={isClosed}
                          placeholder="0"
                          onChange={(e) => handleRowChange(halfKey, idx, 'persons_count', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
                            textAlign: 'right',
                            fontWeight: '700',
                            color: '#0F172A',
                            fontSize: '12.5px'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        <input
                          type="number"
                          step="0.01"
                          value={row.avg_score}
                          disabled={isClosed}
                          placeholder="0.00"
                          onChange={(e) => handleRowChange(halfKey, idx, 'avg_score', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: `1.5px solid ${badge.border}`,
                            backgroundColor: isClosed ? '#F1F5F9' : badge.bg,
                            textAlign: 'right',
                            fontWeight: '900',
                            color: badge.text,
                            fontSize: '12.5px'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px' }}>
                        <input
                          type="text"
                          value={row.content || ''}
                          disabled={isClosed}
                          placeholder="Taste / quality / comment..."
                          onChange={(e) => handleRowChange(halfKey, idx, 'content', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '7px',
                            border: '1px solid #CBD5E1',
                            backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
                            fontSize: '12px',
                            color: '#334155'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(halfKey, idx)}
                          disabled={isClosed}
                          title="Delete meal row"
                          style={{
                            padding: '5px',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: 'transparent',
                            color: isClosed ? '#CBD5E1' : '#DC2626',
                            cursor: isClosed ? 'not-allowed' : 'pointer'
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#FFF8EA', borderTop: '2px solid #F5A524', fontWeight: '900', color: '#14245C' }}>
                <td colSpan={2} style={{ padding: '10px 12px', fontSize: '12.5px' }}>
                  Fortnight Total / Mean Rating
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right' }}>{fmtInt(st.scoreSum)}</td>
                <td style={{ padding: '10px 12px', textAlign: 'right' }}>{fmtInt(st.personsSum)}</td>
                <td style={{ padding: '10px 12px', textAlign: 'right', color: '#0F6B3A' }}>{st.avgMean.toFixed(2)} ★</td>
                <td colSpan={2} style={{ padding: '10px 12px', fontSize: '11.5px', color: '#64748B', fontWeight: '700' }}>
                  {rows.length} meal row(s)
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Fortnight Content Box */}
        <div style={{ padding: '12px 18px', backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0' }}>
          <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#475569', marginBottom: '6px' }}>
            {halfKey === '1' ? '1st – 15th Fortnight Content / Observations' : '16th – End Fortnight Content / Observations'}
          </label>
          <textarea
            rows={2}
            value={summaryDraft[contentField] || ''}
            disabled={isClosed}
            placeholder="Enter key feedback points, student suggestions, menu improvements or remarks for this fortnight..."
            onChange={(e) => {
              setSummaryDraft((prev) => ({ ...prev, [contentField]: e.target.value }));
              setIsDirty(true);
            }}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '8px 12px',
              borderRadius: '9px',
              border: '1px solid #CBD5E1',
              backgroundColor: isClosed ? '#F1F5F9' : '#ffffff',
              fontSize: '12.5px',
              color: '#1E293B',
              resize: 'vertical',
              fontFamily: 'inherit'
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
      {/* Header Toolbar */}
      <div style={{
        backgroundColor: '#14245C',
        borderRadius: '18px',
        padding: '18px 22px',
        borderBottom: '3px solid #F5A524',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            backgroundColor: 'rgba(245, 165, 36, 0.16)',
            border: '2px solid rgba(245, 165, 36, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Star size={22} color="#F5A524" />
          </div>
          <div>
            <div style={{ fontSize: '18px', fontWeight: '900', letterSpacing: '-0.01em' }}>
              Food Feedback Summary — Monthly Entry {resolvedPeriodObj?.period_label ? `(${resolvedPeriodObj.period_label})` : ''}
            </div>
            <div style={{ fontSize: '12px', color: '#CBD5E1', fontWeight: '600', marginTop: '2px' }}>
              Fortnight feedback scores (1st–15th &amp; 16th–End), meal ratings &amp; month-by-month observations • Overall Mean: <strong style={{ color: '#F5A524' }}>{monthlyAvg.toFixed(2)} ★</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 11px',
            borderRadius: '9px',
            backgroundColor: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.2)',
            fontSize: '12px',
            fontWeight: '700',
            cursor: isClosed ? 'not-allowed' : 'pointer'
          }}>
            <input
              type="checkbox"
              checked={autoCalcAvg}
              disabled={isClosed}
              onChange={(e) => setAutoCalcAvg(e.target.checked)}
            />
            <span>Auto Avg (Score ÷ Persons)</span>
          </label>

          <button
            type="button"
            onClick={handleRecalcHalfAvgs}
            disabled={isClosed}
            style={{
              minHeight: '36px',
              padding: '6px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: isClosed ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
            title="Recalculate Avg Score = Score / Persons across both halves"
          >
            <RotateCcw size={13} />
            <span>Recalc Avg</span>
          </button>

          {setShowAddMonthModal && (
            <button
              type="button"
              onClick={() => setShowAddMonthModal(true)}
              style={{
                minHeight: '36px',
                padding: '6px 13px',
                borderRadius: '9px',
                border: '1px solid rgba(255,255,255,0.28)',
                backgroundColor: 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <CalendarPlus size={14} />
              <span>Add Month</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLoadDefaults}
            disabled={isClosed}
            style={{
              minHeight: '36px',
              padding: '6px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: isClosed ? 'not-allowed' : 'pointer'
            }}
          >
            Load 4 Meals
          </button>

          <button
            type="button"
            onClick={handleCopyLastMonth}
            disabled={isClosed || copying || !editingPeriodId}
            style={{
              minHeight: '36px',
              padding: '6px 13px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: (isClosed || copying) ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <Copy size={13} />
            <span>{copying ? 'Copying...' : 'Copy Prev Month'}</span>
          </button>

          {handleToggleLock && resolvedPeriodObj && (
            <button
              type="button"
              onClick={() => handleToggleLock(editingPeriodId)}
              style={{
                minHeight: '36px',
                padding: '6px 13px',
                borderRadius: '9px',
                border: '1px solid rgba(255,255,255,0.32)',
                backgroundColor: isClosed ? '#DC2626' : 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              {isClosed ? <Lock size={14} /> : <Unlock size={14} />}
              <span>{isClosed ? `Locked (${resolvedPeriodObj.period_label})` : `Unlocked (${resolvedPeriodObj.period_label})`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isClosed || !editingPeriodId}
            style={{
              minHeight: '36px',
              padding: '6px 18px',
              borderRadius: '9px',
              border: 'none',
              backgroundColor: isClosed ? '#64748B' : '#F5A524',
              color: isClosed ? '#E2E8F0' : '#14245C',
              fontSize: '13px',
              fontWeight: '900',
              cursor: (saving || isClosed) ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : isClosed ? 'Month Locked' : `Save Feedback (${resolvedPeriodObj?.period_label || ''})`}</span>
          </button>
        </div>
      </div>

      {/* Lock Notice / Dirty / Status Alerts */}
      {isClosed && (
        <div style={{
          padding: '11px 16px',
          borderRadius: '12px',
          backgroundColor: '#FEF2F2',
          border: '1px solid #FECACA',
          color: '#991B1B',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <Lock size={16} />
          <span>{resolvedPeriodObj?.period_label || 'This month'} is locked (read-only). Unlock the month to edit feedback scores or content.</span>
        </div>
      )}

      {statusMsg && (
        <div style={{
          padding: '11px 16px',
          borderRadius: '12px',
          backgroundColor: statusMsg.type === 'success' ? '#ECFDF5' : '#FEF2F2',
          border: `1px solid ${statusMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`,
          color: statusMsg.type === 'success' ? '#065F46' : '#991B1B',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {isDirty && !isClosed && (
        <div style={{
          padding: '8px 14px',
          borderRadius: '10px',
          backgroundColor: '#FFFBEB',
          border: '1px solid #FDE68A',
          color: '#92400E',
          fontSize: '12px',
          fontWeight: '700'
        }}>
          Unsaved changes for {resolvedPeriodObj?.period_label} — click &ldquo;Save Feedback&rdquo; to store in PostgreSQL.
        </div>
      )}

      {/* Month-by-Month Selector Strip */}
      {serverPeriods.length > 0 && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #E1E6F2',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap'
        }}>
          <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#5A6590', textTransform: 'uppercase', marginRight: '4px' }}>
            Months ({serverPeriods.length}):
          </span>
          {serverPeriods.map((p) => {
            const active = String(p.id) === currStr;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditingPeriodId?.(p.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '10px',
                  border: active ? '2px solid #14245C' : '1px solid #CBD5E1',
                  backgroundColor: active ? '#14245C' : p.has_data ? '#F8FAFC' : '#ffffff',
                  color: active ? '#ffffff' : '#14245C',
                  fontSize: '12px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{p.period_label}</span>
                {p.has_data ? (
                  <span style={{
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '9999px',
                    backgroundColor: active ? '#F5A524' : '#E4F6EC',
                    color: active ? '#14245C' : '#0F6B3A',
                    fontWeight: '900'
                  }}>
                    {num(p.overall_avg).toFixed(2)}★
                  </span>
                ) : (
                  <span style={{ fontSize: '10.5px', opacity: 0.7 }}>Empty</span>
                )}
                {p.is_closed && <Lock size={11} color={active ? '#F5A524' : '#DC2626'} />}
              </button>
            );
          })}
        </div>
      )}

      {/* Overall Month Content Box */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '14px 18px',
        boxShadow: '0 2px 8px rgba(20, 36, 92, 0.03)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <FileText size={16} color="#14245C" />
          <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
            Monthly Feedback Content &amp; Action Notes ({resolvedPeriodObj?.period_label || 'Selected Month'})
          </span>
        </div>
        <textarea
          rows={2}
          value={summaryDraft.month_content || ''}
          disabled={isClosed}
          placeholder="Enter overall monthly summary, top complaints/appreciation, corrective actions taken, and menu notes for this month..."
          onChange={(e) => {
            setSummaryDraft((prev) => ({ ...prev, month_content: e.target.value }));
            setIsDirty(true);
          }}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '9px 12px',
            borderRadius: '10px',
            border: '1px solid #CBD5E1',
            backgroundColor: isClosed ? '#F1F5F9' : '#FAFBFF',
            fontSize: '13px',
            color: '#1E293B',
            resize: 'vertical',
            fontFamily: 'inherit'
          }}
        />
      </div>

      {/* Two Fortnight Tables */}
      {loading ? (
        <div style={{ padding: '36px', textAlign: 'center', backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', color: '#64748b', fontWeight: '700' }}>
          <RefreshCw size={18} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
          Loading Food Feedback summary from PostgreSQL...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {renderFortnightCard('1', 'half1_title', 'half1_content', buildDefaultHalfTitle(resolvedPeriodObj, 1))}
          {renderFortnightCard('2', 'half2_title', 'half2_content', buildDefaultHalfTitle(resolvedPeriodObj, 2))}
        </div>
      )}

      {/* Month-by-Month Consolidated Trend & Content Overview */}
      {trendRows.length > 0 && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #E1E6F2',
          overflow: 'hidden',
          boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)'
        }}>
          <div style={{
            padding: '14px 18px',
            backgroundColor: '#F8FAFC',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <TrendingUp size={16} color="#14245C" />
            <span style={{ fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
              Recorded Months Summary &amp; Content History ({trendRows.length} Months)
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '760px' }}>
              <thead>
                <tr style={{ backgroundColor: '#1E293B', color: '#F8FAFC' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Month</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>1st–15th Avg</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>16th–End Avg</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Monthly Avg</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>MoM Change</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total Score</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total Persons</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left', minWidth: '200px' }}>Month Content</th>
                  <th style={{ padding: '10px 10px', textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {trendRows.map((tr) => {
                  const delta = tr.delta_vs_prev;
                  const active = String(tr.period_id) === currStr;
                  return (
                    <tr
                      key={tr.period_id}
                      onClick={() => setEditingPeriodId?.(tr.period_id)}
                      style={{
                        borderBottom: '1px solid #EEF2F6',
                        backgroundColor: active ? '#EFF6FF' : '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      <td style={{ padding: '9px 12px', fontWeight: '800', color: '#14245C' }}>{tr.period_label}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '700' }}>{num(tr.half1_avg).toFixed(2)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '700' }}>{num(tr.half2_avg).toFixed(2)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '900', color: '#0F6B3A' }}>{num(tr.overall_avg).toFixed(2)} ★</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '800', color: delta > 0 ? '#0F6B3A' : delta < 0 ? '#DC2626' : '#64748B' }}>
                        {delta === null || delta === undefined ? '—' : `${delta > 0 ? '+' : ''}${Number(delta).toFixed(2)}`}
                      </td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '700' }}>{fmtInt(tr.total_score)}</td>
                      <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: '700' }}>{fmtInt(tr.total_persons)}</td>
                      <td style={{ padding: '9px 12px', color: '#475569', fontSize: '12px' }}>
                        {tr.month_content || <span style={{ color: '#94A3B8' }}>—</span>}
                      </td>
                      <td style={{ padding: '9px 10px', textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '800',
                          backgroundColor: tr.is_closed ? '#FEE2E2' : '#E4F6EC',
                          color: tr.is_closed ? '#991B1B' : '#0F6B3A'
                        }}>
                          {tr.is_closed ? <Lock size={10} /> : <Unlock size={10} />}
                          {tr.is_closed ? 'Locked' : 'Open'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
