import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ShoppingCart, Plus, Save, RefreshCw, Copy, Trash2, CheckCircle2, AlertCircle, Lock, FileSpreadsheet
} from 'lucide-react';
import MonthlyAttachmentsDashboardSection from '../../components/attachments/MonthlyAttachmentsDashboardSection';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import { canUserAccessPurchaseTeam } from '../../utils/permissions';

const DEFAULT_SUMMARY1_ROWS = [
  { s_no: '1', description: 'No. of PR received', qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '2', description: 'No. of PR Pending', qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '2', description: 'No. of PR closed', qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '3', description: "No. of PO's released for the month", qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '4', description: 'Supply Pending PO', qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '5', description: 'Waiting for Approval PO', qty_value: '', uom: 'Nos', remarks: '' },
  { s_no: '6', description: 'PO released  value for the month INR', qty_value: '', uom: 'INR', remarks: '' },
  { s_no: '7', description: 'Rejection (Quality issue) .......... Nos  and Cost of poor quality in INR ............../-', qty_value: '', uom: 'INR', remarks: '' },
  { s_no: '8', description: 'Long time pending items (if any delay in delivery)..........', qty_value: '', uom: 'INR', remarks: '' },
];

const applyPrPendingFormula = (list) => {
  if (!Array.isArray(list)) return list;
  const recRow = list.find((r) => String(r.description || '').trim().toLowerCase() === 'no. of pr received');
  const closedRow = list.find((r) => String(r.description || '').trim().toLowerCase() === 'no. of pr closed');
  if (!recRow || !closedRow) return list;
  const recVal = parseFloat(recRow.qty_value);
  const closedVal = parseFloat(closedRow.qty_value);
  if (Number.isNaN(recVal) || Number.isNaN(closedVal)) return list;
  const pendingVal = recVal - closedVal;
  const formatted = String(Number.isInteger(pendingVal) ? pendingVal : Number(pendingVal.toFixed(2)));
  return list.map((r) =>
    String(r.description || '').trim().toLowerCase() === 'no. of pr pending'
      ? { ...r, qty_value: formatted }
      : r
  );
};

