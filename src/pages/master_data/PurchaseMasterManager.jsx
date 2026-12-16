import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingCart, Calendar, Plus, Save, RefreshCw, Trash2, CheckCircle2, AlertCircle, Lock, Layers
} from 'lucide-react';
import { canUserAccessPurchaseTeam } from '../../utils/permissions';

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

export default function PurchaseMasterManager({
  setShowAddMonthModal = null,
  currentUser = null,
  permissions = [],
  userPermissions = [],
  periodsRefreshKey = 0
}) {
  const [periods, setPeriods] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [activeTeam, setActiveTeam] = useState('A'); // 'A' | 'B' | 'all'
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [summary1Rows, setSummary1Rows] = useState([]);
  const [prevSummary1Rows, setPrevSummary1Rows] = useState([]);
  const [summary2Rows, setSummary2Rows] = useState([]);
  const [prevSummary2Rows, setPrevSummary2Rows] = useState([]);
  const [viewMode, setViewMode] = useState('all'); // 'all' | 'summary1' | 'summary2'
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const selectedPeriodObj = useMemo(
    () => periods.find((p) => String(p.id) === String(selectedPeriodId)) || null,
    [periods, selectedPeriodId]
  );
  const isClosed = !!selectedPeriodObj?.is_closed;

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

  const loadPurchaseMaster = useCallback(async (pid = selectedPeriodId, team = activeTeam) => {
    setLoading(true);
    try {
      const qs1 = pid ? `?period_id=${Number(pid)}&page_no=1&team=${team}&include_template=true` : `?page_no=1&team=${team}&include_template=true`;
      const qs2 = pid ? `?period_id=${Number(pid)}&team=${team}&include_template=true` : `?team=${team}&include_template=true`;
      const [res1, res2] = await Promise.all([
        fetch(`/api/purchase/summary1${qs1}`),
        fetch(`/api/purchase/summary2${qs2}`)
      ]);
      if (!res1.ok || !res2.ok) {
        throw new Error('Failed to load Purchase Master Data from API');
      }
      const d1 = await res1.json();
      const d2 = await res2.json();

      const pList = Array.isArray(d1.periods) ? d1.periods : (Array.isArray(d2.periods) ? d2.periods : []);
      setPeriods(pList);
      if (!pid && d1.period_id) {
        setSelectedPeriodId(String(d1.period_id));
      }
      setPreviousPeriod(d1.previous_period || d2.previous_period || null);
      setSummary1Rows(applyPrPendingFormula(Array.isArray(d1.rows) ? d1.rows : []));
      setPrevSummary1Rows(Array.isArray(d1.previous_rows) ? d1.previous_rows : []);
      setSummary2Rows(Array.isArray(d2.rows) ? d2.rows : []);
      setPrevSummary2Rows(Array.isArray(d2.previous_rows) ? d2.previous_rows : []);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Purchase Master Data' });
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodId, activeTeam]);

  useEffect(() => {
    if (!hasAnyTeam) return;
    if (!isTeamAllowed) {
      setActiveTeam(canTeamA ? 'A' : 'B');
    }
  }, [hasAnyTeam, isTeamAllowed, canTeamA]);

  useEffect(() => {
    if (!hasAnyTeam || !isTeamAllowed) return;
    loadPurchaseMaster(selectedPeriodId, activeTeam);
  }, [hasAnyTeam, isTeamAllowed, selectedPeriodId, activeTeam, periodsRefreshKey, loadPurchaseMaster]);

  const handleS1Change = (idx, field, val) => {
    if (isReadOnly) return;
    setSummary1Rows((prev) => applyPrPendingFormula(prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r))));
  };

  const handleS2Change = (idx, field, val) => {
    if (isReadOnly) return;
    setSummary2Rows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const handleAddS1Row = () => {
    if (isReadOnly) return;
    setSummary1Rows((prev) => [
      ...prev,
      { s_no: String(prev.length + 1), description: '', qty_value: '0', uom: 'Nos', remarks: '' },
    ]);
  };

  const handleDeleteS1Row = (idx) => {
    if (isReadOnly) return;
    setSummary1Rows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddS2Row = () => {
    if (isReadOnly) return;
    setSummary2Rows((prev) => [
      ...prev,
      { sl: String(prev.length + 1), department: '', po_count: 0, po_value_lakh: 0 },
    ]);
  };

  const handleDeleteS2Row = (idx) => {
    if (isReadOnly) return;
    setSummary2Rows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveAll = async () => {
    if (!selectedPeriodId || isReadOnly) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const saveRequests = [];
      if (viewMode === 'all' || viewMode === 'summary1') {
        saveRequests.push(
          fetch('/api/purchase/summary1/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              period_id: Number(selectedPeriodId),
              page_no: 1,
              team: activeTeam,
              summary_name: 'Summary 1',
              user_id: currentUser?.id || null,
              updated_by: currentUser?.username || '',
              rows: summary1Rows.map((r) => ({
                s_no: String(r.s_no ?? ''),
                description: String(r.description ?? ''),
                qty_value: String(r.qty_value ?? ''),
                uom: String(r.uom ?? ''),
                remarks: String(r.remarks ?? ''),
              })),
            }),
          })
        );
      }
      if (viewMode === 'all' || viewMode === 'summary2') {
        saveRequests.push(
          fetch('/api/purchase/summary2/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              period_id: Number(selectedPeriodId),
              team: activeTeam,
              user_id: currentUser?.id || null,
              updated_by: currentUser?.username || '',
              rows: summary2Rows.map((r) => ({
                sl: String(r.sl ?? ''),
                department: String(r.department ?? ''),
                po_count: Number(r.po_count || 0),
                po_value_lakh: Number(r.po_value_lakh || 0),
              })),
            }),
          })
        );
      }

      const responses = await Promise.all(saveRequests);
      for (const resp of responses) {
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.detail || 'Save failed');
        }
      }
      setStatusMsg({
        type: 'success',
        text: `Saved Team ${activeTeam} Purchase Master Data (${viewMode === 'all' ? 'Summary 1 & Summary 2' : viewMode === 'summary1' ? 'Summary 1' : 'Summary 2'}) for ${selectedPeriodObj?.period_label || 'selected month'}.`,
      });
      await loadPurchaseMaster(selectedPeriodId, activeTeam);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save Purchase Master Data' });
    } finally {
      setSaving(false);
    }
  };

  const s2TotalCount = summary2Rows.reduce((acc, r) => acc + (Number(r.po_count) || 0), 0);
  const s2TotalVal = summary2Rows.reduce((acc, r) => acc + (Number(r.po_value_lakh) || 0), 0);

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
          Purchase Master Data Access Restricted
        </div>
        <div style={{ fontSize: '13px', color: '#64748b', maxWidth: '420px' }}>
          You do not have permission for Purchase Entry Team A or Team B. Ask an administrator to grant access in Page Control or User Control.
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header Bar */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '18px',
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        boxShadow: '0 6px 20px rgba(20, 36, 92, 0.14)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ShoppingCart size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '16.5px', fontWeight: '800', margin: 0 }}>
              Purchase Master Data — All Entries &amp; Monthly Control
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Connected live to Purchase Summary 1 &amp; Summary 2 APIs · Active Month:{' '}
              <strong style={{ color: '#F5A524' }}>{selectedPeriodObj?.period_label || 'Select Month'}</strong>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Calendar size={15} color="#F5A524" />
          <select
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.22)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            {periods.length === 0 ? (
              <option value="" style={{ color: '#0f172a' }}>No billing periods</option>
            ) : (
              periods.map((p) => (
                <option key={p.id} value={String(p.id)} style={{ color: '#0f172a' }}>
                  {p.period_label}
                </option>
              ))
            )}
          </select>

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

          <button
            type="button"
            onClick={() => loadPurchaseMaster(selectedPeriodId, activeTeam)}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.22)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving || isReadOnly || !selectedPeriodId}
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
            <span>{isClosed ? 'Locked' : activeTeam === 'all' ? 'Total (Read-Only)' : (saving ? 'Saving...' : `Save Team ${activeTeam}`)}</span>
          </button>
        </div>
      </div>

      {/* View Switcher */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All Entries (${summary1Rows.length + summary2Rows.length})` },
            { id: 'summary1', label: `Page 1: PR and PO metrics (${summary1Rows.length})` },
            { id: 'summary2', label: `Page 2: Department PO Summary (${summary2Rows.length})` }
          ].map((tab) => {
            const isSel = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 15px',
                  borderRadius: '10px',
                  border: isSel ? '1.5px solid #14245C' : '1px solid #E1E6F2',
                  backgroundColor: isSel ? '#14245C' : '#F8FAFC',
                  color: isSel ? '#ffffff' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                <Layers size={14} color={isSel ? '#F5A524' : '#64748b'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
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

          {previousPeriod && (
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#1E3A8A', backgroundColor: '#EFF6FF', padding: '5px 12px', borderRadius: '9999px', border: '1px solid #BFDBFE' }}>
              Comparing with Last Month: {previousPeriod.period_label}
            </span>
          )}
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
          Viewing combined Total (Team A + Team B) in read-only mode. Switch to Team A or Team B to edit master entries.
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

      {/* SUMMARY 1 MASTER SECTION */}
      {(viewMode === 'all' || viewMode === 'summary1') && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #E1E6F2',
          overflow: 'hidden',
          boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)'
        }}>
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid #E1E6F2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC'
          }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
              PR and PO Metrics — Master Parameters &amp; Monthly Values ({selectedPeriodObj?.period_label || 'Month'})
            </h3>
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleAddS1Row}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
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
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '760px' }}>
              <thead>
                <tr style={{ backgroundColor: '#DCE6C4', color: '#0f172a', borderBottom: '2px solid #94a3b8' }}>
                  <th style={{ padding: '10px', textAlign: 'center', width: '70px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>S.No</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>Description</th>
                  {previousPeriod && (
                    <th style={{ padding: '10px', textAlign: 'center', width: '135px', fontWeight: '800', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0' }}>
                      Last ({previousPeriod.period_label})
                    </th>
                  )}
                  <th style={{ padding: '10px', textAlign: 'center', width: '130px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>Qty/value</th>
                  <th style={{ padding: '10px', textAlign: 'center', width: '95px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>UOM</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', width: '200px', fontWeight: '800', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1' }}>Remarks</th>
                  {!isReadOnly && <th style={{ padding: '10px', textAlign: 'center', width: '60px', fontWeight: '800' }}>Del</th>}
                </tr>
              </thead>
              <tbody>
                {summary1Rows.map((row, idx) => {
                  const prev = prevSummary1Rows.find((pr) => String(pr.description || '').trim().toLowerCase() === String(row.description || '').trim().toLowerCase()) || prevSummary1Rows[idx];
                  return (
                    <tr key={row.id || `m-s1-${idx}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="text" value={row.s_no ?? ''} disabled={isReadOnly} onChange={(e) => handleS1Change(idx, 's_no', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '700', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="text" value={row.description ?? ''} disabled={isReadOnly} onChange={(e) => handleS1Change(idx, 'description', e.target.value)} style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      {previousPeriod && (
                        <td style={{ padding: '6px 10px', borderRight: '1px solid #E2E8F0', textAlign: 'center', backgroundColor: '#F1F5F9', color: '#475569', fontWeight: '700', fontSize: '12.5px' }}>
                          {prev ? (prev.qty_value || '—') : '—'}
                        </td>
                      )}
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                        {String(row.description || '').trim().toLowerCase() === 'no. of pr pending' ? (
                          <div title="Auto-calculated: No. of PR received - No. of PR closed">
                            <input type="text" value={row.qty_value ?? ''} readOnly style={{ width: '100%', textAlign: 'center', padding: '5px 8px', borderRadius: '6px', border: '1.5px solid #93C5FD', fontSize: '13px', fontWeight: '800', backgroundColor: '#EFF6FF', color: '#1D4ED8', boxSizing: 'border-box', cursor: 'default' }} />
                            <div style={{ fontSize: '9.5px', fontWeight: '700', color: '#2563EB', marginTop: '2px', textAlign: 'center' }}>PR received − PR closed</div>
                          </div>
                        ) : (
                          <input type="text" value={row.qty_value ?? ''} disabled={isReadOnly} onChange={(e) => handleS1Change(idx, 'qty_value', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '800', color: '#14245C', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                        )}
                      </td>
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="text" value={row.uom ?? ''} disabled={isReadOnly} onChange={(e) => handleS1Change(idx, 'uom', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '700', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: isReadOnly ? 'none' : '1px solid #E2E8F0' }}>
                        <input type="text" value={row.remarks ?? ''} disabled={isReadOnly} onChange={(e) => handleS1Change(idx, 'remarks', e.target.value)} style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      {!isReadOnly && (
                        <td style={{ padding: '6px', textAlign: 'center' }}>
                          <button type="button" onClick={() => handleDeleteS1Row(idx)} style={{ padding: '5px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer' }}>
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

      {/* SUMMARY 2 MASTER SECTION */}
      {(viewMode === 'all' || viewMode === 'summary2') && (
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #E1E6F2',
          overflow: 'hidden',
          boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)'
        }}>
          <div style={{
            padding: '14px 18px',
            borderBottom: '1px solid #E1E6F2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC'
          }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>
              Department Master &amp; PO Summary ({selectedPeriodObj?.period_label || 'Month'})
            </h3>
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleAddS2Row}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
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
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '660px' }}>
              <thead>
                <tr style={{ backgroundColor: '#DCE6C4', color: '#0f172a', borderBottom: '2px solid #94a3b8' }}>
                  <th style={{ padding: '10px', textAlign: 'center', width: '70px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>SL</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>Department</th>
                  {previousPeriod && (
                    <th style={{ padding: '10px', textAlign: 'center', width: '165px', fontWeight: '800', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0' }}>
                      Last ({previousPeriod.period_label})
                    </th>
                  )}
                  <th style={{ padding: '10px', textAlign: 'center', width: '130px', fontWeight: '800', borderRight: '1px solid #cbd5e1' }}>PO Count</th>
                  <th style={{ padding: '10px', textAlign: 'center', width: '150px', fontWeight: '800', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1' }}>PO Value in Lakh</th>
                  {!isReadOnly && <th style={{ padding: '10px', textAlign: 'center', width: '60px', fontWeight: '800' }}>Del</th>}
                </tr>
              </thead>
              <tbody>
                {summary2Rows.map((row, idx) => {
                  const prev = prevSummary2Rows.find((pr) => String(pr.department || '').trim().toLowerCase() === String(row.department || '').trim().toLowerCase()) || prevSummary2Rows[idx];
                  return (
                    <tr key={row.id || `m-s2-${idx}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="text" value={row.sl ?? ''} disabled={isReadOnly} onChange={(e) => handleS2Change(idx, 'sl', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '700', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      <td style={{ padding: '6px 10px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="text" value={row.department ?? ''} disabled={isReadOnly} onChange={(e) => handleS2Change(idx, 'department', e.target.value)} style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12.5px', fontWeight: '600', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      {previousPeriod && (
                        <td style={{ padding: '6px 10px', borderRight: '1px solid #E2E8F0', textAlign: 'center', backgroundColor: '#F1F5F9', color: '#475569', fontWeight: '700', fontSize: '12px' }}>
                          {prev ? `${Number(prev.po_count || 0)} PO · ${Number(prev.po_value_lakh || 0).toFixed(2)}` : '—'}
                        </td>
                      )}
                      <td style={{ padding: '6px 8px', borderRight: '1px solid #E2E8F0' }}>
                        <input type="number" step="1" value={row.po_count ?? 0} disabled={isReadOnly} onChange={(e) => handleS2Change(idx, 'po_count', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '800', color: '#14245C', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      <td style={{ padding: '6px 8px', borderRight: isReadOnly ? 'none' : '1px solid #E2E8F0' }}>
                        <input type="number" step="0.01" value={row.po_value_lakh ?? 0} disabled={isReadOnly} onChange={(e) => handleS2Change(idx, 'po_value_lakh', e.target.value)} style={{ width: '100%', textAlign: 'center', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '800', color: '#14245C', boxSizing: 'border-box', backgroundColor: isReadOnly ? '#F1F5F9' : '#ffffff' }} />
                      </td>
                      {!isReadOnly && (
                        <td style={{ padding: '6px', textAlign: 'center' }}>
                          <button type="button" onClick={() => handleDeleteS2Row(idx)} style={{ padding: '5px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer' }}>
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
                  <td colSpan={2} style={{ padding: '10px 14px', textAlign: 'center', borderRight: '1px solid #cbd5e1', fontSize: '13.5px' }}>Grand Total</td>
                  {previousPeriod && (
                    <td style={{ padding: '10px 12px', textAlign: 'center', borderRight: '1px solid #cbd5e1', backgroundColor: '#E2E8F0', color: '#334155', fontSize: '12.5px' }}>
                      {prevSummary2Rows.reduce((a, r) => a + Number(r.po_count || 0), 0)} PO · {prevSummary2Rows.reduce((a, r) => a + Number(r.po_value_lakh || 0), 0).toFixed(2)}
                    </td>
                  )}
                  <td style={{ padding: '10px 12px', textAlign: 'center', borderRight: '1px solid #cbd5e1', fontSize: '14px' }}>{s2TotalCount}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'center', borderRight: isReadOnly ? 'none' : '1px solid #cbd5e1', fontSize: '14px' }}>{s2TotalVal.toFixed(2)}</td>
                  {!isReadOnly && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
