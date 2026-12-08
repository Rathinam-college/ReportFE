import React, { useState, useEffect, useMemo } from 'react';
import {
  Save, Plus, X, RefreshCw, Calendar, Building2, BedDouble,
  CheckCircle2, AlertCircle, LayoutGrid, Table
} from 'lucide-react';
import './HostelSpreadsheetEntry.css';

export default function HostelDailyOccupancyPanel({ viewMode, setViewMode, hideViewSwitcher = false }) {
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
            girls: parseInt(r.girls, 10) || 0,
            remarks: String(r.remarks || '').trim()
          })),
          bed_summary: bedSummary.map((r, idx) => ({
            s_no: idx + 1,
            metric_key: r.metric_key,
            metric_label: r.metric_label,
            boys: parseInt(r.boys, 10) || 0,
            girls: parseInt(r.girls, 10) || 0,
            remarks: String(r.remarks || '').trim()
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
      {/* Header Card */}
      <div className="hostel-section-card" style={{ padding: '16px 20px' }}>
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              backgroundColor: '#EAF0FF',
              color: '#14245C',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid #C7D7FE'
            }}>
              <Building2 size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 className="hostel-section-title" style={{ fontSize: '16px' }}>
                  Daily Institute Wise Occupied &amp; Bed Summary
                </h2>
                <span className="hostel-status-pill hostel-status-pill--open">
                  Daily Update · No Month Required
                </span>
              </div>
              <p className="hostel-section-subtitle">
                Live hostel occupancy snapshot across institutes and bed categories — updates directly to Dashboard
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {!hideViewSwitcher && setViewMode && (
              <div style={{ display: 'inline-flex', backgroundColor: '#F3F5FA', padding: '3px', borderRadius: '9999px', border: '1px solid #E1E6F2' }}>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`hostel-period-chip ${viewMode === 'cards' ? 'hostel-period-chip--active' : ''}`}
                  style={{ border: 'none' }}
                >
                  <LayoutGrid size={12} /> Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('sheet')}
                  className={`hostel-period-chip ${viewMode === 'sheet' ? 'hostel-period-chip--active' : ''}`}
                  style={{ border: 'none' }}
                >
                  <Table size={12} /> Grid
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('daily_institute')}
                  className={`hostel-period-chip ${viewMode === 'daily_institute' ? 'hostel-period-chip--active' : ''}`}
                  style={{ border: 'none' }}
                >
                  <Building2 size={12} /> Institute Wise (Daily)
                </button>
              </div>
            )}

            <label style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#F3F5FA',
              border: '1px solid #E1E6F2',
              padding: '4px 12px',
              borderRadius: '10px',
              minHeight: '40px'
            }}>
              <Calendar size={14} color="#2F4BB8" />
              <span style={{ fontSize: '11px', fontWeight: '800', color: '#5A6590', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                UPDATE DATE
              </span>
              <input
                type="date"
                value={updatedDate}
                onChange={(e) => setUpdatedDate(e.target.value)}
                style={{
                  background: '#FFFFFF',
                  color: '#10183A',
                  border: '1px solid #D5DCEE',
                  borderRadius: '8px',
                  padding: '4px 8px',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  outline: 'none'
                }}
              />
            </label>

            <button
              type="button"
              onClick={loadDailyData}
              disabled={loading}
              className="hostel-btn hostel-btn--outline"
            >
              <RefreshCw size={14} /> Refresh
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading}
              className="hostel-btn hostel-btn--gold"
            >
              <Save size={14} /> {saving ? 'Saving...' : 'Save daily occupancy'}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div style={{
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12.5px',
            fontWeight: '700',
            backgroundColor: statusMsg.type === 'success' ? '#E4F6EC' : '#FBE3E3',
            color: statusMsg.type === 'success' ? '#0F6B3A' : '#A32626',
            border: `1px solid ${statusMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`
          }}>
            {statusMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Two Cards Side by Side */}
      <div className="hostel-daily-grid">
        {/* LEFT: Institute wise occupied */}
        <div className="hostel-section-card">
          <div className="hostel-section-header" style={{ backgroundColor: '#FFF9DB', borderLeft: '6px solid #F5A524' }}>
            <h3 className="hostel-section-title">Daily institute wise occupied</h3>
            <button
              type="button"
              onClick={() => setInstitutes(prev => [...prev, { s_no: prev.length + 1, institute: '', boys: 0, girls: 0, remarks: '' }])}
              className="hostel-btn hostel-btn--outline"
              style={{ minHeight: '34px', padding: '5px 12px', fontSize: '12px' }}
            >
              <Plus size={13} /> Add institute
            </button>
          </div>

          <div className="hostel-table-wrap">
            <table className="hostel-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '160px' }}>Institute</th>
                  <th className="num-col" style={{ width: '96px' }}>Boys</th>
                  <th className="num-col" style={{ width: '96px' }}>Girls</th>
                  <th className="num-col" style={{ width: '80px' }}>Total</th>
                  <th className="center-col" style={{ width: '68px' }}>%</th>
                  <th style={{ minWidth: '150px' }}>Remarks</th>
                  <th className="center-col" style={{ width: '48px' }}></th>
                </tr>
              </thead>
              <tbody>
                {institutes.map((row, idx) => {
                  const b = parseInt(row.boys, 10) || 0;
                  const g = parseInt(row.girls, 10) || 0;
                  const tot = b + g;
                  const pct = instTotals.total > 0 ? Math.round((tot / instTotals.total) * 100) : 0;
                  const hasRmk = Boolean(row.remarks && String(row.remarks).trim());
                  return (
                    <tr key={idx}>
                      <td>
                        <input
                          value={row.institute}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, institute: e.target.value } : r))}
                          placeholder="Institute name"
                          className="hostel-remark-input"
                          style={{ minWidth: '140px', fontWeight: '700' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={row.boys}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, boys: e.target.value } : r))}
                          className="hostel-input hostel-input--boys"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={row.girls}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, girls: e.target.value } : r))}
                          className="hostel-input hostel-input--girls"
                        />
                      </td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#10183A' }}>
                        {tot.toLocaleString('en-IN')}
                      </td>
                      <td className="center-col">
                        <span style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '800',
                          backgroundColor: '#E4F6EC',
                          color: '#0F6B3A'
                        }}>
                          {pct}%
                        </span>
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`Remark for ${row.institute || 'institute'}`}
                          value={row.remarks || ''}
                          onChange={(e) => setInstitutes(p => p.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))}
                          placeholder="Optional remark..."
                          className={`hostel-remark-input ${hasRmk ? 'hostel-remark-input--filled' : ''}`}
                        />
                      </td>
                      <td className="center-col">
                        <button
                          type="button"
                          onClick={() => setInstitutes(p => p.filter((_, i) => i !== idx))}
                          title="Remove institute"
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '8px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#A32626',
                            backgroundColor: '#FBE3E3'
                          }}
                        >
                          <X size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF', fontWeight: '800' }}>
                  <td style={{ padding: '11px 12px' }}>Total</td>
                  <td className="num-col" style={{ padding: '11px 12px' }}>{instTotals.boys.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ padding: '11px 12px' }}>{instTotals.girls.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ padding: '11px 12px', color: '#F5A524' }}>{instTotals.total.toLocaleString('en-IN')}</td>
                  <td className="center-col" style={{ padding: '11px 12px' }}>100%</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* RIGHT: Bed capacity and occupancy summary */}
        <div className="hostel-section-card">
          <div className="hostel-section-header hostel-section-header--green">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BedDouble size={18} color="#0F6B3A" />
              <h3 className="hostel-section-title">Bed capacity and occupancy summary</h3>
            </div>
          </div>

          <div className="hostel-table-wrap">
            <table className="hostel-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '200px' }}>Category</th>
                  <th className="num-col" style={{ width: '96px' }}>Boys</th>
                  <th className="num-col" style={{ width: '96px' }}>Girls</th>
                  <th className="num-col" style={{ width: '88px' }}>Total</th>
                  <th style={{ minWidth: '150px' }}>Remarks</th>
                </tr>
              </thead>
              <tbody>
                <tr className="hostel-row--calc">
                  <td style={{ fontWeight: '800', color: '#10183A' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>Bed capacity total</span>
                      <span className="hostel-fx-tag">fx</span>
                    </div>
                  </td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.bed_capacity.boys.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.bed_capacity.girls.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800', color: '#14245C' }}>{summaryTotals.bed_capacity.total.toLocaleString('en-IN')}</td>
                  <td style={{ color: '#5A6590', fontSize: '12px' }}>—</td>
                </tr>
                <tr style={{ backgroundColor: '#EAF0FF' }}>
                  <td style={{ fontWeight: '800', color: '#2F4BB8' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>Occ total</span>
                      <span className="hostel-fx-tag">fx</span>
                    </div>
                  </td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.occ_total.boys.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.occ_total.girls.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800', color: '#2F4BB8' }}>{summaryTotals.occ_total.total.toLocaleString('en-IN')}</td>
                  <td style={{ color: '#5A6590', fontSize: '12px' }}>—</td>
                </tr>
                <tr className={summaryTotals.vacant.total >= 0 ? 'hostel-row--good' : 'hostel-row--bad'}>
                  <td style={{ fontWeight: '800', color: summaryTotals.vacant.total >= 0 ? '#0F6B3A' : '#A32626' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>Vacant</span>
                      <span className="hostel-fx-tag">fx</span>
                    </div>
                  </td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.vacant.boys.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.vacant.girls.toLocaleString('en-IN')}</td>
                  <td className="num-col" style={{ fontWeight: '800' }}>{summaryTotals.vacant.total.toLocaleString('en-IN')}</td>
                  <td style={{ color: '#5A6590', fontSize: '12px' }}>—</td>
                </tr>

                {bedSummary.map((row, idx) => {
                  const b = parseInt(row.boys, 10) || 0;
                  const g = parseInt(row.girls, 10) || 0;
                  const hasRmk = Boolean(row.remarks && String(row.remarks).trim());
                  return (
                    <tr key={row.metric_key || idx}>
                      <td style={{ fontWeight: '600', color: '#10183A' }}>
                        {row.metric_label}
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={row.boys}
                          onChange={(e) => setBedSummary(p => p.map((r, i) => i === idx ? { ...r, boys: e.target.value } : r))}
                          className="hostel-input hostel-input--boys"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={row.girls}
                          onChange={(e) => setBedSummary(p => p.map((r, i) => i === idx ? { ...r, girls: e.target.value } : r))}
                          className="hostel-input hostel-input--girls"
                        />
                      </td>
                      <td className="num-col" style={{ fontWeight: '800', color: '#10183A' }}>
                        {(b + g).toLocaleString('en-IN')}
                      </td>
                      <td>
                        <input
                          type="text"
                          aria-label={`Remark for ${row.metric_label}`}
                          value={row.remarks || ''}
                          onChange={(e) => setBedSummary(p => p.map((r, i) => i === idx ? { ...r, remarks: e.target.value } : r))}
                          placeholder="Optional remark..."
                          className={`hostel-remark-input ${hasRmk ? 'hostel-remark-input--filled' : ''}`}
                        />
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