export default function PurchaseSpreadsheetEntry({
  activePeriodObj,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  fetchData,
  setShowAddMonthModal,
  currentUser = null,
  permissions = [],
  userPermissions = []
}) {
  const periods = computedMatrix?.periods || [];
  const isClosed = !!activePeriodObj?.is_closed;

  const [activePage, setActivePage] = useState(1);
  const [activeTeam, setActiveTeam] = useState('A'); // 'A' | 'B' | 'all'

  const canTeamA = useMemo(
    () => canUserAccessPurchaseTeam(currentUser, 'A', permissions, userPermissions),
    [currentUser, permissions, userPermissions]
  );
  const canTeamB = useMemo(
    () => canUserAccessPurchaseTeam(currentUser, 'B', permissions, userPermissions),
    [currentUser, permissions, userPermissions]
  );
  const hasAnyTeam = canTeamA || canTeamB;
  const availableTeams = useMemo(() => {
    const list = [];
    if (canTeamA) list.push({ id: 'A', label: 'Team A' });
    if (canTeamB) list.push({ id: 'B', label: 'Team B' });
    if (canTeamA && canTeamB) list.push({ id: 'all', label: 'Total (Dashboard)' });
    return list;
  }, [canTeamA, canTeamB]);
  const isTeamAllowed =
    (activeTeam === 'A' && canTeamA) ||
    (activeTeam === 'B' && canTeamB) ||
    (activeTeam === 'all' && canTeamA && canTeamB);
  const isReadOnly = isClosed || activeTeam === 'all' || !isTeamAllowed;
  const [rows, setRows] = useState([]);
  const [summary2Rows, setSummary2Rows] = useState([]);
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [previousRows, setPreviousRows] = useState([]);
  const [previousSummary2Rows, setPreviousSummary2Rows] = useState([]);
  const [valueUnit, setValueUnit] = useState('lakh'); // 'lakh' | 'inr'
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadCurrentPage = useCallback(async (pid, pageNum = activePage, team = activeTeam) => {
    if (!pid) {
      if (pageNum === 1) setRows(DEFAULT_SUMMARY1_ROWS);
      else setSummary2Rows([]);
      setPreviousPeriod(null);
      setPreviousRows([]);
      setPreviousSummary2Rows([]);
      return;
    }
    setLoading(true);
    try {
      const uidQs = currentUser?.id ? `&user_id=${encodeURIComponent(currentUser.id)}` : '';
      const url = pageNum === 1
        ? `/api/purchase/summary1?period_id=${pid}&page_no=1&team=${team}&include_template=true${uidQs}`
        : `/api/purchase/summary2?period_id=${pid}&team=${team}&include_template=true${uidQs}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to load Purchase Summary ${pageNum}`);
      const data = await res.json();
      setPreviousPeriod(data.previous_period || null);
      setValueUnit(data.value_unit || (team === 'B' ? 'inr' : 'lakh'));
      if (pageNum === 1) {
        const rawRows = Array.isArray(data.rows) && data.rows.length > 0 ? data.rows : DEFAULT_SUMMARY1_ROWS;
        setRows(applyPrPendingFormula(rawRows));
        setPreviousRows(Array.isArray(data.previous_rows) ? data.previous_rows : []);
      } else {
        setSummary2Rows(Array.isArray(data.rows) ? data.rows : []);
        setPreviousSummary2Rows(Array.isArray(data.previous_rows) ? data.previous_rows : []);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || `Could not load Purchase Summary ${pageNum}` });
    } finally {
      setLoading(false);
    }
  }, [activePage, activeTeam, currentUser?.id]);

  useEffect(() => {
    if (!hasAnyTeam) return;
    if (!isTeamAllowed) {
      setActiveTeam(canTeamA ? 'A' : 'B');
    }
  }, [hasAnyTeam, isTeamAllowed, canTeamA]);

  useEffect(() => {
    if (!hasAnyTeam || !isTeamAllowed) return;
    if (editingPeriodId) {
      loadCurrentPage(editingPeriodId, activePage, activeTeam);
    } else if (periods.length > 0) {
      setEditingPeriodId?.(periods[periods.length - 1].id);
    }
  }, [hasAnyTeam, isTeamAllowed, editingPeriodId, activePage, activeTeam, periods, loadCurrentPage, setEditingPeriodId]);

  const handleCellChange = (idx, field, value) => {
    if (isReadOnly) return;
    setRows((prev) => applyPrPendingFormula(prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))));
  };

  const handleSummary2Change = (idx, field, value) => {
    if (isReadOnly) return;
    setSummary2Rows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = () => {
    if (isReadOnly) return;
    if (activePage === 1) {
      setRows((prev) => [
        ...prev,
        { s_no: String(prev.length + 1), description: '', qty_value: '0', uom: 'Nos', remarks: '' },
      ]);
    } else {
      setSummary2Rows((prev) => [
        ...prev,
        { sl: String(prev.length + 1), department: '', po_count: 0, po_value_lakh: 0 },
      ]);
    }
  };

  const persistRows = async (pageNum, rowsToSave, options = {}) => {
    if (!editingPeriodId || isReadOnly) return false;
    setSaving(true);
    setStatusMsg(null);
    try {
      if (pageNum === 1) {
        const res = await fetch('/api/purchase/summary1/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            period_id: Number(editingPeriodId),
            page_no: 1,
            team: activeTeam,
            summary_name: 'Summary 1',
            user_id: currentUser?.id || null,
            updated_by: currentUser?.username || '',
            rows: rowsToSave.map((r) => ({
              s_no: String(r.s_no ?? ''),
              description: String(r.description ?? ''),
              qty_value: String(r.qty_value ?? ''),
              uom: String(r.uom ?? ''),
              remarks: String(r.remarks ?? ''),
            })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.detail || 'Save failed');
        setRows(applyPrPendingFormula(Array.isArray(data.rows) ? data.rows : rowsToSave));
      } else {
        const res = await fetch('/api/purchase/summary2/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            period_id: Number(editingPeriodId),
            team: activeTeam,
            user_id: currentUser?.id || null,
            updated_by: currentUser?.username || '',
            rows: rowsToSave.map((r) => ({
              sl: String(r.sl ?? ''),
              department: String(r.department ?? ''),
              po_count: Number(r.po_count || 0),
              po_value_lakh: Number(r.po_value_lakh || 0),
            })),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.detail || 'Save failed');
        setSummary2Rows(Array.isArray(data.rows) ? data.rows : rowsToSave);
      }
      setStatusMsg({
        type: 'success',
        text: options.successText || `Saved Team ${activeTeam} Page ${pageNum} (Summary ${pageNum}) for ${activePeriodObj?.period_label || 'selected month'}.`,
      });
      fetchData?.('purchase');
      return true;
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: options.errorPrefix ? `${options.errorPrefix}: ${err.message || 'Request failed'}` : (err.message || `Failed to save Summary ${pageNum}`),
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRow = async (idx) => {
    if (isReadOnly || saving) return;
    if (activePage === 1) {
      const removed = rows[idx];
      if (!removed) return;
      const nextRows = rows.filter((_, i) => i !== idx);
      const label = String(removed.description || '').trim();
      if (!removed.id && !label) {
        setRows(nextRows);
        setStatusMsg({ type: 'success', text: 'Unsaved blank row removed.' });
        return;
      }
      await persistRows(1, nextRows, {
        successText: label ? `Deleted "${label}" from database.` : 'Row deleted from database.',
        errorPrefix: 'Delete failed (row kept)',
      });
    } else {
      const removed = summary2Rows[idx];
      if (!removed) return;
      const nextRows = summary2Rows.filter((_, i) => i !== idx);
      const label = String(removed.department || '').trim();
      if (!removed.id && !label) {
        setSummary2Rows(nextRows);
        setStatusMsg({ type: 'success', text: 'Unsaved blank row removed.' });
        return;
      }
      await persistRows(2, nextRows, {
        successText: label ? `Deleted "${label}" from database.` : 'Department deleted from database.',
        errorPrefix: 'Delete failed (row kept)',
      });
    }
  };

  const handleSave = async () => {
    await persistRows(activePage, activePage === 1 ? rows : summary2Rows);
  };

  const handleCopyLastMonth = async () => {
    if (!editingPeriodId || isReadOnly || !previousPeriod) return;
    setCopying(true);
    setStatusMsg(null);
    try {
      const url = activePage === 1
        ? '/api/purchase/summary1/copy-last-month'
        : '/api/purchase/summary2/copy-last-month';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          page_no: activePage,
          team: activeTeam,
          user_id: currentUser?.id || null,
          updated_by: currentUser?.username || ''
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Copy failed');
      if (activePage === 1) {
        setRows(applyPrPendingFormula(Array.isArray(data.rows) ? data.rows : rows));
      } else {
        setSummary2Rows(Array.isArray(data.rows) ? data.rows : summary2Rows);
      }
      setStatusMsg({
        type: 'success',
        text: `Loaded Team ${activeTeam} Summary ${activePage} values from Last Month (${previousPeriod.period_label}).`,
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load last month values' });
    } finally {
      setCopying(false);
    }
  };

  const getPrevRowMatch = (row, idx) => {
    if (!previousRows || previousRows.length === 0) return null;
    const descNorm = String(row.description || '').trim().toLowerCase();
    const byDesc = descNorm
      ? previousRows.find((pr) => String(pr.description || '').trim().toLowerCase() === descNorm)
      : null;
    return byDesc || previousRows[idx] || null;
  };

  const getPrevSummary2Match = (row, idx) => {
    if (!previousSummary2Rows || previousSummary2Rows.length === 0) return null;
    const deptNorm = String(row.department || '').trim().toLowerCase();
    const byDept = deptNorm
      ? previousSummary2Rows.find((pr) => String(pr.department || '').trim().toLowerCase() === deptNorm)
      : null;
    return byDept || previousSummary2Rows[idx] || null;
  };

  const summary2Totals = useMemo(() => {
    const poCount = summary2Rows.reduce((acc, r) => acc + (Number(r.po_count) || 0), 0);
    const poVal = summary2Rows.reduce((acc, r) => acc + (Number(r.po_value_lakh) || 0), 0);
    const prevCount = previousSummary2Rows.reduce((acc, r) => acc + (Number(r.po_count) || 0), 0);
    const prevVal = previousSummary2Rows.reduce((acc, r) => acc + (Number(r.po_value_lakh) || 0), 0);
    return { poCount, poVal, prevCount, prevVal };
  }, [summary2Rows, previousSummary2Rows]);

  if (!hasAnyTeam) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        padding: '48px 24px',
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '14px',
        color: '#334155',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        textAlign: 'center'
      }}>
        <div style={{
          width: '44px',
          height: '44px',
          borderRadius: '12px',
          background: '#fef2f2',
          color: '#dc2626',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <Lock size={22} />
        </div>
        <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
          Purchase Entry Access Restricted
        </div>
        <div style={{ fontSize: '13px', color: '#64748b', maxWidth: '420px' }}>
          You do not have permission for Purchase Entry Team A or Team B. Ask an administrator to grant access in Page Control or User Control.
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header Bar */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '16px',
        padding: '16px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        boxShadow: '0 6px 20px rgba(20, 36, 92, 0.14)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '11px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <ShoppingCart size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0 }}>
              Purchase Operations — Monthly Data Entry
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Active Month: <strong style={{ color: '#F5A524' }}>{activePeriodObj?.period_label || 'Select Month'}</strong>
              {' · '}
              <strong style={{ color: '#93C5FD' }}>
                {activeTeam === 'all' ? 'Total (Team A + B)' : `Team ${activeTeam}`}
              </strong>
              {' · '}
              <span style={{ fontFamily: 'monospace', fontSize: '11px', color: '#E2E8F0' }}>
                {activeTeam === 'all'
                  ? 'Combined Table (Team A + Team B)'
                  : `Table: purchase_summary${activePage}_team_${activeTeam.toLowerCase()}`}
              </span>
              {isClosed ? ' · Locked' : (activeTeam === 'all' ? ' · Combined Read-Only' : ' · Editable')}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <YearMonthFilter
            periods={periods}
            activePeriod={editingPeriodId}
            setActivePeriod={setEditingPeriodId}
            allowAll={false}
            valueAsNumber
            variant="dark"
            getPeriodBadge={(p) => (p.is_closed ? 'Locked' : '')}
          />

          {setShowAddMonthModal && (
            <button
              type="button"
              onClick={() => setShowAddMonthModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 13px',
                borderRadius: '8px',
                border: '1px solid rgba(245, 165, 36, 0.6)',
                backgroundColor: 'rgba(245, 165, 36, 0.16)',
                color: '#FCD34D',
                fontSize: '12.5px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <Plus size={14} />
              <span>Add Month</span>
            </button>
          )}

          {previousPeriod && !isReadOnly && (
            <button
              type="button"
              onClick={handleCopyLastMonth}
              disabled={copying}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 13px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.24)',
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: '700',
                cursor: copying ? 'wait' : 'pointer'
              }}
              title={`Load values from ${previousPeriod.period_label}`}
            >
              <Copy size={14} />
              <span>{copying ? 'Loading...' : `Load ${previousPeriod.period_label}`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isReadOnly || !editingPeriodId}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: isReadOnly ? '#64748b' : '#F5A524',
              color: '#14245C',
              fontSize: '12.5px',
              fontWeight: '800',
              cursor: isReadOnly ? 'not-allowed' : (saving ? 'wait' : 'pointer')
            }}
          >
            {isReadOnly ? <Lock size={14} /> : <Save size={14} />}
            <span>
              {isClosed
                ? 'Locked'
                : activeTeam === 'all'
                  ? 'Total (Read-Only)'
                  : (saving ? 'Saving...' : `Save Team ${activeTeam}`)}
            </span>
          </button>
        </div>
      </div>

      {/* Entry Page Switcher (Page 1: Summary 1 | Page 2: Summary 2) */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '10px 14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { page: 1, label: 'Page 1: PR and PO metrics' },
            { page: 2, label: 'Page 2: Department PO Summary' }
          ].map((tab) => {
            const isSel = activePage === tab.page;
            return (
              <button
                key={tab.page}
                type="button"
                onClick={() => { setStatusMsg(null); setActivePage(tab.page); }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  border: isSel ? '1.5px solid #14245C' : '1px solid #E1E6F2',
                  backgroundColor: isSel ? '#14245C' : '#F8FAFC',
                  color: isSel ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                <FileSpreadsheet size={15} color={isSel ? '#F5A524' : '#64748b'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Team A | Team B | Total (Dashboard) Switcher */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px',
            borderRadius: '10px',
            backgroundColor: '#F1F5F9',
            border: '1px solid #E1E6F2'
          }}>
            {availableTeams.map((t) => {
              const isAct = activeTeam === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setStatusMsg(null); setActiveTeam(t.id); }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: isAct ? (t.id === 'all' ? '#047857' : '#14245C') : 'transparent',
                    color: isAct ? '#ffffff' : '#475569',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadCurrentPage(editingPeriodId, activePage, activeTeam)}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #E1E6F2',
              backgroundColor: '#ffffff',
              color: '#14245C',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
          <RefreshCw size={13} />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {activeTeam === 'all' && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '12px',
          backgroundColor: '#ECFDF5',
          border: '1px solid #A7F3D0',
          color: '#065F46',
          fontSize: '12.5px',
          fontWeight: '700'
        }}>
          Viewing combined Total (Team A Lakhs + Team B INR converted to Lakhs) — this deduplicated, unit-normalized total is displayed on the Purchase Dashboard. Switch to Team A or Team B to edit values.
        </div>
      )}

      {activeTeam !== 'all' && (
        <div style={{
          padding: '9px 16px',
          borderRadius: '10px',
          backgroundColor: valueUnit === 'inr' ? '#FFF7ED' : '#EFF6FF',
          border: `1px solid ${valueUnit === 'inr' ? '#FED7AA' : '#BFDBFE'}`,
          color: valueUnit === 'inr' ? '#9A3412' : '#1E3A8A',
          fontSize: '12px',
          fontWeight: '700'
        }}>
          {valueUnit === 'inr'
            ? `Team ${activeTeam} unit: INR Rupees (₹). Dashboard automatically converts Team ${activeTeam} values to Lakhs / Cr when displaying charts and Total (A + B).`
            : `Team ${activeTeam} unit: INR Lakhs (₹L). Values are displayed in Lakhs / Cr on the Dashboard.`}
        </div>
      )}

      {/* Last Month Info Banner */}
      {previousPeriod && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '12px',
          backgroundColor: '#EFF6FF',
          border: '1px solid #BFDBFE',
          color: '#1E3A8A',
          fontSize: '12.5px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <span>
            Last Month Reference: <strong>{previousPeriod.period_label}</strong> — Newly created months automatically pre-load last month&apos;s Summary {activePage} values for review &amp; update.
          </span>
        </div>
      )}

      {/* Status Alert */}
      {statusMsg && (
        <div style={{
          padding: '11px 16px',
          borderRadius: '12px',
          fontSize: '12.5px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: statusMsg.type === 'success' ? '#F0FDF4' : '#FEF2F2',
          color: statusMsg.type === 'success' ? '#166534' : '#991B1B',
          border: `1px solid ${statusMsg.type === 'success' ? '#BBF7D0' : '#FECACA'}`
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* PAGE 1: SUMMARY 1 TABLE */}
      {activePage === 1 && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #E1E6F2',
          overflow: 'hidden',
          boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)'
        }}>
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid #E1E6F2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            backgroundColor: '#F8FAFC'
          }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
                Purchase Operations — PR and PO metrics ({activePeriodObj?.period_label || 'Month'})
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                Monthly PR, PO released, pending items, quality rejection &amp; value summary
              </p>
            </div>
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleAddRow}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 13px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#ffffff',
                  color: '#14245C',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <Plus size={14} />
                <span>Add Row</span>
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '780px' }}>
              <thead>
                <tr style={{ backgroundColor: '#DCE6C4', color: '#0f172a', borderBottom: '2px solid #94a3b8' }}>
                  <th style={{ padding: '11px 12px', textAlign: 'center', width: '75px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    S.No
                  </th>
                  <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    Description
                  </th>
                  {previousPeriod && (
                    <th style={{ padding: '11px 12px', textAlign: 'center', width: '145px', fontWeight: '800', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0', color: '#334155' }}>
                      Last Month ({previousPeriod.period_label})
                    </th>
                  )}
                  <th style={{ padding: '11px 12px', textAlign: 'center', width: '140px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    Qty/value
                  </th>
                  <th style={{ padding: '11px 12px', textAlign: 'center', width: '105px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    UOM
                  </th>
                  <th style={{ padding: '11px 14px', textAlign: 'left', width: '210px', fontWeight: '800', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1' }}>
                    Remarks
                  </th>
                  {!isReadOnly && (
                    <th style={{ padding: '11px 10px', textAlign: 'center', width: '64px', fontWeight: '800' }}>
                      Del
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={previousPeriod ? (isReadOnly ? 6 : 7) : (isReadOnly ? 5 : 6)} style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                      Loading Summary 1 entries...
                    </td>
                  </tr>
                ) : rows.map((row, idx) => {
                  const prevMatch = getPrevRowMatch(row, idx);
                  return (
                    <tr
                      key={row.id || `row-${idx}`}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC'
                      }}
                    >
                      <td style={{ padding: '7px 8px', borderRight: '1px solid #E2E8F0', textAlign: 'center' }}>
                        <input
                          type="text"
                          value={row.s_no ?? ''}
                          disabled={isReadOnly}
                          onChange={(e) => handleCellChange(idx, 's_no', e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '6px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '700',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px', borderRight: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={row.description ?? ''}
                          disabled={isReadOnly}
                          onChange={(e) => handleCellChange(idx, 'description', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '600',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      {previousPeriod && (
                        <td style={{
                          padding: '7px 10px',
                          borderRight: '1px solid #E2E8F0',
                          textAlign: 'center',
                          backgroundColor: '#F1F5F9',
                          color: '#475569',
                          fontWeight: '700',
                          fontSize: '12.5px'
                        }}>
                          {prevMatch ? (prevMatch.qty_value || '—') : '—'}
                        </td>
                      )}
                      <td style={{ padding: '7px 8px', borderRight: '1px solid #E2E8F0', textAlign: 'center' }}>
                        {String(row.description || '').trim().toLowerCase() === 'no. of pr pending' ? (
                          <div title="Auto-calculated: No. of PR received - No. of PR closed">
                            <input
                              type="text"
                              value={row.qty_value ?? ''}
                              readOnly
                              style={{
                                width: '100%',
                                textAlign: 'center',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1.5px solid #93C5FD',
                                fontSize: '13px',
                                fontWeight: '800',
                                backgroundColor: '#EFF6FF',
                                color: '#1D4ED8',
                                boxSizing: 'border-box',
                                cursor: 'default'
                              }}
                            />
                            <div style={{ fontSize: '9.5px', fontWeight: '700', color: '#2563EB', marginTop: '2px' }}>
                              PR received − PR closed
                            </div>
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={row.qty_value ?? ''}
                            disabled={isReadOnly}
                            onChange={(e) => handleCellChange(idx, 'qty_value', e.target.value)}
                            style={{
                              width: '100%',
                              textAlign: 'center',
                              padding: '6px 8px',
                              borderRadius: '6px',
                              border: '1px solid #CBD5E1',
                              fontSize: '13px',
                              fontWeight: '800',
                              backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                              color: '#14245C',
                              boxSizing: 'border-box'
                            }}
                          />
                        )}
                      </td>
                      <td style={{ padding: '7px 8px', borderRight: '1px solid #E2E8F0', textAlign: 'center' }}>
                        <input
                          type="text"
                          value={row.uom ?? ''}
                          disabled={isReadOnly}
                          onChange={(e) => handleCellChange(idx, 'uom', e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '6px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '700',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#334155',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '7px 10px', borderRight: isReadOnly ? 'none' : '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={row.remarks ?? ''}
                          disabled={isReadOnly}
                          placeholder="Remarks..."
                          onChange={(e) => handleCellChange(idx, 'remarks', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '6px 9px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '600',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      {!isReadOnly && (
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteRow(idx)}
                            style={{
                              padding: '5px',
                              borderRadius: '6px',
                              border: '1px solid #FECACA',
                              backgroundColor: '#FEF2F2',
                              color: '#DC2626',
                              cursor: saving ? 'not-allowed' : 'pointer',
                              opacity: saving ? 0.5 : 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            title="Delete row from database"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAGE 2: SUMMARY 2 TABLE */}
      {activePage === 2 && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #E1E6F2',
          overflow: 'hidden',
          boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)'
        }}>
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid #E1E6F2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            backgroundColor: '#F8FAFC'
          }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
                Department-wise PO Count &amp; {valueUnit === 'inr' ? 'Value (INR ₹)' : 'Value in Lakh'} ({activePeriodObj?.period_label || 'Month'})
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                {summary2Rows.length} departments · Grand Total PO Count: <strong>{summary2Totals.poCount}</strong> · Grand Total Value:{' '}
                <strong>
                  {valueUnit === 'inr'
                    ? `₹${summary2Totals.poVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (₹${(summary2Totals.poVal / 100000).toFixed(2)} Lakh)`
                    : `${summary2Totals.poVal.toFixed(2)} Lakh`}
                </strong>
              </p>
            </div>
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleAddRow}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 13px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#ffffff',
                  color: '#14245C',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <Plus size={14} />
                <span>Add Department</span>
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '680px' }}>
              <thead>
                <tr style={{ backgroundColor: '#DCE6C4', color: '#0f172a', borderBottom: '2px solid #94a3b8' }}>
                  <th style={{ padding: '11px 10px', textAlign: 'center', width: '70px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    SL
                  </th>
                  <th style={{ padding: '11px 14px', textAlign: 'left', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    Department
                  </th>
                  {previousPeriod && (
                    <th style={{ padding: '11px 12px', textAlign: 'center', width: '170px', fontWeight: '800', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0', color: '#334155' }}>
                      Last Month ({previousPeriod.period_label})
                    </th>
                  )}
                  <th style={{ padding: '11px 12px', textAlign: 'center', width: '140px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>
                    PO Count
                  </th>
                  <th style={{ padding: '11px 12px', textAlign: 'center', width: '160px', fontWeight: '800', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1' }}>
                    {valueUnit === 'inr' ? 'PO Value (INR ₹)' : 'PO Value in Lakh'}
                  </th>
                  {!isReadOnly && (
                    <th style={{ padding: '11px 10px', textAlign: 'center', width: '64px', fontWeight: '800' }}>
                      Del
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading && summary2Rows.length === 0 ? (
                  <tr>
                    <td colSpan={previousPeriod ? (isReadOnly ? 5 : 6) : (isReadOnly ? 4 : 5)} style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                      Loading Summary 2 entries...
                    </td>
                  </tr>
                ) : summary2Rows.map((row, idx) => {
                  const prevMatch = getPrevSummary2Match(row, idx);
                  return (
                    <tr
                      key={row.id || `s2-${idx}`}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC'
                      }}
                    >
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0', textAlign: 'center' }}>
                        <input
                          type="text"
                          value={row.sl ?? ''}
                          disabled={isReadOnly}
                          onChange={(e) => handleSummary2Change(idx, 'sl', e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '5px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '700',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={row.department ?? ''}
                          disabled={isReadOnly}
                          onChange={(e) => handleSummary2Change(idx, 'department', e.target.value)}
                          style={{
                            width: '100%',
                            padding: '5px 9px',
                            borderRadius: '6px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12.5px',
                            fontWeight: '600',
                            backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff',
                            color: '#0f172a',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      {previousPeriod && (
                        <td style={{
                          padding: '6px 10px',
                          borderRight: '1px solid #E2E8F0',
                          textAlign: 'center',
                          backgroundColor: '#F1F5F9',
                          color: '#475569',
                          fontWeight: '700',
                          fontSize: '12px'
                        }}>
                          {prevMatch ? `${Number(prevMatch.po_count || 0)} PO · ${Number(prevMatch.po_value_lakh || 0).toFixed(2)}` : '—'}
                        </td>
                      )}
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0', textAlign: 'center' }}>
                        <input
                          type="number"
                          step="1"
                          value={row.po_count ?? 0}
                          disabled={isReadOnly}
                          onChange={(e) => handleSummary2Change(idx, 'po_count', e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '5px 8px',
                            borderRadius: '6px',
                            border: '1px solid #CBD5E1',
                            fontSize: '13px',
                            fontWeight: '800',
                            backgroundColor: Number(row.po_count) > 0 ? '#FEF2F2' : (isReadOnly ? '#F1F5F9' : '#ffffff'),
                            color: '#14245C',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '6px 8px', borderRight: isReadOnly ? 'none' : '1px solid #E2E8F0', textAlign: 'center' }}>
                        <input
                          type="number"
                          step="0.01"
                          value={row.po_value_lakh ?? 0}
                          disabled={isReadOnly}
                          onChange={(e) => handleSummary2Change(idx, 'po_value_lakh', e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            padding: '5px 8px',
                            borderRadius: '6px',
                            border: '1px solid #CBD5E1',
                            fontSize: '13px',
                            fontWeight: '800',
                            backgroundColor: Number(row.po_value_lakh) > 0 ? '#FFF7ED' : (isReadOnly ? '#F1F5F9' : '#ffffff'),
                            color: '#14245C',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      {!isReadOnly && (
                        <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteRow(idx)}
                            style={{
                              padding: '5px',
                              borderRadius: '6px',
                              border: '1px solid #FECACA',
                              backgroundColor: '#FEF2F2',
                              color: '#DC2626',
                              cursor: saving ? 'not-allowed' : 'pointer',
                              opacity: saving ? 0.5 : 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            title="Delete row from database"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#DCE6C4', borderTop: '2px solid #94a3b8', fontWeight: '800', color: '#0f172a' }}>
                  <td colSpan={2} style={{ padding: '11px 14px', textAlign: 'center', borderRight: '1px solid #cbd5e1', fontSize: '13.5px' }}>
                    Grand Total
                  </td>
                  {previousPeriod && (
                    <td style={{ padding: '11px 12px', textAlign: 'center', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0', color: '#334155', fontSize: '12.5px' }}>
                      {summary2Totals.prevCount} PO · {summary2Totals.prevVal.toFixed(2)}
                    </td>
                  )}
                  <td style={{ padding: '11px 12px', textAlign: 'center', borderRight: '1px solid #cbd5e1', fontSize: '14px' }}>
                    {summary2Totals.poCount}
                  </td>
                  <td style={{ padding: '11px 12px', textAlign: 'center', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1', fontSize: '14px' }}>
                    {valueUnit === 'inr'
                      ? `₹${summary2Totals.poVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : summary2Totals.poVal.toFixed(2)}
                  </td>
                  {!isReadOnly && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Attachments for Active Period */}
      {editingPeriodId && (
        <MonthlyAttachmentsDashboardSection
          module="purchase"
          periodId={editingPeriodId}
          periodLabel={activePeriodObj?.period_label || ''}
          periods={periods}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}
