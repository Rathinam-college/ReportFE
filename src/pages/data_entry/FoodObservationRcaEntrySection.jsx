import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck, ShieldAlert, Plus, Save, RefreshCw, Trash2, CheckCircle2, AlertCircle
} from 'lucide-react';

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};

export default function FoodObservationRcaEntrySection({
  mode = 'observation', // 'observation' | 'rca'
  currentUser = null,
  onSaved = null
}) {
  const isObs = mode === 'observation';
  const apiBase = isObs ? '/api/food/observations' : '/api/food/rca-reports';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'ok'|'err', text }

  const loadData = async () => {
    setLoading(true);
    setBanner(null);
    try {
      const res = await fetch(apiBase);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || 'Failed to load records');
      setRows((data.rows || []).map((r) => ({ ...r })));
      setDirty(false);
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Unable to load data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [apiBase]);

  const totals = useMemo(() => {
    if (isObs) {
      const total = rows.reduce((s, r) => s + num(r.total_complaints), 0);
      const finished = rows.reduce((s, r) => s + num(r.finished), 0);
      const open = Math.max(0, total - finished);
      const rate = total > 0 ? ((finished / total) * 100).toFixed(1) : '100.0';
      return { total, finished, open, rate };
    }
    const total = rows.reduce((s, r) => s + num(r.food_complaints), 0);
    let peak = { label: '—', count: 0 };
    rows.forEach((r) => {
      const c = num(r.food_complaints);
      if (c >= peak.count && c > 0) peak = { label: r.period_label || '—', count: c };
    });
    return { total, peak };
  }, [rows, isObs]);

  const updateRow = (idx, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
    setDirty(true);
    setBanner(null);
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      isObs
        ? { period_label: '', total_complaints: 0, finished: 0, notes: '' }
        : { period_label: '', food_complaints: 0, notes: '' }
    ]);
    setDirty(true);
    setBanner(null);
  };

  const deleteRow = (idx) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
    setBanner(null);
  };

  const handleSave = async () => {
    const cleaned = rows
      .map((r) => ({
        period_label: String(r.period_label || '').trim(),
        ...(isObs
          ? {
              total_complaints: num(r.total_complaints),
              finished: num(r.finished)
            }
          : {
              food_complaints: num(r.food_complaints)
            }),
        notes: String(r.notes || '').trim()
      }))
      .filter((r) => r.period_label.length > 0);

    if (cleaned.length === 0) {
      setBanner({ type: 'err', text: 'Add at least one month with a label before saving.' });
      return;
    }

    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiBase}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: cleaned,
          updated_by: currentUser?.username || currentUser?.email || 'admin'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || 'Save failed');
      setRows((data.rows || []).map((r) => ({ ...r })));
      setDirty(false);
      setBanner({ type: 'ok', text: data.message || 'Saved successfully.' });
      if (onSaved) onSaved();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Unable to save data' });
    } finally {
      setSaving(false);
    }
  };

  const Icon = isObs ? ClipboardCheck : ShieldAlert;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Navy Banner matching FoodFeedbackEntrySection */}
      <div style={{
        background: 'linear-gradient(135deg, #14245C 0%, #1E3278 100%)',
        borderRadius: '16px',
        padding: '20px 24px',
        color: '#ffffff',
        border: '1.5px solid #263E91',
        boxShadow: '0 8px 24px rgba(20, 36, 92, 0.14)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'rgba(245, 165, 36, 0.16)',
              border: '1.5px solid rgba(245, 165, 36, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#F5A524',
              flexShrink: 0
            }}>
              <Icon size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', letterSpacing: '-0.02em' }}>
                {isObs
                  ? 'Kitchen & Food Court Observation — Monthly Entry'
                  : 'Food Complaint RCA Report — Monthly Entry'}
              </h2>
              <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.78)', fontWeight: '500' }}>
                {isObs
                  ? `Month-wise complaints raised & closures • Complaints Raised: ${totals.total} • Finished: ${totals.finished} • Closure Rate: ${totals.rate}%`
                  : `Month-wise Root Cause Analysis (RCA) food complaints • Total: ${totals.total} • Peak: ${totals.peak.label} (${totals.peak.count})`}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={addRow}
              style={{
                padding: '8px 14px',
                borderRadius: '9px',
                border: '1px solid rgba(255,255,255,0.28)',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Plus size={14} /> Add Month
            </button>
            <button
              type="button"
              onClick={loadData}
              disabled={loading || saving}
              style={{
                padding: '8px 14px',
                borderRadius: '9px',
                border: '1px solid rgba(255,255,255,0.28)',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <RefreshCw size={14} /> Reload
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              style={{
                padding: '8px 18px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: dirty ? '#F5A524' : '#18A058',
                color: dirty ? '#14245C' : '#ffffff',
                fontSize: '12.5px',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Save size={14} /> {saving ? 'Saving...' : dirty ? 'Save Changes' : 'Saved'}
            </button>
          </div>
        </div>
      </div>

      {/* Status Banner */}
      {banner && (
        <div style={{
          padding: '10px 14px',
          borderRadius: '10px',
          border: `1px solid ${banner.type === 'ok' ? '#86EFAC' : '#FCA5A5'}`,
          backgroundColor: banner.type === 'ok' ? '#F0FDF4' : '#FEF2F2',
          color: banner.type === 'ok' ? '#166534' : '#991B1B',
          fontSize: '12.5px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {banner.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Editable Table */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #E1E6F2',
        boxShadow: '0 2px 10px rgba(20,36,92,0.04)',
        overflow: 'hidden'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F3F5FA', borderBottom: '1.5px solid #E1E6F2', color: '#14245C' }}>
                <th style={{ padding: '12px 14px', textAlign: 'left', fontWeight: '800', width: '56px' }}>S.No</th>
                <th style={{ padding: '12px 14px', textAlign: 'left', fontWeight: '800', width: '140px' }}>Month</th>
                {isObs ? (
                  <>
                    <th style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', width: '160px' }}>Complaints Raised</th>
                    <th style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', width: '140px' }}>Finished</th>
                    <th style={{ padding: '12px 14px', textAlign: 'center', fontWeight: '800', width: '100px' }}>Open</th>
                    <th style={{ padding: '12px 14px', textAlign: 'center', fontWeight: '800', width: '110px' }}>Closure %</th>
                  </>
                ) : (
                  <th style={{ padding: '12px 14px', textAlign: 'right', fontWeight: '800', width: '160px' }}>Food Complaints</th>
                )}
                <th style={{ padding: '12px 14px', textAlign: 'left', fontWeight: '800' }}>Notes / Incident Details</th>
                <th style={{ padding: '12px 14px', textAlign: 'center', fontWeight: '800', width: '64px' }}>Del</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isObs ? 8 : 5} style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>
                    Loading from PostgreSQL...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={isObs ? 8 : 5} style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontWeight: '600' }}>
                    No records yet. Click &quot;Add Month&quot; to begin.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => {
                  const tc = num(row.total_complaints);
                  const fc = num(row.finished);
                  const openCnt = Math.max(0, tc - fc);
                  const pct = tc > 0 ? ((fc / tc) * 100).toFixed(1) : '100.0';
                  return (
                    <tr key={row.id || `new-${idx}`} style={{ borderBottom: '1px solid #EEF2F8' }}>
                      <td style={{ padding: '10px 14px', fontWeight: '700', color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '8px 10px' }}>
                        <input
                          type="text"
                          value={row.period_label || ''}
                          onChange={(e) => updateRow(idx, 'period_label', e.target.value)}
                          placeholder="e.g. Dec'26"
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid #CBD5E1',
                            fontSize: '13px',
                            fontWeight: '700',
                            color: '#14245C',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      {isObs ? (
                        <>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="number"
                              min="0"
                              value={row.total_complaints ?? 0}
                              onChange={(e) => updateRow(idx, 'total_complaints', e.target.value)}
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1px solid #CBD5E1',
                                fontSize: '13px',
                                fontWeight: '700',
                                textAlign: 'right',
                                boxSizing: 'border-box'
                              }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px' }}>
                            <input
                              type="number"
                              min="0"
                              value={row.finished ?? 0}
                              onChange={(e) => updateRow(idx, 'finished', e.target.value)}
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1px solid #CBD5E1',
                                fontSize: '13px',
                                fontWeight: '700',
                                textAlign: 'right',
                                boxSizing: 'border-box'
                              }}
                            />
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '9999px',
                              fontSize: '12px',
                              fontWeight: '800',
                              backgroundColor: openCnt > 0 ? '#FEF3C7' : '#DCFCE7',
                              color: openCnt > 0 ? '#92400E' : '#166534'
                            }}>
                              {openCnt}
                            </span>
                          </td>
                          <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '800', color: openCnt > 0 ? '#D97706' : '#0F6B3A' }}>
                            {pct}%
                          </td>
                        </>
                      ) : (
                        <td style={{ padding: '8px 10px' }}>
                          <input
                            type="number"
                            min="0"
                            value={row.food_complaints ?? 0}
                            onChange={(e) => updateRow(idx, 'food_complaints', e.target.value)}
                            style={{
                              width: '100%',
                              padding: '8px 10px',
                              borderRadius: '8px',
                              border: '1px solid #CBD5E1',
                              fontSize: '13px',
                              fontWeight: '800',
                              color: num(row.food_complaints) > 0 ? '#DC2626' : '#0F6B3A',
                              textAlign: 'right',
                              boxSizing: 'border-box'
                            }}
                          />
                        </td>
                      )}
                      <td style={{ padding: '8px 10px' }}>
                        <input
                          type="text"
                          value={row.notes || ''}
                          onChange={(e) => updateRow(idx, 'notes', e.target.value)}
                          placeholder={isObs ? 'Open item remarks / location...' : 'Incident details / RCA reference...'}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid #CBD5E1',
                            fontSize: '12.5px',
                            color: '#334155',
                            boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => deleteRow(idx)}
                          title="Delete month"
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            border: '1px solid #FEE2E2',
                            backgroundColor: '#FFF5F5',
                            color: '#DC2626',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
