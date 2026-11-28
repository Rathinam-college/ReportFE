import React, { useState, useEffect, useMemo } from 'react';
import {
  Save, Plus, Trash2, RefreshCw, Calendar, Building2, BedDouble,
  CheckCircle2, AlertCircle, LayoutGrid, Table
} from 'lucide-react';

export default function HostelDailyOccupancyPanel({ viewMode, setViewMode }) {
  const [institutes, setInstitutes] = useState([]);
  const [bedSummary, setBedSummary] = useState([]);
  const [updatedDate, setUpdatedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const loadDailyData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/hostel/daily-occupancy');
      if (!res.ok) throw new Error('Failed to load daily occupancy');
      const data = await res.json();
      setInstitutes((data.institutes || []).map(r => ({ ...r })));
      setBedSummary((data.bed_summary || []).map(r => ({ ...r })));
      if (data.updated_date) setUpdatedDate(data.updated_date);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load daily data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDailyData();
  }, []);

  const instTotals = useMemo(() => {
    const boys = institutes.reduce((acc, r) => acc + (parseInt(r.boys, 10) || 0), 0);
    const girls = institutes.reduce((acc, r) => acc + (parseInt(r.girls, 10) || 0), 0);
    return { boys, girls, total: boys + girls };
  }, [institutes]);

  const summaryTotals = useMemo(() => {
    const byKey = {};
    bedSummary.forEach((r) => {
      byKey[r.metric_key] = {
        boys: parseInt(r.boys, 10) || 0,
        girls: parseInt(r.girls, 10) || 0
      };
    });
    const bcBoys = (byKey.college_bc?.boys || 0) + (byKey.college_sports_bc?.boys || 0) + (byKey.school_students_bc?.boys || 0);
    const bcGirls = (byKey.college_bc?.girls || 0) + (byKey.college_sports_bc?.girls || 0) + (byKey.school_students_bc?.girls || 0);
    const occBoys = (byKey.college_students_occ?.boys || 0) + (byKey.staff_occ?.boys || 0) + (byKey.college_sports_occ?.boys || 0) + (byKey.kpm_hostel_staff_occ?.boys || 0) + (byKey.school_students_occ?.boys || 0);
    const occGirls = (byKey.college_students_occ?.girls || 0) + (byKey.staff_occ?.girls || 0) + (byKey.college_sports_occ?.girls || 0) + (byKey.kpm_hostel_staff_occ?.girls || 0) + (byKey.school_students_occ?.girls || 0);
    return {
      bed_capacity: { boys: bcBoys, girls: bcGirls, total: bcBoys + bcGirls },
      occ_total: { boys: occBoys, girls: occGirls, total: occBoys + occGirls },
      vacant: { boys: bcBoys - occBoys, girls: bcGirls - occGirls, total: (bcBoys + bcGirls) - (occBoys + occGirls) }
    };
  }, [bedSummary]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setStatusMsg(null);
      const res = await fetch('/api/hostel/daily-occupancy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updated_date: updatedDate,
          institutes: institutes.map((r, idx) => ({
            s_no: idx + 1,
            institute: String(r.institute || '').trim(),
            boys: parseInt(r.boys, 10) || 0,
            girls: parseInt(r.girls, 10) || 0
          })),
          bed_summary: bedSummary.map((r, idx) => ({
            s_no: idx + 1,
            metric_key: r.metric_key,
            metric_label: r.metric_label,
            boys: parseInt(r.boys, 10) || 0,
            girls: parseInt(r.girls, 10) || 0
          }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Save failed');
      setInstitutes((data.institutes || []).map(r => ({ ...r })));
      setBedSummary((data.bed_summary || []).map(r => ({ ...r })));
      setStatusMsg({ type: 'success', text: `Saved daily update for ${updatedDate}` });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Error saving daily data' });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '7px 10px',
    borderRadius: '8px',
    border: '1px solid #d5ddf0',
    fontSize: '13px',
    fontWeight: '700',
    color: '#14245C',
    backgroundColor: '#ffffff',
    outline: 'none'
  };

  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '20px',
      border: '1px solid #e2e8f0',
      boxShadow: '0 4px 18px rgba(20, 36, 92, 0.05)',
      overflow: 'hidden',
      marginBottom: '24px'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 22px',
        background: 'linear-gradient(135deg, #14245C 0%, #1d3587 100%)',
        color: '#ffffff',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Building2 size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                Institute Wise Occupied & Bed Summary
              </h2>
              <span style={{
                fontSize: '11px',
                fontWeight: '800',
                padding: '2px 10px',
                borderRadius: '9999px',
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                color: '#6ee7b7',
                border: '1px solid rgba(110, 231, 183, 0.35)'
              }}>
                Daily Update · No Month Required
              </span>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#cbd5e1' }}>
              Live hostel occupancy snapshot across institutes and bed categories — updates directly to Dashboard
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {setViewMode && (
            <div style={{ display: 'inline-flex', backgroundColor: 'rgba(255,255,255,0.12)', padding: '3px', borderRadius: '9999px' }}>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '5px 12px', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                  backgroundColor: viewMode === 'cards' ? '#F5A524' : 'transparent',
                  color: viewMode === 'cards' ? '#14245C' : '#e2e8f0',
                  fontSize: '11.5px', fontWeight: '700'
                }}
              >
                <LayoutGrid size={12} /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sheet')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '5px 12px', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                  backgroundColor: viewMode === 'sheet' ? '#F5A524' : 'transparent',
                  color: viewMode === 'sheet' ? '#14245C' : '#e2e8f0',
                  fontSize: '11.5px', fontWeight: '700'
                }}
              >
                <Table size={12} /> Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('daily_institute')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '5px',
                  padding: '5px 12px', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                  backgroundColor: viewMode === 'daily_institute' ? '#F5A524' : 'transparent',
                  color: viewMode === 'daily_institute' ? '#14245C' : '#e2e8f0',
                  fontSize: '11.5px', fontWeight: '800'
                }}
              >
                <Building2 size={12} /> Institute Wise (Daily)
              </button>
            </div>
          )}

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            backgroundColor: 'rgba(255,255,255,0.12)', padding: '5px 10px', borderRadius: '10px'
          }}>
            <Calendar size={14} color="#F5A524" />
            <span style={{ fontSize: '11.5px', fontWeight: '700' }}>Update Date:</span>
            <input
              type="date"
              value={updatedDate}
              onChange={(e) => setUpdatedDate(e.target.value)}
              style={{
                background: '#ffffff', color: '#14245C', border: 'none', borderRadius: '6px',
                padding: '3px 7px', fontSize: '12px', fontWeight: '700'
              }}
            />
          </div>

          <button
            type="button"
            onClick={loadDailyData}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px',
              padding: '7px 12px', borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.1)',
              color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} /> Refresh
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '8px 16px', borderRadius: '10px', border: 'none',
              backgroundColor: '#F5A524', color: '#14245C',
              fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(245, 165, 36, 0.35)'
            }}
          >
            <Save size={14} /> {saving ? 'Saving...' : 'Save Daily Occupancy'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div style={{
          margin: '14px 22px 0 22px',
          padding: '10px 14px',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '12.5px',
          fontWeight: '700',
          backgroundColor: statusMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
          color: statusMsg.type === 'success' ? '#065f46' : '#991b1b',
          border: `1px solid ${statusMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Body Grid */}
      <div style={{
        padding: '20px 22px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
        gap: '20px'
      }}>
        {/* LEFT: Institute Wise Occupied */}
        <div style={{
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: '#ffffff'
        }}>
          <div style={{
            padding: '12px 16px',
            backgroundColor: '#FEF9C3',
            borderBottom: '1px solid #FDE047',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <span style={{ fontSize: '14px', fontWeight: '900', color: '#14245C' }}>
              Institute Wise Occupied
            </span>
            <button
              type="button"
              onClick={() => setInstitutes(prev => [...prev, { s_no: prev.length + 1, institute: '', boys: 0, girls: 0 }])}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '4px 10px', borderRadius: '8px', border: '1px solid #14245C',
                backgroundColor: '#ffffff', color: '#14245C', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer'
              }}
            >
              <Plus size={13} /> Add Institute
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Institute</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', width: '105px' }}>Boys</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', width: '105px' }}>Girls</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: '90px' }}>Total</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: '70px' }}>%</th>
                  <th style={{ padding: '10px 8px', textAlign: 'center', width: '48px' }}>Del</th>
                </tr>
              </thead>
              <tbody>
                {institutes.map((row, idx) => {
                  const b = parseInt(row.boys, 10) || 0;
                  const g = parseInt(row.girls, 10) || 0;
                  const tot = b + g;
                  const pct = instTotals.total > 0 ? Math.round((tot / instTotals.total) * 100) : 0;
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 10px' }}>
                        <input
                          value={row.institute}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, institute: e.target.value } : r))}
                          placeholder="Institute name"
                          style={inputStyle}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min="0"
                          value={row.boys}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, boys: e.target.value } : r))}
                          style={{ ...inputStyle, textAlign: 'right' }}
                        />
                      </td>
                      <td style={{ padding: '8px 8px' }}>
                        <input
                          type="number"
                          min="0"
                          value={row.girls}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, girls: e.target.value } : r))}
                          style={{ ...inputStyle, textAlign: 'right' }}
                        />
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '800', color: '#14245C' }}>
                        {tot.toLocaleString()}
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '700', color: '#0F6B3A' }}>
                        {pct}%
                      </td>
                      <td style={{ padding: '8px 6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setInstitutes(p => p.filter((_, i) => i !== idx))}
                          style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '4px' }}
                          title="Remove row"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ backgroundColor: '#F3F5FA', borderTop: '2px solid #14245C', fontWeight: '900', color: '#14245C' }}>
                  <td style={{ padding: '10px 12px' }}>Total</td>
                  <td style={{ padding: '10px 10px', textAlign: 'right' }}>{instTotals.boys.toLocaleString()}</td>
                  <td style={{ padding: '10px 10px', textAlign: 'right' }}>{instTotals.girls.toLocaleString()}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>{instTotals.total.toLocaleString()}</td>
                  <td style={{ padding: '10px 12px', textAlign: 'right' }}>100%</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT: Bed Capacity & Occupancy Summary */}
        <div style={{
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          overflow: 'hidden',
          backgroundColor: '#ffffff'
        }}>
          <div style={{
            padding: '12px 16px',
            backgroundColor: '#ecfdf5',
            borderBottom: '1px solid #a7f3d0',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <BedDouble size={16} color="#065f46" />
            <span style={{ fontSize: '14px', fontWeight: '900', color: '#064e3b' }}>
              Bed Capacity & Occupancy Summary (Daily)
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left' }}>Category</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', width: '105px' }}>Boys</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', width: '105px' }}>Girls</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: '95px' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ backgroundColor: '#f8fafc', fontWeight: '800', borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '9px 12px', color: '#0f172a' }}>Bed Capacity total (fx)</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right' }}>{summaryTotals.bed_capacity.boys.toLocaleString()}</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right' }}>{summaryTotals.bed_capacity.girls.toLocaleString()}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', color: '#14245C' }}>{summaryTotals.bed_capacity.total.toLocaleString()}</td>
                </tr>
                <tr style={{ backgroundColor: '#eff6ff', fontWeight: '800', borderBottom: '1px solid #bfdbfe' }}>
                  <td style={{ padding: '9px 12px', color: '#1e3a8a' }}>Occ total (fx)</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right' }}>{summaryTotals.occ_total.boys.toLocaleString()}</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right' }}>{summaryTotals.occ_total.girls.toLocaleString()}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', color: '#1d4ed8' }}>{summaryTotals.occ_total.total.toLocaleString()}</td>
                </tr>
                <tr style={{ backgroundColor: '#f0fdf4', fontWeight: '900', borderBottom: '2px solid #86efac' }}>
                  <td style={{ padding: '9px 12px', color: '#065f46' }}>Vacant (fx)</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right', color: '#047857' }}>{summaryTotals.vacant.boys.toLocaleString()}</td>
                  <td style={{ padding: '9px 10px', textAlign: 'right', color: '#047857' }}>{summaryTotals.vacant.girls.toLocaleString()}</td>
                  <td style={{ padding: '9px 12px', textAlign: 'right', color: '#065f46' }}>{summaryTotals.vacant.total.toLocaleString()}</td>
                </tr>

                {bedSummary.map((row, idx) => {
                  const b = parseInt(row.boys, 10) || 0;
                  const g = parseInt(row.girls, 10) || 0;
                  return (
                    <tr key={row.metric_key || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 12px', fontWeight: '600', color: '#334155' }}>
                        {row.metric_label}
                      </td>
                      <td style={{ padding: '6px 8px' }}>
                        <input
                          type="number"
                          min="0"
                          value={row.boys}
                          onChange={(e) => setBedSummary(p => p.map((r, i) => i === idx ? { ...r, boys: e.target.value } : r))}
                          style={{ ...inputStyle, textAlign: 'right' }}
                        />
                      </td>
                      <td style={{ padding: '6px 8px' }}>
                        <input
                          type="number"
                          min="0"
                          value={row.girls}
                          onChange={(e) => setBedSummary(p => p.map((r, i) => i === idx ? { ...r, girls: e.target.value } : r))}
                          style={{ ...inputStyle, textAlign: 'right' }}
                        />
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: '800', color: '#14245C' }}>
                        {(b + g).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
