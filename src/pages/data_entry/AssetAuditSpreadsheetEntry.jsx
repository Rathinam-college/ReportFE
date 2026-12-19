import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ClipboardList, Save, RefreshCw, Copy, Plus, Trash2, CheckCircle2, AlertCircle, Lock, Layers
} from 'lucide-react';
import MonthlyAttachmentsDashboardSection from '../../components/attachments/MonthlyAttachmentsDashboardSection';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import AssetAuditObservationPanel from './AssetAuditObservationPanel';

const SECTION_TABS = [
  { key: 'all', label: 'All 5 Tables' },
  { key: 'category_summary', label: 'Asset Categories' },
  { key: 'it_office_dept', label: 'IT Office Companies' },
  { key: 'main_store_code', label: 'Main Store Codes' },
  { key: 'tenant_master_entry', label: 'Tenant Master Entry' },
  { key: 'sticker_work', label: 'Sticker Work' },
  { key: 'observation_tracker', label: 'Observation Tracker (Mail Log)' }
];

export default function AssetAuditSpreadsheetEntry({
  activePeriodObj,
  computedMatrix,
  editingPeriodId,
  setEditingPeriodId,
  fetchData,
  setShowAddMonthModal = null,
  currentUser = null
}) {
  const periods = computedMatrix?.periods || [];
  const isClosed = !!activePeriodObj?.is_closed;

  const [sections, setSections] = useState([]);
  const [entriesBySection, setEntriesBySection] = useState({});
  const [prevEntriesBySection, setPrevEntriesBySection] = useState({});
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [activeSectionTab, setActiveSectionTab] = useState('all');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadEntries = useCallback(async (pid) => {
    if (!pid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/asset-audit/entries?period_id=${Number(pid)}&include_template=true`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to load Asset Audit entries');
      setSections(Array.isArray(data.sections) ? data.sections : []);
      setEntriesBySection(data.entries_by_section || {});
      setPrevEntriesBySection(data.previous_entries_by_section || {});
      setPreviousPeriod(data.previous_period || null);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Asset Audit entries' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (editingPeriodId) {
      loadEntries(editingPeriodId);
    } else if (periods.length > 0) {
      setEditingPeriodId?.(periods[periods.length - 1].id);
    }
  }, [editingPeriodId, periods, loadEntries, setEditingPeriodId]);

  const handleRowChange = (secKey, idx, field, val) => {
    if (isClosed) return;
    setEntriesBySection(prev => ({
      ...prev,
      [secKey]: (prev[secKey] || []).map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    }));
  };

  const handleAddRow = (secKey, rowKind = 'count') => {
    if (isClosed) return;
    setEntriesBySection(prev => {
      const list = prev[secKey] || [];
      return {
        ...prev,
        [secKey]: [
          ...list,
          {
            id: null,
            section_key: secKey,
            row_order: list.length + 1,
            s_no: rowKind === 'bill_category' ? '' : String(list.length + 1),
            label_primary: '',
            label_secondary: secKey === 'main_store_code' && rowKind === 'bill_category' ? 'New Purchase Bills Categories' : '',
            row_kind: rowKind,
            count_value: 0,
            details_text: rowKind === 'bill_category' ? 'Included' : ''
          }
        ]
      };
    });
  };

  const handleDeleteRow = (secKey, idx) => {
    if (isClosed) return;
    setEntriesBySection(prev => ({
      ...prev,
      [secKey]: (prev[secKey] || []).filter((_, i) => i !== idx)
    }));
  };

  const handleSave = async (targetSectionKey = null) => {
    if (!editingPeriodId || isClosed) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload = {
        period_id: Number(editingPeriodId),
        updated_by: currentUser?.full_name || currentUser?.username || 'User'
      };
      const sanitizeRows = (list) => (list || []).map((r, idx) => ({
        row_order: idx + 1,
        s_no: String(r.s_no ?? ''),
        label_primary: String(r.label_primary ?? ''),
        label_secondary: String(r.label_secondary ?? ''),
        row_kind: String(r.row_kind || 'count'),
        count_value: Number(r.count_value || 0),
        details_text: String(r.details_text ?? '')
      }));

      if (targetSectionKey) {
        payload.section_key = targetSectionKey;
        payload.rows = sanitizeRows(entriesBySection[targetSectionKey]);
      } else {
        const grouped = {};
        Object.keys(entriesBySection).forEach(k => {
          grouped[k] = sanitizeRows(entriesBySection[k]);
        });
        payload.entries_by_section = grouped;
      }

      const res = await fetch('/api/asset-audit/entries/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Save failed');
      setEntriesBySection(data.entries_by_section || entriesBySection);
      setStatusMsg({
        type: 'success',
        text: `Saved ${targetSectionKey ? 'section' : 'all Asset Audit tables'} for ${activePeriodObj?.period_label || 'selected month'}.`
      });
      fetchData?.('asset_audit');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Save error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLastMonth = async () => {
    if (!editingPeriodId || isClosed || !previousPeriod) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/asset-audit/entries/copy-last-month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          updated_by: currentUser?.full_name || currentUser?.username || 'User'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Copy failed');
      setEntriesBySection(data.entries_by_section || {});
      setStatusMsg({ type: 'success', text: data.message || 'Loaded values from previous month.' });
      fetchData?.('asset_audit');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not copy last month' });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadFromMaster = async (useDefaults = false) => {
    if (!editingPeriodId || isClosed) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/asset-audit/entries/load-master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          use_defaults: useDefaults,
          updated_by: currentUser?.full_name || currentUser?.username || 'User'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Load Master failed');
      setEntriesBySection(data.entries_by_section || {});
      setStatusMsg({
        type: 'success',
        text: useDefaults ? 'Loaded Master Data baseline values into active month.' : 'Loaded Master Data template rows.'
      });
      fetchData?.('asset_audit');
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Master template' });
    } finally {
      setSaving(false);
    }
  };

  const liveTotals = useMemo(() => {
    const sumSec = (key) => (entriesBySection[key] || [])
      .filter(r => r.row_kind === 'count')
      .reduce((acc, r) => acc + (Number(r.count_value) || 0), 0);

    const storeRows = entriesBySection.main_store_code || [];
    const totalCodeRow = storeRows.find(r => r.row_kind === 'total_codes');
    const mainStoreCodes = totalCodeRow
      ? Number(totalCodeRow.count_value || 0)
      : storeRows.filter(r => r.row_kind === 'bill_category').reduce((acc, r) => acc + (Number(r.count_value) || 0), 0);

    return {
      category_summary: sumSec('category_summary'),
      it_office_dept: sumSec('it_office_dept'),
      main_store_code: mainStoreCodes,
      tenant_master_entry: sumSec('tenant_master_entry'),
      sticker_work: sumSec('sticker_work')
    };
  }, [entriesBySection]);

  const getPrevMatch = (secKey, row) => {
    const list = prevEntriesBySection[secKey] || [];
    const norm = String(row.label_primary || '').trim().toLowerCase();
    return list.find(pr => String(pr.label_primary || '').trim().toLowerCase() === norm && pr.row_kind === row.row_kind) || null;
  };

  const visibleSections = sections.filter(s => activeSectionTab === 'all' || s.key === activeSectionTab);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Top Toolbar */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '16px',
        padding: '18px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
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
            <ClipboardList size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0 }}>
              Asset Audit &amp; Verification — Monthly Data Entry
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Active Month: {activePeriodObj?.period_label || 'Select Month'}
              {isClosed && ' • Locked'}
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
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px',
                borderRadius: '9px', border: '1px solid rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
              }}
            >
              <Plus size={13} />
              <span>Add Month</span>
            </button>
          )}
          {previousPeriod && !isClosed && (
            <button
              type="button"
              onClick={handleCopyLastMonth}
              disabled={saving}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px',
                borderRadius: '9px', border: '1px solid rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
              }}
            >
              <Copy size={13} />
              <span>Copy {previousPeriod.period_label}</span>
            </button>
          )}
          {!isClosed && (
            <button
              type="button"
              onClick={() => handleLoadFromMaster(true)}
              disabled={saving}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px',
                borderRadius: '9px', border: '1px solid rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#F5A524', fontSize: '12px', fontWeight: '800', cursor: 'pointer'
              }}
              title="Reset/Sync current month from Master Data baseline values"
            >
              <Layers size={13} />
              <span>Load Master Baseline</span>
            </button>
          )}
          {!isClosed && (
            <button
              type="button"
              onClick={() => handleSave(null)}
              disabled={saving}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px',
                borderRadius: '9px', border: 'none', backgroundColor: '#F5A524', color: '#14245C',
                fontSize: '12.5px', fontWeight: '800', cursor: 'pointer'
              }}
            >
              {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{saving ? 'Saving...' : 'Save All Tables'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Section Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {SECTION_TABS.map(tab => {
          const isSel = activeSectionTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSectionTab(tab.key)}
              style={{
                padding: '7px 14px',
                borderRadius: '9999px',
                border: isSel ? '1px solid #14245C' : '1px solid #cbd5e1',
                backgroundColor: isSel ? '#14245C' : '#ffffff',
                color: isSel ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              {tab.label}
            </button>
          );
        })}
        {isClosed && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '800', color: '#dc2626', marginLeft: 'auto' }}>
            <Lock size={14} /> Locked Month (Read Only)
          </span>
        )}
      </div>

      {statusMsg && (
        <div role="status" style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '10px 14px', borderRadius: '10px',
          backgroundColor: statusMsg.type === 'error' ? '#fef2f2' : '#f0fdf4',
          color: statusMsg.type === 'error' ? '#991b1b' : '#166534',
          border: `1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
          fontSize: '12.5px', fontWeight: '700'
        }}>
          {statusMsg.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {activeSectionTab === 'observation_tracker' ? (
        <AssetAuditObservationPanel
          mode="entry"
          currentUser={currentUser}
          onSaved={() => fetchData?.('asset_audit')}
        />
      ) : loading && visibleSections.length === 0 ? (
        <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>Loading Asset Audit tables...</div>
      ) : (
        visibleSections.map((sec) => {
          const rows = entriesBySection[sec.key] || [];
          if (sec.key === 'main_store_code') {
            const metaRows = rows.map((r, i) => ({ r, i })).filter(x => x.r.row_kind === 'meta');
            const billCatRows = rows.map((r, i) => ({ r, i })).filter(x => x.r.row_kind === 'bill_category');
            const totalCodeEntry = rows.map((r, i) => ({ r, i })).find(x => x.r.row_kind === 'total_codes');

            return (
              <div key={sec.key} style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px solid #E1E6F2',
                overflow: 'hidden',
                boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)'
              }}>
                <div style={{
                  padding: '13px 18px',
                  backgroundColor: '#F8FAFC',
                  borderBottom: '1px solid #E1E6F2',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px'
                }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>{sec.title}</h3>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>{sec.subtitle}</p>
                  </div>
                  {!isClosed && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => handleAddRow('main_store_code', 'bill_category')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#14245C', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                      >
                        <Plus size={13} /> Add Bill Category
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSave('main_store_code')}
                        disabled={saving}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#14245C', color: '#fff', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                      >
                        <Save size={13} /> Save Section
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                        <th style={{ padding: '10px 12px', textAlign: 'center', width: '75px', fontWeight: '800' }}>S.No</th>
                        <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>Particulars</th>
                        <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>Details / Asset Code Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {metaRows.map(({ r, i }) => (
                        <tr key={`ms-meta-${i}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: i % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={r.s_no ?? ''}
                              onChange={(e) => handleRowChange('main_store_code', i, 's_no', e.target.value)}
                              style={{ width: '50px', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700' }}
                            />
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={r.label_primary ?? ''}
                              onChange={(e) => handleRowChange('main_store_code', i, 'label_primary', e.target.value)}
                              style={{ width: '100%', padding: '6px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                            />
                          </td>
                          <td style={{ padding: '8px 12px' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={r.details_text ?? ''}
                              onChange={(e) => handleRowChange('main_store_code', i, 'details_text', e.target.value)}
                              style={{ width: '100%', padding: '6px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '600', boxSizing: 'border-box' }}
                            />
                          </td>
                        </tr>
                      ))}

                      {billCatRows.map(({ r, i }, bIdx) => (
                        <tr key={`ms-cat-${i}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#FDFEFF' }}>
                          {bIdx === 0 && (
                            <td
                              rowSpan={billCatRows.length + 1}
                              style={{
                                padding: '12px 14px', fontWeight: '800', color: '#14245C',
                                backgroundColor: '#EFF6FF', borderRight: '1px solid #CBD5E1', verticalAlign: 'middle'
                              }}
                            >
                              New Purchase Bills Categories
                            </td>
                          )}
                          <td style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={r.label_primary ?? ''}
                              onChange={(e) => handleRowChange('main_store_code', i, 'label_primary', e.target.value)}
                              style={{ flex: 1, padding: '6px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '600' }}
                            />
                            {!isClosed && (
                              <button
                                type="button"
                                onClick={() => handleDeleteRow('main_store_code', i)}
                                title="Remove category"
                                style={{ padding: '5px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </td>
                          {bIdx === 0 && (
                            <td
                              rowSpan={billCatRows.length + 1}
                              style={{
                                padding: '16px', textAlign: 'center', verticalAlign: 'middle',
                                backgroundColor: '#FFF8EB', borderLeft: '1px solid #CBD5E1'
                              }}
                            >
                              <div style={{ fontSize: '11px', fontWeight: '800', color: '#8A4A00', marginBottom: '6px', textTransform: 'uppercase' }}>
                                Total Asset Codes Created
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isClosed}
                                value={totalCodeEntry ? totalCodeEntry.r.count_value : liveTotals.main_store_code}
                                onChange={(e) => {
                                  if (totalCodeEntry) {
                                    handleRowChange('main_store_code', totalCodeEntry.i, 'count_value', e.target.value);
                                  }
                                }}
                                style={{
                                  width: '150px', textAlign: 'center', padding: '8px 10px', borderRadius: '8px',
                                  border: '2px solid #F5A524', fontSize: '18px', fontWeight: '900', color: '#14245C', backgroundColor: '#ffffff'
                                }}
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                      <tr style={{ backgroundColor: '#10183A', color: '#ffffff', fontWeight: '800' }}>
                        <td style={{ padding: '10px 14px', fontSize: '13px', color: '#F5A524' }}>
                          Total Asset Codes Created ({billCatRows.length} Bill Categories)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          const hasCol2 = rows.some(r => r.label_secondary) || sec.col2 !== '';
          return (
            <div key={sec.key} style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #E1E6F2',
              overflow: 'hidden',
              boxShadow: '0 2px 12px rgba(20, 36, 92, 0.04)'
            }}>
              <div style={{
                padding: '13px 18px',
                backgroundColor: '#F8FAFC',
                borderBottom: '1px solid #E1E6F2',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px'
              }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#14245C' }}>{sec.title}</h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    {sec.subtitle} • Total: <strong>{Number(liveTotals[sec.key] || 0).toLocaleString('en-IN')}</strong>
                  </p>
                </div>
                {!isClosed && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => handleAddRow(sec.key, 'count')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#14245C', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      <Plus size={13} /> Add Row
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(sec.key)}
                      disabled={saving}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#14245C', color: '#fff', fontSize: '12px', fontWeight: '800', cursor: 'pointer' }}
                    >
                      <Save size={13} /> Save Section
                    </button>
                  </div>
                )}
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                      <th style={{ padding: '10px 12px', textAlign: 'center', width: '70px', fontWeight: '800' }}>S.No</th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>{sec.col1}</th>
                      {hasCol2 && (
                        <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>{sec.col2 || 'Details'}</th>
                      )}
                      {previousPeriod && (
                        <th style={{ padding: '10px 12px', textAlign: 'right', width: '130px', fontWeight: '800', backgroundColor: '#1E3A8A' }}>
                          Last ({previousPeriod.period_label})
                        </th>
                      )}
                      <th style={{ padding: '10px 14px', textAlign: 'right', width: '150px', fontWeight: '800' }}>{sec.value_label}</th>
                      {!isClosed && (
                        <th style={{ padding: '10px 10px', textAlign: 'center', width: '60px', fontWeight: '800' }}>Del</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => {
                      const prev = getPrevMatch(sec.key, row);
                      return (
                        <tr key={`${sec.key}-${idx}`} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                          <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={row.s_no ?? ''}
                              onChange={(e) => handleRowChange(sec.key, idx, 's_no', e.target.value)}
                              style={{ width: '48px', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700' }}
                            />
                          </td>
                          <td style={{ padding: '7px 10px' }}>
                            <input
                              type="text"
                              disabled={isClosed}
                              value={row.label_primary ?? ''}
                              onChange={(e) => handleRowChange(sec.key, idx, 'label_primary', e.target.value)}
                              style={{ width: '100%', padding: '6px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                            />
                          </td>
                          {hasCol2 && (
                            <td style={{ padding: '7px 10px' }}>
                              <input
                                type="text"
                                disabled={isClosed}
                                value={row.label_secondary ?? ''}
                                onChange={(e) => handleRowChange(sec.key, idx, 'label_secondary', e.target.value)}
                                style={{ width: '100%', padding: '6px 9px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '600', boxSizing: 'border-box' }}
                              />
                            </td>
                          )}
                          {previousPeriod && (
                            <td style={{ padding: '7px 12px', textAlign: 'right', color: '#64748b', fontWeight: '700', backgroundColor: '#F1F5F9' }}>
                              {prev ? Number(prev.count_value || 0).toLocaleString('en-IN') : '—'}
                            </td>
                          )}
                          <td style={{ padding: '7px 10px', textAlign: 'right' }}>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              disabled={isClosed}
                              value={row.count_value ?? 0}
                              onChange={(e) => handleRowChange(sec.key, idx, 'count_value', e.target.value)}
                              style={{
                                width: '130px', textAlign: 'right', padding: '6px 9px', borderRadius: '6px',
                                border: '1px solid #3b82f6', fontWeight: '800', color: '#14245C', boxSizing: 'border-box'
                              }}
                            />
                          </td>
                          {!isClosed && (
                            <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(sec.key, idx)}
                                title="Delete row"
                                style={{ padding: '5px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ backgroundColor: '#10183A', color: '#ffffff', fontWeight: '900' }}>
                      <td colSpan={hasCol2 ? 3 : 2} style={{ padding: '11px 14px' }}>
                        {sec.total_label}
                      </td>
                      {previousPeriod && (
                        <td style={{ padding: '11px 12px', textAlign: 'right', color: '#CBD5E1' }}>
                          {(prevEntriesBySection[sec.key] || []).filter(r => r.row_kind === 'count').reduce((a, r) => a + Number(r.count_value || 0), 0).toLocaleString('en-IN')}
                        </td>
                      )}
                      <td style={{ padding: '11px 14px', textAlign: 'right', color: '#F5A524', fontSize: '15px' }}>
                        {Number(liveTotals[sec.key] || 0).toLocaleString('en-IN')}
                      </td>
                      {!isClosed && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })
      )}

      {editingPeriodId && (
        <MonthlyAttachmentsDashboardSection
          module="asset_audit"
          periodId={editingPeriodId}
          periodLabel={activePeriodObj?.period_label || ''}
          periods={periods}
          currentUser={currentUser}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}
