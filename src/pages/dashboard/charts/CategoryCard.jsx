import React, { useState } from 'react';
import { Eye, X } from 'lucide-react';
import { formatPeriodLabel } from '../../../utils/formatters';

/**
 * CategoryCard Component
 * 4. Category cards grid:
 *  - Top row: coloured dot + category name on left, "xx.x% of total" on right in muted text
 *  - Big amount (~24px, bold) = category total for selection
 *  - Mini sparkline (46px tall), one bar per month, bar height relative to that category's max month.
 *    Selected month: full opacity (1). Others: 28% opacity (0.28). "All months": all full opacity.
 *    Tooltip: "<Month>: ₹<full value>"
 *  - "▾ details" hint at bottom right
 *  - On click expands in place (with dashed divider) to show line items with thin 7px progress bars
 *  - Lift card by 2px on hover
 *  - Keyboard focusable (Enter / Space toggles)
 */
export default function CategoryCard({
  category,
  periods = [],
  selectedPeriod = 'all',
  selectedAmount = 0,
  selectedPercent = 0,
  monthlyAmounts = {},
  maxMonthlyAmount = 1,
  isExpanded = false,
  onToggleExpand,
  formatCompact = (v) => String(v),
  formatFull = (v) => String(v),
  hidePercentage = false,
  hideDetails = false,
  remarksDraft = {}
}) {
  const color = category.color || '#5b5bf0';
  const categoryName = category.categoryName || category.name || 'Category';
  const items = category.items || [];
  const [hoveredBarPeriod, setHoveredBarPeriod] = useState(null);
  const [showTrendModal, setShowTrendModal] = useState(false);

  // Compute last 3 months ending at selectedPeriod (or latest 3 months if 'all')
  const lastThreePeriods = (() => {
    if (!Array.isArray(periods) || periods.length === 0) return [];
    if (selectedPeriod === 'all') {
      return periods.slice(-3);
    }
    const selIdx = periods.findIndex((p) => String(p.id) === String(selectedPeriod));
    if (selIdx === -1) return periods.slice(-3);
    const startIdx = Math.max(0, selIdx - 2);
    return periods.slice(startIdx, selIdx + 1);
  })();

  const isAllMonths = selectedPeriod === 'all';

  // Identify whether this category represents Person counts (not currency)
  const isPersonCategory = Boolean(
    category.isPersonCategory ||
    (categoryName && (
      categoryName.toLowerCase() === 'person' ||
      categoryName.toLowerCase() === 'persons' ||
      categoryName.toLowerCase() === 'total person' ||
      categoryName.toLowerCase() === 'total persons' ||
      categoryName.toLowerCase() === 'headcount' ||
      categoryName.toLowerCase() === 'students' ||
      categoryName.toLowerCase() === 'census' ||
      categoryName.toLowerCase().includes('resident occupants')
    ) && !categoryName.toLowerCase().includes('cost'))
  );

  // Identify whether this category represents Cost Per Occupant (already Monthly in Hostel)
  const isCostPerOccupant = Boolean(
    categoryName && categoryName.toLowerCase().includes('cost per occupant')
  );

  // Identify whether this category represents Daily Cost Per Person (Food)
  const isCostPerPerson = Boolean(
    !isCostPerOccupant && (
      category.isCostPerPerson ||
      (categoryName && (
        categoryName.toLowerCase().includes('cost per person') ||
        categoryName.toLowerCase().includes('cost/person') ||
        categoryName.toLowerCase().includes('cost / person') ||
        categoryName.toLowerCase().includes('per student cost')
      ))
    )
  );

  const isNonAdditiveCategory = isPersonCategory || isCostPerPerson || isCostPerOccupant || Boolean(category.isExcluded);

  const getDaysInPeriod = (p) => {
    if (!p) return 30;
    if (p.operating_days) return Number(p.operating_days);
    if (p.days) return Number(p.days);
    const label = String(p.period_label || p.period_code || '').toLowerCase();
    if (label.includes('jan') || label.includes('mar') || label.includes('may') || label.includes('jul') || label.includes('aug') || label.includes('oct') || label.includes('dec')) {
      return 31;
    }
    if (label.includes('feb')) return 28;
    return 30;
  };

  const currentPeriodObj = periods.find(p => String(p.id) === String(selectedPeriod));
  const currentDays = getDaysInPeriod(currentPeriodObj);

  const isPersonItem = (itName = '') => {
    if (isPersonCategory) return true;
    const n = String(itName || '').toLowerCase().trim();
    if (n.includes('cost')) return false;
    return (
      n.includes('student') ||
      n.includes('staff count') ||
      n.includes('staffs count') ||
      n.includes('headcount') ||
      n.includes('person count') ||
      n === 'person' ||
      (n === 'others' && isPersonCategory)
    );
  };

  const isNonAdditiveItem = (itName = '') => {
    if (isNonAdditiveCategory) return true;
    const n = String(itName || '').toLowerCase().trim();
    return (
      n.includes('student') ||
      n.includes('staff count') ||
      n.includes('staffs count') ||
      n.includes('cost per person') ||
      n.includes('cost/person') ||
      n.includes('cost / person') ||
      n.includes('per person') ||
      n.includes('per occupant') ||
      n.includes('per student') ||
      n.includes('headcount') ||
      n.includes('census') ||
      n === 'others' ||
      n === 'person'
    );
  };

  const formatPerson = (val) => {
    if (val === undefined || val === null || val === '' || isNaN(Number(val))) return '0';
    const num = Number(val);
    if (num === 0) return '0';
    return Math.round(num).toLocaleString('en-IN');
  };

  // Collect all user remarks/comments for a given period across items in this category
  const getMonthRemarks = (pId) => {
    const list = [];
    items.forEach((it) => {
      const chId = it.cost_head_id || it.id;
      const r = remarksDraft?.[chId]?.[pId] ??
                remarksDraft?.[chId]?.[String(pId)] ??
                it.remarks?.[pId] ??
                it.remarks?.[String(pId)];
      if (r && typeof r === 'string' && r.trim() && !r.startsWith('Entry via Operational Matrix') && !r.startsWith('Cloned from') && !r.startsWith('Re-cloned')) {
        list.push({
          itemName: it.description || it.name || 'Cost Head',
          text: r.trim()
        });
      }
    });
    return list;
  };

  // Keyboard accessibility
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggleExpand && onToggleExpand(category.categoryId);
    }
  };

  return (
    <>
    <div
      style={{
        backgroundColor: 'var(--bg-card, #ffffff)',
        borderRadius: '18px',
        border: '1px solid var(--border-card, #e6e8f2)',
        padding: '18px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        outline: 'none',
        transition: 'box-shadow 0.25s ease, border-color 0.25s ease',
        boxSizing: 'border-box'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.05)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div>
        {/* Top Row: Coloured Dot + Category Name on Left, % of Total on Right */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: '8px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflow: 'hidden'
          }}>
            <span
              style={{
                width: '9px',
                height: '9px',
                borderRadius: '50%',
                backgroundColor: color,
                flexShrink: 0
              }}
            />
            <span
              title={categoryName}
              style={{
                fontSize: '14px',
                fontWeight: '700',
                color: 'var(--text-main, #14172b)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {categoryName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {!hidePercentage && (
              <span style={{
                fontSize: '12px',
                fontWeight: '600',
                color: 'var(--text-muted, #6b7090)',
                flexShrink: 0
              }}>
                {selectedPercent > 0 ? `${selectedPercent.toFixed(1)}% of total` : '0.0% of total'}
              </span>
            )}
            {lastThreePeriods.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTrendModal(true);
                }}
                title="View last 3 months trend comparison"
                aria-label={`View last 3 months trend for ${categoryName}`}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  border: '1px solid #E1E6F2',
                  backgroundColor: '#F3F5FA',
                  color: '#14245C',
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

        {/* Big Amount: Category Total for Selection */}
        <div
          title={isAllMonths && isNonAdditiveCategory && !category?.allowAllMonthsValue ? 'Total not applicable across cycles' : (isPersonCategory ? formatPerson(selectedAmount) : formatFull(selectedAmount))}
          style={{
            marginTop: '4px'
          }}
        >
          {isAllMonths && isNonAdditiveCategory && !category?.allowAllMonthsValue ? (
            <div style={{
              fontSize: '24px',
              fontWeight: '800',
              letterSpacing: '-0.02em',
              color: 'var(--text-main, #14172b)',
              lineHeight: 1.25
            }}>
              —
            </div>
          ) : (
            selectedAmount > 0 ? (
              isCostPerPerson ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '24px',
                      fontWeight: '800',
                      letterSpacing: '-0.02em',
                      color: 'var(--text-main, #14172b)',
                      lineHeight: 1.25
                    }}>
                      {formatCompact(selectedAmount)}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted, #6b7090)' }}>
                      / per day
                    </span>
                    <span style={{
                      fontSize: '11.5px',
                      fontWeight: '800',
                      color: '#4f46e5',
                      backgroundColor: '#eef2ff',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      border: '1px solid #c7d2fe',
                      marginLeft: 'auto'
                    }}>
                      ≈ {formatCompact(Math.round(selectedAmount * currentDays * 10) / 10)} / mo
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted, #6b7090)', fontWeight: '600' }}>
                    Monthly: ₹{Math.round(selectedAmount * currentDays).toLocaleString('en-IN')} ({currentDays} days)
                  </div>
                </div>
              ) : isCostPerOccupant ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: '24px',
                    fontWeight: '800',
                    letterSpacing: '-0.02em',
                    color: 'var(--text-main, #14172b)',
                    lineHeight: 1.25
                  }}>
                    {formatCompact(selectedAmount)}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted, #6b7090)' }}>
                    / month
                  </span>
                </div>
              ) : (
                <div style={{
                  fontSize: '24px',
                  fontWeight: '800',
                  letterSpacing: '-0.02em',
                  color: 'var(--text-main, #14172b)',
                  lineHeight: 1.25
                }}>
                  {isPersonCategory ? formatPerson(selectedAmount) : formatCompact(selectedAmount)}
                </div>
              )
            ) : (
              <div style={{
                fontSize: '24px',
                fontWeight: '800',
                letterSpacing: '-0.02em',
                color: 'var(--text-main, #14172b)',
                lineHeight: 1.25
              }}>
                {isPersonCategory ? '0' : '—'}
              </div>
            )
          )}
        </div>

        {/* Monthly Trend Bars: Value on Top, Bar in Middle, Month Label Under */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '6px',
            marginTop: '12px',
            marginBottom: '8px',
            padding: '2px 0'
          }}
        >
          {periods.map((p, mIdx) => {
            const mVal = Number(monthlyAmounts[p.id] || 0);
            const isCurrentMonthSelected = String(selectedPeriod) === String(p.id);
            const isAllSelected = selectedPeriod === 'all';
            const opacity = (isAllSelected || isCurrentMonthSelected) ? 1 : 0.35;
            const safeMax = maxMonthlyAmount > 0 ? maxMonthlyAmount : 1;
            const barHeightPct = Math.min(100, Math.max(12, (mVal / safeMax) * 100));

            // Extract any remarks/comments for this month in this category
            const monthRemarks = getMonthRemarks(p.id);
            const hasRemarks = monthRemarks.length > 0;
            const remarkSummary = hasRemarks
              ? monthRemarks.map(m => `• ${m.itemName}: "${m.text}"`).join('\n')
              : 'No remarks recorded';
            const pDays = getDaysInPeriod(p);
            const formattedMonthVal = isCostPerPerson 
              ? `${formatFull(mVal)} / day`
              : (isPersonCategory ? formatPerson(mVal) : formatFull(mVal));
            const tooltipTitle = hasRemarks
              ? `${p.period_label || p.period_code}: ${formattedMonthVal}\n\n💬 Remarks / Comments:\n${remarkSummary}`
              : `${p.period_label || p.period_code}: ${formattedMonthVal}`;

            // Smart tooltip positioning so it never clips off-card
            const isFirstBar = mIdx === 0;
            const isLastBar = mIdx === periods.length - 1;
            let tooltipLeft = '50%';
            let tooltipTransform = 'translateX(-50%)';
            let tooltipRight = 'auto';

            if (isFirstBar) {
              tooltipLeft = '0';
              tooltipRight = 'auto';
              tooltipTransform = 'none';
            } else if (isLastBar) {
              tooltipLeft = 'auto';
              tooltipRight = '0';
              tooltipTransform = 'none';
            }

            return (
              <div
                key={p.id}
                title={tooltipTitle}
                onMouseEnter={() => setHoveredBarPeriod(p.id)}
                onMouseLeave={() => setHoveredBarPeriod(null)}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  minWidth: 0,
                  position: 'relative'
                }}
              >
                {/* Floating Tooltip Card with Remarks on Hover */}
                {hoveredBarPeriod === p.id && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: tooltipLeft,
                      right: tooltipRight,
                      transform: tooltipTransform,
                      marginBottom: '8px',
                      backgroundColor: '#0f172a',
                      color: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      fontSize: '11px',
                      zIndex: 100,
                      boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                      pointerEvents: 'none',
                      minWidth: '160px',
                      maxWidth: '260px',
                      whiteSpace: 'normal',
                      textAlign: 'left',
                      border: '1px solid #334155'
                    }}
                  >
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      borderBottom: '1px solid #334155',
                      paddingBottom: '5px',
                      marginBottom: '5px'
                    }}>
                      <span style={{ fontWeight: '800', color: '#94a3b8', fontSize: '11.5px' }}>
                        {p.period_label || p.period_code}
                        {formatPeriodLabel(p) !== (p.period_label || p.period_code) ? ` (${formatPeriodLabel(p)})` : ''}
                      </span>
                      <span style={{ fontWeight: '900', color: '#38bdf8', fontVariantNumeric: 'tabular-nums', fontSize: '12px' }}>
                        {formattedMonthVal}
                      </span>
                    </div>

                    {isCostPerPerson && mVal > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', fontSize: '11px', marginTop: '2px' }}>
                        <span style={{ color: '#94a3b8' }}>Monthly ({pDays} days):</span>
                        <span style={{ fontWeight: '800', color: '#a5b4fc' }}>
                          ₹{Math.round(mVal * pDays).toLocaleString('en-IN')} / mo
                        </span>
                      </div>
                    )}

                    <div style={{ marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '10px' }}>💬</span>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: '800',
                          color: hasRemarks ? '#fbbf24' : '#64748b',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em'
                        }}>
                          {hasRemarks ? 'Remarks / Notes:' : 'Remarks:'}
                        </span>
                      </div>

                      {hasRemarks ? (
                        monthRemarks.map((r, rIdx) => (
                          <div key={rIdx} style={{ fontSize: '10.5px', color: '#f1f5f9', lineHeight: '1.35', paddingLeft: '4px' }}>
                            <span style={{ fontWeight: '700', color: '#cbd5e1' }}>{r.itemName}: </span>
                            <span style={{ fontStyle: 'italic', color: '#fef08a' }}>"{r.text}"</span>
                          </div>
                        ))
                      ) : (
                        <span style={{ fontSize: '10px', color: '#64748b', fontStyle: 'italic', paddingLeft: '4px' }}>
                          No remarks recorded for {p.period_label || 'this month'}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Top: Value of that month */}
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    fontSize: '9.5px',
                    fontWeight: '700',
                    color: isCurrentMonthSelected ? color : 'var(--text-main, #14172b)',
                    opacity: opacity,
                    whiteSpace: 'nowrap',
                    lineHeight: 1,
                    fontVariantNumeric: 'tabular-nums',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%'
                  }}
                >
                  {hasRemarks && <span style={{ fontSize: '9px', lineHeight: 1 }} title="Has operational remarks">💬</span>}
                  <span>{mVal > 0 ? (isPersonCategory ? formatPerson(mVal) : formatCompact(mVal)) : (isPersonCategory ? '0' : '₹0')}</span>
                </span>

                {/* Middle Bar Container */}
                <div
                  style={{
                    width: '100%',
                    height: '42px',
                    display: 'flex',
                    alignItems: 'flex-end'
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${barHeightPct}%`,
                      backgroundColor: color,
                      opacity: opacity,
                      borderRadius: '4px 4px 2px 2px',
                      transition: 'height 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease'
                    }}
                  />
                </div>

                {/* Under: Month label */}
                <span
                  style={{
                    fontSize: periods.length > 8 ? '8.5px' : '9.5px',
                    fontWeight: isCurrentMonthSelected ? '800' : '600',
                    color: isCurrentMonthSelected ? color : 'var(--text-muted, #6b7090)',
                    opacity: opacity,
                    whiteSpace: 'nowrap',
                    lineHeight: 1,
                    marginTop: '2px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%'
                  }}
                  title={p.period_label || p.period_code}
                >
                  {formatPeriodLabel(p)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Line Items View - Hidden if hideDetails is true or category.hideDetails is true */}
      {!hideDetails && !category.hideDetails && (
        <div
          style={{
            marginTop: '14px',
            paddingTop: '14px',
            borderTop: '1px dashed var(--border-card, #e6e8f2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          {isCostPerPerson ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Daily Calculation Item */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px'
                }}>
                  <span style={{
                    color: 'var(--text-main, #14172b)',
                    fontWeight: '600',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <span>Cost Per Person / Day</span>
                  </span>
                  <span style={{
                    fontWeight: '700',
                    color: (isAllMonths && isNonAdditiveCategory) ? 'var(--text-muted, #6b7090)' : 'var(--text-main, #14172b)'
                  }}>
                    {isAllMonths && isNonAdditiveCategory ? '—' : `${formatCompact(selectedAmount)} / day`}
                  </span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '7px',
                    borderRadius: '9999px',
                    backgroundColor: 'var(--bg-pill, #eceefa)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: (!isAllMonths && selectedAmount > 0) ? '100%' : '0%',
                      height: '100%',
                      borderRadius: '9999px',
                      backgroundColor: color,
                      transition: 'width 0.45s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                  />
                </div>
              </div>

              {/* Monthly Calculation Item */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px'
                }}>
                  <span style={{
                    color: 'var(--text-main, #14172b)',
                    fontWeight: '600',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <span>Cost Per Person / Month ({isAllMonths ? 'Per Cycle' : `${currentDays} days`})</span>
                  </span>
                  <span style={{
                    fontWeight: '700',
                    color: (isAllMonths && isNonAdditiveCategory) ? 'var(--text-muted, #6b7090)' : '#4f46e5'
                  }}>
                    {isAllMonths && isNonAdditiveCategory ? '—' : `₹${Math.round(selectedAmount * currentDays).toLocaleString('en-IN')} / mo`}
                  </span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '7px',
                    borderRadius: '9999px',
                    backgroundColor: 'var(--bg-pill, #eceefa)',
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: (!isAllMonths && selectedAmount > 0) ? '100%' : '0%',
                      height: '100%',
                      borderRadius: '9999px',
                      backgroundColor: '#6366f1',
                      transition: 'width 0.45s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                  />
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--text-muted, #6b7090)', fontStyle: 'italic' }}>
              No individual line items
            </div>
          ) : (
            items.map((it) => {
              let itAmount = 0;
              const isNonAdditive = isNonAdditiveCategory || isNonAdditiveItem(it.description || it.name);

              if (isAllMonths) {
                itAmount = isNonAdditive ? 0 : Number(it.total || 0);
              } else {
                itAmount = Number(it.amounts?.[selectedPeriod] ?? it.amounts?.[String(selectedPeriod)] ?? 0);
              }

              const safeCategoryTotal = selectedAmount > 0 ? selectedAmount : 1;
              const itemSharePct = (isAllMonths && isNonAdditive)
                ? 0
                : (selectedAmount > 0 ? Math.min(100, Math.max(0, (itAmount / safeCategoryTotal) * 100)) : 0);
              const hasValue = (isAllMonths && isNonAdditive) ? false : itAmount > 0;

              // Collect remarks for this line item
              const itemRemarks = [];
              const chId = it.cost_head_id || it.id;
              if (selectedPeriod === 'all') {
                periods.forEach((p) => {
                  const pid = p.id;
                  const rText = remarksDraft?.[chId]?.[pid] ??
                                remarksDraft?.[chId]?.[String(pid)] ??
                                it.remarks?.[pid] ??
                                it.remarks?.[String(pid)];
                  if (rText && typeof rText === 'string' && rText.trim() && !rText.startsWith('Entry via Operational Matrix') && !rText.startsWith('Cloned from') && !rText.startsWith('Re-cloned')) {
                    itemRemarks.push({
                      periodLabel: p.period_label || p.period_code || pid,
                      text: rText.trim()
                    });
                  }
                });
              } else {
                const rText = remarksDraft?.[chId]?.[selectedPeriod] ??
                              remarksDraft?.[chId]?.[String(selectedPeriod)] ??
                              it.remarks?.[selectedPeriod] ??
                              it.remarks?.[String(selectedPeriod)];
                if (rText && typeof rText === 'string' && rText.trim() && !rText.startsWith('Entry via Operational Matrix') && !rText.startsWith('Cloned from') && !rText.startsWith('Re-cloned')) {
                  const pObj = periods.find(p => String(p.id) === String(selectedPeriod));
                  itemRemarks.push({
                    periodLabel: pObj?.period_label || pObj?.period_code || selectedPeriod,
                    text: rText.trim()
                  });
                }
              }

              const hasItemRemarks = itemRemarks.length > 0;
              const thisItemIsPerson = isPersonItem(it.description || it.name);
              const formattedItemFull = thisItemIsPerson ? formatPerson(itAmount) : formatFull(itAmount);
              const formattedItemCompact = thisItemIsPerson ? formatPerson(itAmount) : formatCompact(itAmount);

              const itemTooltip = (isAllMonths && isNonAdditive)
                ? `${it.description || it.name}: Total not applicable across cycles`
                : (hasItemRemarks
                    ? `${it.description || it.name}: ${formattedItemFull}\n\n💬 Remarks: ${itemRemarks.map(r => `[${r.periodLabel}] "${r.text}"`).join('; ')}`
                    : `${it.description || it.name}: ${formattedItemFull}`);

              return (
                <div key={it.cost_head_id || it.id || it.description} title={itemTooltip} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '12.5px'
                  }}>
                    <span style={{
                      color: 'var(--text-main, #14172b)',
                      fontWeight: '500',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: '65%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      {hasItemRemarks && <span style={{ fontSize: '10px' }} title="Has remark">💬</span>}
                      <span>{it.description || it.name}</span>
                    </span>
                    <span
                      style={{
                        fontWeight: '700',
                        color: (isAllMonths && isNonAdditive) ? 'var(--text-muted, #6b7090)' : (hasValue ? 'var(--text-main, #14172b)' : 'var(--text-muted, #6b7090)')
                      }}
                    >
                      {isAllMonths && isNonAdditive
                        ? '—'
                        : (hasValue ? formattedItemCompact : (thisItemIsPerson ? '0' : '—'))}
                    </span>
                  </div>

                  {/* Thin 7px Progress Bar */}
                  <div
                    style={{
                      width: '100%',
                      height: '7px',
                      borderRadius: '9999px',
                      backgroundColor: 'var(--bg-pill, #eceefa)',
                      overflow: 'hidden'
                    }}
                  >
                    <div
                      title={`${it.description}: ${itemSharePct.toFixed(1)}% of ${categoryName}`}
                      style={{
                        width: hasValue ? `${itemSharePct}%` : '0%',
                        height: '100%',
                        borderRadius: '9999px',
                        backgroundColor: color,
                        transition: 'width 0.45s cubic-bezier(0.4, 0, 0.2, 1)'
                      }}
                    />
                  </div>

                  {/* Inline Remark Pill if Present */}
                  {hasItemRemarks && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '11px',
                      color: '#92400e',
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '5px',
                      padding: '2px 8px',
                      marginTop: '2px'
                    }}>
                      <span style={{ fontSize: '9px' }}>💬</span>
                      <span style={{ fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {itemRemarks.map(r => `${r.periodLabel ? `${r.periodLabel}: ` : ''}"${r.text}"`).join(' • ')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>

    {/* Last 3 Months Trend Modal */}
    {showTrendModal && (
      <div
        onClick={() => setShowTrendModal(false)}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(16, 24, 58, 0.55)',
          backdropFilter: 'blur(3px)',
          zIndex: 1200,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #E1E6F2',
            width: '100%',
            maxWidth: '680px',
            maxHeight: '88vh',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 24px 60px rgba(20, 36, 92, 0.25)',
            fontFamily: "'Plus Jakarta Sans', sans-serif"
          }}
        >
          {(() => {
            const vals = lastThreePeriods.map((p) => Number(monthlyAmounts?.[p.id] ?? monthlyAmounts?.[String(p.id)] ?? 0));
            const formatVal = (v) => (isPersonCategory ? formatPerson(v) : formatCompact(v));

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
            const count = lastThreePeriods.length;
            const baselineY = padTop + plotH;

            const pts = lastThreePeriods.map((p, idx) => {
              const x = count === 1 ? padX + plotW / 2 : padX + (idx * plotW) / (count - 1);
              const y = padTop + plotH - ((vals[idx] - minV) / spanV) * plotH;
              return { x, y, val: vals[idx], label: formatPeriodLabel(p) };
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

            const uid = String(category.id || categoryName).replace(/[^a-zA-Z0-9]/g, '');
            const gradId = `trend-grad-${uid}`;
            const glowId = `trend-glow-${uid}`;

            return (
              <>
                {/* Top Accent Strip */}
                <div style={{
                  height: '5px',
                  width: '100%',
                  background: `linear-gradient(90deg, ${color}, #14245C)`
                }} />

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
                        {categoryName} — Last {lastThreePeriods.length} Months Trend
                      </h3>
                      <p style={{ margin: '2px 0 0 0', fontSize: '12px', fontWeight: '600', color: '#64748B' }}>
                        Comparing {lastThreePeriods.map((p) => formatPeriodLabel(p)).join(' → ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTrendModal(false)}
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

                {/* Redesigned Chart Body */}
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
                      aria-label={`${categoryName} last ${count} months trend chart`}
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

                      {/* Subtle horizontal gridlines */}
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

                      {/* Vertical drop guides from each point to baseline */}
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

                      {/* Smooth Area Fill */}
                      {smoothAreaPath && (
                        <path
                          d={smoothAreaPath}
                          fill={`url(#${gradId})`}
                        />
                      )}

                      {/* Smooth Cubic Bezier Trend Line */}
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

                      {/* Data points + Pill Callouts + Month Capsules */}
                      {pts.map((pt, idx) => {
                        const isLatest = idx === pts.length - 1;
                        const labelText = formatVal(pt.val);
                        const fullText = isPersonCategory ? formatPerson(pt.val) : formatFull(pt.val);
                        return (
                          <g key={idx}>
                            <title>{`${pt.label}: ${fullText}`}</title>
                            {isLatest && (
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={14}
                                fill={color}
                                opacity="0.14"
                              />
                            )}
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isLatest ? 7 : 5.5}
                              fill={isLatest ? color : '#ffffff'}
                              stroke={color}
                              strokeWidth="3"
                            />

                            {/* Value Pill above node */}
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

                            {/* Month Capsule below baseline */}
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
              </>
            );
          })()}
        </div>
      </div>
    )}
    </>
  );
}
