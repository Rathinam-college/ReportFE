import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CalendarDays, ChevronDown, Check, Lock } from 'lucide-react';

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

  const [openMenu, setOpenMenu] = useState(null); // null | 'year' | 'month'
  const [hoveredKey, setHoveredKey] = useState(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, minWidth: 200, maxHeight: 320 });

  const yearBtnRef = useRef(null);
  const monthBtnRef = useRef(null);
  const menuRef = useRef(null);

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
    setOpenMenu(null);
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
    setOpenMenu(null);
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

  const computeMenuPosition = useCallback((kind) => {
    const el = kind === 'year' ? yearBtnRef.current : monthBtnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const minW = Math.max(rect.width, kind === 'year' ? 210 : 270);
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    const spaceAbove = rect.top - 14;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxH = Math.min(340, Math.max(150, openUpward ? spaceAbove - 8 : spaceBelow - 4));
    const maxLeft = Math.max(10, window.innerWidth - minW - 12);
    const left = Math.min(Math.max(10, rect.left), maxLeft);

    setMenuPos({
      top: openUpward ? Math.max(10, rect.top - maxH - 8) : rect.bottom + 8,
      left,
      minWidth: minW,
      maxHeight: maxH,
      openUpward,
      anchorBottom: window.innerHeight - rect.top + 8
    });
  }, []);

  const toggleMenu = (kind) => {
    if (disabled) return;
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    computeMenuPosition(kind);
    setHoveredKey(null);
    setOpenMenu(kind);
  };

  useEffect(() => {
    if (!openMenu) return;

    const handleDocMouseDown = (e) => {
      if (
        yearBtnRef.current?.contains(e.target) ||
        monthBtnRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpenMenu(null);
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    const handleViewportChange = (e) => {
      if (e?.type === 'scroll' && menuRef.current?.contains(e.target)) {
        return;
      }
      computeMenuPosition(openMenu);
    };

    document.addEventListener('mousedown', handleDocMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [openMenu, computeMenuPosition]);

  // Display text for YEAR button
  const selectedYearCount = selectedYear === 'all'
    ? periods.length
    : (periods || []).filter((p) => extractPeriodYear(p) === selectedYear).length;
  const yearDisplayText = selectedYear === 'all'
    ? 'All Years'
    : `${selectedYear} (${selectedYearCount} ${selectedYearCount === 1 ? 'month' : 'months'})`;

  // Display text for MONTH button
  const currentMonthObj = !isAllMonths
    ? (filteredPeriods.find((p) => String(p.id) === String(activePeriod)) || activePeriodObj || filteredPeriods[0] || null)
    : null;
  const monthBaseLabel = isAllMonths
    ? allLabel
    : (currentMonthObj?.period_label || currentMonthObj?.label || currentMonthObj?.period_code || (filteredPeriods.length === 0 ? 'No billing periods' : 'Select month'));
  const monthBadge = currentMonthObj && typeof getPeriodBadge === 'function' ? getPeriodBadge(currentMonthObj) : '';
  const isMonthLockedBadge = String(monthBadge || '').toLowerCase() === 'locked';

  const yearActive = openMenu === 'year';
  const monthActive = openMenu === 'month';

  return (
    <div className="year-month-filter-wrap" style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '12px',
      flexWrap: 'wrap'
    }}>
      {/* 1. YEAR Advanced Pill Trigger */}
      <button
        ref={yearBtnRef}
        type="button"
        className="year-month-filter-btn"
        disabled={disabled}
        aria-label="Filter by year"
        aria-haspopup="listbox"
        aria-expanded={yearActive}
        onClick={() => toggleMenu('year')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '10px',
          padding: '6px 10px 6px 8px',
          minHeight: '46px',
          borderRadius: '16px',
          backgroundColor: '#FFFFFF',
          border: yearActive
            ? '1.5px solid #60A5FA'
            : (isDark ? '1.5px solid rgba(147, 197, 253, 0.85)' : '1.5px solid #BFDBFE'),
          boxShadow: yearActive
            ? '0 8px 22px rgba(37, 99, 235, 0.18), 0 0 0 3px rgba(59, 130, 246, 0.12)'
            : '0 4px 14px rgba(37, 99, 235, 0.08)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          transition: 'all 0.18s ease',
          outline: 'none'
        }}
      >
        <span style={{
          width: '32px',
          height: '32px',
          borderRadius: '10px',
          backgroundColor: '#DBEAFE',
          color: '#1D4ED8',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <Calendar size={17} strokeWidth={2.2} />
        </span>

        <span style={{ width: '1px', height: '24px', backgroundColor: '#E2E8F0', flexShrink: 0 }} />

        <span style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '2px',
          textAlign: 'left',
          paddingRight: '2px'
        }}>
          <span style={{
            fontSize: '10px',
            fontWeight: '800',
            color: '#64748B',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            lineHeight: 1
          }}>
            YEAR
          </span>
          <span style={{
            fontSize: '13.5px',
            fontWeight: '800',
            color: '#0F172A',
            lineHeight: 1.2,
            whiteSpace: 'nowrap'
          }}>
            {yearDisplayText}
          </span>
        </span>

        <span style={{
          width: '28px',
          height: '28px',
          borderRadius: '9999px',
          backgroundColor: yearActive ? '#DBEAFE' : '#F1F5F9',
          color: '#14245C',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          marginLeft: '2px',
          transition: 'background-color 0.15s ease'
        }}>
          <ChevronDown
            size={15}
            strokeWidth={2.4}
            style={{
              transform: yearActive ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.18s ease'
            }}
          />
        </span>
      </button>

      {/* 2. MONTH Advanced Pill Trigger */}
      <button
        ref={monthBtnRef}
        type="button"
        className="year-month-filter-btn"
        disabled={disabled}
        aria-label="Filter by month"
        aria-haspopup="listbox"
        aria-expanded={monthActive}
        onClick={() => toggleMenu('month')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '10px',
          padding: '6px 10px 6px 8px',
          minHeight: '46px',
          borderRadius: '16px',
          backgroundColor: '#FFFFFF',
          border: monthActive
            ? '1.5px solid #A78BFA'
            : (isDark ? '1.5px solid rgba(196, 181, 253, 0.9)' : '1.5px solid #DDD6FE'),
          boxShadow: monthActive
            ? '0 8px 22px rgba(109, 40, 217, 0.2), 0 0 0 3px rgba(124, 58, 237, 0.12)'
            : '0 4px 14px rgba(109, 40, 217, 0.09)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          transition: 'all 0.18s ease',
          outline: 'none'
        }}
      >
        <span style={{
          width: '32px',
          height: '32px',
          borderRadius: '10px',
          backgroundColor: '#F3E8FF',
          color: '#6D28D9',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <CalendarDays size={17} strokeWidth={2.2} />
        </span>

        <span style={{ width: '1px', height: '24px', backgroundColor: '#E2E8F0', flexShrink: 0 }} />

        <span style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '2px',
          textAlign: 'left',
          paddingRight: '2px'
        }}>
          <span style={{
            fontSize: '10px',
            fontWeight: '800',
            color: '#64748B',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            lineHeight: 1
          }}>
            MONTH
          </span>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '13.5px',
            fontWeight: '800',
            color: '#0F172A',
            lineHeight: 1.2,
            whiteSpace: 'nowrap'
          }}>
            <span>{monthBaseLabel}</span>
            {monthBadge && (
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '11px',
                fontWeight: '800',
                padding: '1px 7px',
                borderRadius: '9999px',
                backgroundColor: isMonthLockedBadge ? '#FBE3E3' : '#F3E8FF',
                color: isMonthLockedBadge ? '#A32626' : '#5B21B6'
              }}>
                {isMonthLockedBadge && <Lock size={10} />}
                <span>{monthBadge}</span>
              </span>
            )}
          </span>
        </span>

        <span style={{
          width: '28px',
          height: '28px',
          borderRadius: '9999px',
          backgroundColor: monthActive ? '#EDE9FE' : '#F5F3FF',
          color: '#5B21B6',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          marginLeft: '2px',
          transition: 'background-color 0.15s ease'
        }}>
          <ChevronDown
            size={15}
            strokeWidth={2.4}
            style={{
              transform: monthActive ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.18s ease'
            }}
          />
        </span>
      </button>

      {/* 3. Portal Floating Dropdown Menu */}
      {openMenu && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          aria-label={openMenu === 'year' ? 'Select year' : 'Select month'}
          style={{
            position: 'fixed',
            ...(menuPos.openUpward
              ? { bottom: `${menuPos.anchorBottom}px` }
              : { top: `${menuPos.top}px` }),
            left: `${menuPos.left}px`,
            minWidth: `${menuPos.minWidth}px`,
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: `${menuPos.maxHeight}px`,
            overflowY: 'auto',
            zIndex: 9999,
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            border: `1.5px solid ${openMenu === 'year' ? '#BFDBFE' : '#DDD6FE'}`,
            boxShadow: '0 18px 42px rgba(16, 24, 58, 0.16), 0 4px 12px rgba(16, 24, 58, 0.06)',
            padding: '6px',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}
        >
          <div style={{
            padding: '6px 10px 6px',
            marginBottom: '4px',
            borderBottom: '1px solid #F1F5F9',
            fontSize: '10px',
            fontWeight: '800',
            color: '#64748B',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <span>{openMenu === 'year' ? 'Select Year' : 'Select Month'}</span>
            {openMenu === 'month' && (
              <span style={{
                color: '#6D28D9',
                backgroundColor: '#F3E8FF',
                padding: '1px 7px',
                borderRadius: '9999px',
                fontSize: '10px'
              }}>
                {selectedYear === 'all' ? 'All Years' : selectedYear}
              </span>
            )}
          </div>

          {openMenu === 'year' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {[
                { key: 'all', label: 'All Years', meta: `${periods.length} total` },
                ...years.map((y) => {
                  const cnt = (periods || []).filter((p) => extractPeriodYear(p) === y).length;
                  return {
                    key: y,
                    label: y,
                    meta: `${cnt} ${cnt === 1 ? 'month' : 'months'}`
                  };
                })
              ].map((opt) => {
                const isSel = selectedYear === opt.key;
                const isHover = hoveredKey === `y-${opt.key}`;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    onMouseEnter={() => setHoveredKey(`y-${opt.key}`)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => handleYearChange(opt.key)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '9px 11px',
                      borderRadius: '11px',
                      border: 'none',
                      backgroundColor: isSel ? '#EFF6FF' : (isHover ? '#F8FAFC' : 'transparent'),
                      color: isSel ? '#1D4ED8' : '#0F172A',
                      fontSize: '13px',
                      fontWeight: isSel ? '800' : '700',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.12s ease'
                    }}
                  >
                    <span>{opt.label}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        backgroundColor: isSel ? '#DBEAFE' : '#F1F5F9',
                        color: isSel ? '#1E40AF' : '#64748B'
                      }}>
                        {opt.meta}
                      </span>
                      {isSel && <Check size={14} strokeWidth={2.5} color="#1D4ED8" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {openMenu === 'month' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {allowAll && (() => {
                const isHover = hoveredKey === 'm-all';
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isAllMonths}
                    onMouseEnter={() => setHoveredKey('m-all')}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => handleMonthChange('all')}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '9px 11px',
                      borderRadius: '11px',
                      border: 'none',
                      backgroundColor: isAllMonths ? '#F5F3FF' : (isHover ? '#F8FAFC' : 'transparent'),
                      color: isAllMonths ? '#5B21B6' : '#0F172A',
                      fontSize: '13px',
                      fontWeight: isAllMonths ? '800' : '700',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <span>{allLabel}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        backgroundColor: isAllMonths ? '#EDE9FE' : '#F1F5F9',
                        color: isAllMonths ? '#6D28D9' : '#64748B'
                      }}>
                        Combined
                      </span>
                      {isAllMonths && <Check size={14} strokeWidth={2.5} color="#6D28D9" />}
                    </span>
                  </button>
                );
              })()}

              {filteredPeriods.length === 0 && (
                <div style={{
                  padding: '14px 12px',
                  textAlign: 'center',
                  fontSize: '12.5px',
                  fontWeight: '600',
                  color: '#64748B'
                }}>
                  No billing periods available
                </div>
              )}

              {filteredPeriods.map((p) => {
                const isSel = !isAllMonths && String(p.id) === String(activePeriod);
                const isHover = hoveredKey === `m-${p.id}`;
                const baseLabel = p.period_label || p.label || p.period_code || `Month ${p.id}`;
                const yr = extractPeriodYear(p);
                const showYrTag = selectedYear === 'all' && yr && !String(baseLabel).includes(yr) && !String(baseLabel).includes(`'${yr.slice(-2)}`);
                const badge = typeof getPeriodBadge === 'function' ? getPeriodBadge(p) : '';
                const isLocked = String(badge || '').toLowerCase() === 'locked';

                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    onMouseEnter={() => setHoveredKey(`m-${p.id}`)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => handleMonthChange(String(p.id))}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      padding: '9px 11px',
                      borderRadius: '11px',
                      border: 'none',
                      backgroundColor: isSel ? '#F5F3FF' : (isHover ? '#F8FAFC' : 'transparent'),
                      color: isSel ? '#5B21B6' : '#0F172A',
                      fontSize: '13px',
                      fontWeight: isSel ? '800' : '700',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.12s ease'
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span>{baseLabel}</span>
                      {showYrTag && (
                        <span style={{
                          fontSize: '10.5px',
                          fontWeight: '700',
                          color: '#64748B',
                          backgroundColor: '#F1F5F9',
                          padding: '1px 6px',
                          borderRadius: '6px'
                        }}>
                          {yr}
                        </span>
                      )}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      {badge && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '11px',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          backgroundColor: isLocked ? '#FBE3E3' : (isSel ? '#EDE9FE' : '#F1F5F9'),
                          color: isLocked ? '#A32626' : (isSel ? '#6D28D9' : '#334155')
                        }}>
                          {isLocked && <Lock size={10} />}
                          <span>{badge}</span>
                        </span>
                      )}
                      {isSel && <Check size={14} strokeWidth={2.5} color="#6D28D9" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
