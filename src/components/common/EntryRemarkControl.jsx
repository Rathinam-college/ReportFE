import React from 'react';
import { MessageSquare } from 'lucide-react';

/**
 * Compact toggle button for opening/indicating an inline operational remark on a row.
 */
export function RemarkToggleButton({
  hasRemark = false,
  onClick,
  periodLabel = 'Focus Month',
  currentRemark = '',
  itemLabel = 'item'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={hasRemark ? `Operational note: "${currentRemark}" (click to view/edit)` : `Add operational remark / note for ${periodLabel}`}
      aria-label={`Note for ${itemLabel}`}
      style={{
        background: hasRemark ? '#fffbeb' : 'transparent',
        border: hasRemark ? '1px solid #fde68a' : '1px solid transparent',
        borderRadius: '8px',
        cursor: 'pointer',
        padding: '5px 7px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        color: hasRemark ? '#b45309' : 'var(--text-muted, #94a3b8)',
        transition: 'all 0.15s ease',
        flexShrink: 0
      }}
    >
      <MessageSquare size={13} fill={hasRemark ? '#f59e0b' : 'none'} />
      {hasRemark && (
        <span style={{ fontSize: '10px', fontWeight: '800', lineHeight: 1 }}>
          Note
        </span>
      )}
    </button>
  );
}

/**
 * Expandable inline note input bar placed under a card/row when active or populated.
 */
export function RemarkNoteBar({
  value = '',
  onChange,
  onClear,
  onClose,
  disabled = false,
  periodLabel = 'Focus Month',
  placeholder = 'Add remark / comment...'
}) {
  const hasRemark = Boolean(value && typeof value === 'string' && value.trim().length > 0);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        padding: '4px 9px',
        borderRadius: '8px',
        backgroundColor: hasRemark ? '#fffdf5' : '#f8fafc',
        border: hasRemark ? '1px solid #fde68a' : '1px dashed #cbd5e1',
        marginTop: '2px',
        marginBottom: '2px',
        transition: 'all 0.15s ease'
      }}
    >
      <span style={{ fontSize: '11px', flexShrink: 0 }} title="Operational Note">💬</span>
      <span style={{ fontSize: '10.5px', fontWeight: '700', color: hasRemark ? '#b45309' : '#64748b', whiteSpace: 'nowrap' }}>
        {periodLabel} Note:
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: '11.5px',
          fontWeight: '500',
          color: hasRemark ? '#78350f' : '#1e293b',
          backgroundColor: 'transparent',
          border: 'none',
          outline: 'none'
        }}
      />
      {hasRemark ? (
        <button
          type="button"
          onClick={() => onClear && onClear()}
          disabled={disabled}
          title="Clear note"
          style={{
            background: 'none',
            border: 'none',
            cursor: disabled ? 'not-allowed' : 'pointer',
            color: '#d97706',
            fontSize: '11px',
            fontWeight: '700',
            padding: '2px 4px',
            borderRadius: '4px'
          }}
        >
          ✕
        </button>
      ) : onClose ? (
        <button
          type="button"
          onClick={onClose}
          title="Close note"
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#94a3b8',
            fontSize: '11px',
            padding: '2px 4px'
          }}
        >
          ✕
        </button>
      ) : null}
    </div>
  );
}

/**
 * Compact single-line remark input used inside spreadsheet table "Remarks" columns.
 */
export function RemarkInlineInput({
  value = '',
  onChange,
  disabled = false,
  placeholder = 'Optional remark...',
  ariaLabel = 'Remark'
}) {
  const hasValue = Boolean(value && String(value).trim().length > 0);
  return (
    <input
      type="text"
      aria-label={ariaLabel}
      value={value || ''}
      onChange={(e) => onChange && onChange(e.target.value)}
      disabled={disabled}
      placeholder={disabled ? '' : placeholder}
      style={{
        width: '100%',
        minWidth: '140px',
        padding: '6px 9px',
        borderRadius: '7px',
        border: hasValue ? '1px solid #f59e0b' : '1px solid #cbd5e1',
        backgroundColor: disabled ? '#f8fafc' : (hasValue ? '#fffdf5' : '#ffffff'),
        color: disabled ? '#64748b' : '#1e293b',
        fontSize: '12px',
        fontWeight: hasValue ? '600' : '500',
        outline: 'none',
        boxSizing: 'border-box'
      }}
    />
  );
}

/**
 * Month-level summary remark box placed at the bottom of monthly entry pages.
 */
export function MonthRemarksSection({
  title = 'Monthly Operational Remarks (Optional)',
  value = '',
  onChange,
  disabled = false,
  placeholder = 'Add overall remarks, variance notes, or audit observations for this month...'
}) {
  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '14px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        boxShadow: '0 2px 8px rgba(20, 36, 92, 0.03)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MessageSquare size={15} color="#d97706" />
        <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>
          {title}
        </span>
      </div>
      <textarea
        rows={2}
        value={value || ''}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        placeholder={disabled ? 'Month is locked (read-only)' : placeholder}
        style={{
          width: '100%',
          padding: '8px 12px',
          borderRadius: '10px',
          border: '1px solid #cbd5e1',
          backgroundColor: disabled ? '#f8fafc' : '#fffdf9',
          color: '#1e293b',
          fontSize: '12.5px',
          fontFamily: 'inherit',
          resize: 'vertical',
          outline: 'none',
          boxSizing: 'border-box'
        }}
      />
    </div>
  );
}
