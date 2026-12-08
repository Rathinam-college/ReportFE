import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar } from 'lucide-react';

export function extractPeriodYear(period) {
  if (!period) return null;
  if (period.start_date) {
    const m = String(period.start_date).match(/^(\d{4})/);
    if (m) return m[1];
  }
  if (period.period_code) {
    const m = String(period.period_code).match(/^(\d{4})/);
    if (m) return m[1];
  }
  const label = String(period.period_label || period.label || '');
  const fullYear = label.match(/\b(20\d{2})\b/);
  if (fullYear) return fullYear[1];
  const shortYear = label.match(/'(\d{2})\b/);
  if (shortYear) return `20${shortYear[1]}`;
  return null;
}

export default function YearMonthFilter({
  periods = [],
  activePeriod,
  setActivePeriod,
  allLabel = 'All months',
  allowAll = true,
  valueAsNumber = false,
  variant = 'light',
  getPeriodBadge = null,
  disabled = false
}) {
  const isDark = variant === 'dark';
  const isAllMonths = allowAll && (!activePeriod || activePeriod === 'all');

  const years = useMemo(() => {
    const set = new Set();
    (periods || []).forEach((p) => {
      const y = extractPeriodYear(p);
      if (y) set.add(y);
    });
    return Array.from(set).sort();
  }, [periods]);

  const activePeriodObj = useMemo(
    () => (periods || []).find((p) => String(p.id) === String(activePeriod)) || null,
    [periods, activePeriod]
  );
  const activePeriodYear = extractPeriodYear(activePeriodObj);

  const [selectedYear, setSelectedYear] = useState(() => {
    if (isAllMonths) return 'all';
    return activePeriodYear || (years.length > 0 ? years[years.length - 1] : 'all');
  });

  const syncKey = `${activePeriod ?? ''}|${activePeriodYear ?? ''}`;
  const prevSyncRef = useRef(syncKey);
  useEffect(() => {
    if (prevSyncRef.current !== syncKey) {
      prevSyncRef.current = syncKey;
      if (!isAllMonths && activePeriodYear) {
        setSelectedYear(activePeriodYear);
        return;
      }
    }
    if (selectedYear !== 'all' && years.length > 0 && !years.includes(selectedYear)) {
      setSelectedYear(activePeriodYear || years[years.length - 1]);
    }
  }, [syncKey, isAllMonths, activePeriodYear, selectedYear, years]);

  const filteredPeriods = useMemo(() => {
    if (!selectedYear || selectedYear === 'all') return periods || [];
    return (periods || []).filter((p) => extractPeriodYear(p) === selectedYear);
  }, [periods, selectedYear]);

  const emitPeriod = (val) => {
    if (val === 'all') {
      if (allowAll) setActivePeriod?.('all');
      return;
    }
    if (valueAsNumber) {
      const matched = (periods || []).find((p) => String(p.id) === String(val));
      setActivePeriod?.(matched ? matched.id : Number(val));
      return;
    }
    setActivePeriod?.(String(val));
  };

  const handleYearChange = (nextYear) => {
    setSelectedYear(nextYear);
    if (nextYear === 'all') {
      return;
    }
    const inYear = (periods || []).filter((p) => extractPeriodYear(p) === nextYear);
    if (inYear.length === 0) return;
    if (!activePeriodObj || extractPeriodYear(activePeriodObj) !== nextYear) {
      emitPeriod(inYear[inYear.length - 1].id);
    }
  };

  const handleMonthChange = (val) => {
    if (!val) return;
    if (val === 'all') {
      emitPeriod('all');
      return;
    }
    const chosen = (periods || []).find((p) => String(p.id) === String(val));
    const chosenYear = extractPeriodYear(chosen);
    if (chosenYear) {
      setSelectedYear(chosenYear);
    }
    emitPeriod(val);
  };

  const handleSelectAllMonths = () => {
    setSelectedYear('all');
    emitPeriod('all');
  };

  const monthSelectValue = isAllMonths
    ? 'all'
    : activePeriod !== null && activePeriod !== undefined && filteredPeriods.some((p) => String(p.id) === String(activePeriod))
      ? String(activePeriod)
      : (filteredPeriods[0] ? String(filteredPeriods[0].id) : (allowAll ? 'all' : ''));

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      flexWrap: 'wrap'
    }}>
      {/* 1. First Select Year */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        padding: '4px 10px',
        borderRadius: '11px',
        backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : '#F3F5FA',
        border: isDark ? '1px solid rgba(255,255,255,0.22)' : '1px solid #E1E6F2',
        minHeight: '38px',
        boxSizing: 'border-box'
      }}>
        <Calendar size={14} color={isDark ? '#F5A524' : '#14245C'} />
        <span style={{
          fontSize: '11px',
          fontWeight: '800',
          color: isDark ? '#CBD5E1' : '#5A6590',
          textTransform: 'uppercase',
          letterSpacing: '0.06em'
        }}>
          YEAR
        </span>
        <select
          aria-label="Filter by year"
          disabled={disabled}
          value={selectedYear}
          onChange={(e) => handleYearChange(e.target.value)}
          style={{
            border: isDark ? '1px solid rgba(255,255,255,0.2)' : '1px solid #D5DCEE',
            borderRadius: '8px',
            backgroundColor: '#FFFFFF',
            color: '#14245C',
            fontSize: '12.5px',
            fontWeight: '800',
            padding: '5px 10px',
            minHeight: '30px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            outline: 'none'
          }}
        >
          <option value="all">All Years ({periods.length})</option>
          {years.map((y) => {
            const cnt = (periods || []).filter((p) => extractPeriodYear(p) === y).length;
            return (
              <option key={y} value={y}>
                {y} ({cnt} mo)
              </option>
            );
          })}
        </select>
      </div>

      {/* 2. After Select Month */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        padding: '4px 10px',
        borderRadius: '11px',
        backgroundColor: isDark
          ? 'rgba(245, 165, 36, 0.16)'
          : (!isAllMonths ? '#14245C' : '#F3F5FA'),
        border: isDark
          ? '1px solid rgba(245, 165, 36, 0.45)'
          : (!isAllMonths ? '1px solid #14245C' : '1px solid #E1E6F2'),
        minHeight: '38px',
        boxSizing: 'border-box'
      }}>
        <span style={{
          fontSize: '11px',
          fontWeight: '800',
          color: isDark ? '#F5A524' : (!isAllMonths ? '#F5A524' : '#5A6590'),
          textTransform: 'uppercase',
          letterSpacing: '0.06em'
        }}>
          MONTH
        </span>
        <select
          aria-label="Filter by month"
          disabled={disabled}
          value={monthSelectValue}
          onChange={(e) => handleMonthChange(e.target.value)}
          style={{
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '8px',
            backgroundColor: '#FFFFFF',
            color: '#14245C',
            fontSize: '12.5px',
            fontWeight: '800',
            padding: '5px 12px',
            minHeight: '30px',
            minWidth: '175px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            outline: 'none'
          }}
        >
          {allowAll && <option value="all">{allLabel}</option>}
          {!allowAll && filteredPeriods.length === 0 && (
            <option value="">No billing periods</option>
          )}
          {filteredPeriods.map((p) => {
            const baseLabel = p.period_label || p.label || p.period_code || `Month ${p.id}`;
            const yr = extractPeriodYear(p);
            const showYrTag = selectedYear === 'all' && yr && !String(baseLabel).includes(yr) && !String(baseLabel).includes(`'${yr.slice(-2)}`);
            const badge = typeof getPeriodBadge === 'function' ? getPeriodBadge(p) : '';
            const fullText = `${baseLabel}${showYrTag ? ` (${yr})` : ''}${badge ? ` — ${badge}` : ''}`;
            return (
              <option key={p.id} value={String(p.id)}>
                {fullText}
              </option>
            );
          })}
        </select>
      </div>

      {/* Quick All Months Toggle */}
      {allowAll && (
        <button
          type="button"
          disabled={disabled}
          onClick={handleSelectAllMonths}
          style={{
            minHeight: '38px',
            padding: '6px 14px',
            borderRadius: '9999px',
            fontSize: '12.5px',
            fontWeight: isAllMonths ? '800' : '700',
            backgroundColor: isAllMonths ? '#14245C' : '#FFFFFF',
            color: isAllMonths ? '#FFFFFF' : '#10183A',
            border: isAllMonths ? '1px solid #14245C' : '1px solid #E1E6F2',
            cursor: disabled ? 'not-allowed' : 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          {allLabel}
        </button>
      )}
    </div>
  );
}
