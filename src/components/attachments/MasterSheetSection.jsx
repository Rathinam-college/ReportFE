import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet, UploadCloud, Link2, Eye, Download, Trash2, ExternalLink,
  Calendar, Plus, CheckCircle2, AlertCircle, Maximize2, X, FileText, Presentation, Image as ImageIcon, Layers
} from 'lucide-react';
import SheetPreviewRenderer from './SheetPreviewRenderer';
import { getMasterSheetDownloadUrl } from '../../utils/api';

const MODULE_TITLES = {
  food: 'Food Operations',
  hostel: 'Hostel Operations',
  transport: 'Transport Fleet',
  audit: 'Non-Academic Audit',
  purchase: 'Purchase Operations',
  store: 'Store Operations',
  asset_audit: 'Asset Audit',
  cctv: 'CCTV Operations'
};

function getFileTypeMeta(item) {
  if (item?.is_link && item?.file_type !== 'excel') {
    return { label: 'Master Link', bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe', Icon: Link2 };
  }
  switch (item?.file_type) {
    case 'excel':
      return {
        label: item?.is_link ? 'Live Google/Web Sheet' : 'Master Excel Sheet',
        bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', Icon: FileSpreadsheet
      };
    case 'pdf':
      return { label: 'PDF Document', bg: '#fef2f2', color: '#dc2626', border: '#fecaca', Icon: FileText };
    case 'ppt':
      return { label: 'Presentation (PPT)', bg: '#fff7ed', color: '#ea580c', border: '#fed7aa', Icon: Presentation };
    case 'image':
      return { label: 'Image', bg: '#eff6ff', color: '#0284c7', border: '#bfdbfe', Icon: ImageIcon };
    default:
      return { label: 'Document', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1', Icon: FileText };
  }
}

function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MasterSheetSection({
  module = 'food',
  mode = 'dashboard', // 'dashboard' | 'entry' | 'master'
  currentUser = null
}) {
  const canManageDefault = mode === 'entry' || mode === 'master';
  const [showManagePanel, setShowManagePanel] = useState(canManageDefault);
  const [manageTab, setManageTab] = useState('upload'); // 'upload' | 'link'

  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('all'); // 'all' | '2026-2027' | '2027-2028' ...
  const [items, setItems] = useState([]);
  const [summaryByYear, setSummaryByYear] = useState({});
  const [loading, setLoading] = useState(false);

  // Selected inline preview + fullscreen modal
  const [selectedPreviewItem, setSelectedPreviewItem] = useState(null);
  const [fullScreenPreview, setFullScreenPreview] = useState(false);

  // Upload & link form states
  const [formYear, setFormYear] = useState('2026-2027');
  const [customTitle, setCustomTitle] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [linkUrl, setLinkUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Add new fiscal year inline form
  const [showAddYear, setShowAddYear] = useState(false);
  const [newYearCode, setNewYearCode] = useState('');
  const [addingYear, setAddingYear] = useState(false);

  const [statusMsg, setStatusMsg] = useState(null);
  const fileInputRef = useRef(null);

  const loadMasterSheets = useCallback(async (yrFilter = selectedYear) => {
    setLoading(true);
    try {
      const qs = yrFilter && yrFilter !== 'all'
        ? `?module=${encodeURIComponent(module)}&fiscal_year=${encodeURIComponent(yrFilter)}`
        : `?module=${encodeURIComponent(module)}`;
      const res = await fetch(`/api/master-sheets${qs}`);
      if (!res.ok) throw new Error(`Failed to fetch master sheets (HTTP ${res.status})`);
      const data = await res.json();
      const loadedYears = Array.isArray(data.years) ? data.years : [];
      const loadedItems = Array.isArray(data.items) ? data.items : [];
      setYears(loadedYears);
      setItems(loadedItems);
      setSummaryByYear(data.summary && typeof data.summary === 'object' ? data.summary : {});

      if (loadedYears.length > 0 && !loadedYears.some(y => y.year_code === formYear)) {
        setFormYear(loadedYears[0].year_code);
      }

      setSelectedPreviewItem((prev) => {
        if (prev && loadedItems.some(it => it.id === prev.id)) {
          return loadedItems.find(it => it.id === prev.id);
        }
        return loadedItems[0] || null;
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Master Sheets.' });
    } finally {
      setLoading(false);
    }
  }, [module, selectedYear, formYear]);

  useEffect(() => {
    loadMasterSheets(selectedYear);
  }, [loadMasterSheets, selectedYear]);

  const handleYearFilterClick = (yrCode) => {
    setSelectedYear(yrCode);
    if (yrCode !== 'all') setFormYear(yrCode);
  };

  const handleCreateFiscalYear = async (e) => {
    e.preventDefault();
    const cleaned = newYearCode.trim();
    if (!/^\d{4}-\d{4}$/.test(cleaned)) {
      setStatusMsg({ type: 'error', text: 'Enter year format like 2027-2028 or 2028-2029.' });
      return;
    }
    setAddingYear(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/fiscal-years', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year_code: cleaned })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Could not create fiscal year');
      setNewYearCode('');
      setShowAddYear(false);
      setFormYear(cleaned);
      setSelectedYear(cleaned);
      setStatusMsg({ type: 'success', text: `Fiscal Year ${cleaned} is ready.` });
      await loadMasterSheets(cleaned);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not add fiscal year' });
    } finally {
      setAddingYear(false);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setStatusMsg({ type: 'error', text: 'Select at least one Excel, PDF, PPT, or document file to upload.' });
      return;
    }
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append('module', module);
      fd.append('fiscal_year_code', formYear);
      fd.append('title', customTitle.trim());
      fd.append('notes', customNotes.trim());
      fd.append('uploaded_by', currentUser?.full_name || currentUser?.username || 'User');
      selectedFiles.forEach(f => fd.append('files', f));

      const res = await fetch('/api/master-sheets/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');

      setSelectedFiles([]);
      setCustomTitle('');
      setCustomNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setStatusMsg({ type: 'success', text: data.message || `Uploaded master sheet for FY ${formYear}.` });

      const nextYr = selectedYear === 'all' ? 'all' : formYear;
      await loadMasterSheets(nextYr);
      if (Array.isArray(data.items) && data.items[0]) {
        setSelectedPreviewItem(data.items[0]);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Upload failed' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    if (!linkUrl.trim()) {
      setStatusMsg({ type: 'error', text: 'Paste a Google Sheet, Google Drive, or Master Sheet URL.' });
      return;
    }
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/master-sheets/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module,
          fiscal_year_code: formYear,
          title: customTitle.trim() || linkUrl.trim(),
          url: linkUrl.trim(),
          notes: customNotes.trim(),
          uploaded_by: currentUser?.full_name || currentUser?.username || 'User'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Could not save link');

      setLinkUrl('');
      setCustomTitle('');
      setCustomNotes('');
      setStatusMsg({ type: 'success', text: data.message || `Added master sheet link for FY ${formYear}.` });

      const nextYr = selectedYear === 'all' ? 'all' : formYear;
      await loadMasterSheets(nextYr);
      if (data.item) setSelectedPreviewItem(data.item);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not save link' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteItem = async (item) => {
    if (!window.confirm(`Delete master sheet "${item.title || item.file_name}" (FY ${item.fiscal_year_code})?`)) return;
    try {
      const res = await fetch(`/api/master-sheets/${item.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Delete failed');
      setStatusMsg({ type: 'success', text: `Deleted "${item.title || item.file_name}".` });
      await loadMasterSheets(selectedYear);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Delete failed' });
    }
  };

  const totalAllYearsCount = useMemo(
    () => Object.values(summaryByYear).reduce((acc, c) => acc + Number(c || 0), 0),
    [summaryByYear]
  );

  const modLabel = MODULE_TITLES[module] || module.toUpperCase();

  return (
    <section style={{
      backgroundColor: '#ffffff',
      borderRadius: '18px',
      border: '1.5px solid #cbd5e1',
      padding: '22px',
      boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      fontFamily: "'Plus Jakarta Sans', sans-serif"
    }}>
      {/* Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            backgroundColor: '#14245C',
            color: '#F5A524',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Layers size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#14245C' }}>
                {modLabel} · Master Sheet (Full Year &amp; Next Year)
              </h3>
              <span style={{
                fontSize: '11px',
                fontWeight: '800',
                padding: '3px 10px',
                borderRadius: '9999px',
                backgroundColor: '#FFF4DB',
                color: '#8A4A00',
                border: '1px solid #FDE68A'
              }}>
                {totalAllYearsCount} Master {totalAllYearsCount === 1 ? 'File' : 'Files'}
              </span>
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: '#64748b' }}>
              Full-year &amp; upcoming-year master data sheets (Excel uploads or live links) with instant preview inside the software.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowManagePanel(v => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              minHeight: '38px',
              padding: '7px 14px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: showManagePanel ? '#14245C' : '#F5A524',
              color: showManagePanel ? '#ffffff' : '#14245C',
              fontSize: '12.5px',
              fontWeight: '800',
              cursor: 'pointer'
            }}
          >
            <UploadCloud size={15} />
            <span>{showManagePanel ? 'Hide Upload / Link Form' : '+ Upload / Link Master Sheet'}</span>
          </button>
        </div>
      </div>

      {/* Fiscal Year Switcher */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        padding: '10px 14px',
        borderRadius: '12px',
        backgroundColor: '#F3F5FA',
        border: '1px solid #E1E6F2'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '800', color: '#14245C' }}>
            <Calendar size={14} /> Fiscal Year:
          </span>
          <button
            type="button"
            onClick={() => handleYearFilterClick('all')}
            style={{
              padding: '5px 12px',
              borderRadius: '9999px',
              border: selectedYear === 'all' ? '1px solid #14245C' : '1px solid #cbd5e1',
              backgroundColor: selectedYear === 'all' ? '#14245C' : '#ffffff',
              color: selectedYear === 'all' ? '#ffffff' : '#334155',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer'
            }}
          >
            All Years ({totalAllYearsCount})
          </button>
          {years.map((y, idx) => {
            const isSel = selectedYear === y.year_code;
            const cnt = Number(summaryByYear[y.year_code] || 0);
            const tag = idx === 0 ? 'Current Year' : idx === 1 ? 'Next Year' : '';
            return (
              <button
                key={y.year_code}
                type="button"
                onClick={() => handleYearFilterClick(y.year_code)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '9999px',
                  border: isSel ? '1px solid #14245C' : '1px solid #cbd5e1',
                  backgroundColor: isSel ? '#14245C' : '#ffffff',
                  color: isSel ? '#ffffff' : '#334155',
                  fontSize: '12px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>FY {y.year_code}</span>
                {tag && (
                  <span style={{
                    fontSize: '10px',
                    padding: '1px 6px',
                    borderRadius: '9999px',
                    backgroundColor: isSel ? 'rgba(245,165,36,0.22)' : '#FFF4DB',
                    color: isSel ? '#F5A524' : '#8A4A00'
                  }}>
                    {tag}
                  </span>
                )}
                <span style={{ opacity: 0.85 }}>({cnt})</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {!showAddYear ? (
            <button
              type="button"
              onClick={() => setShowAddYear(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 11px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#14245C',
                fontSize: '11.5px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              <Plus size={13} />
              <span>Add Year</span>
            </button>
          ) : (
            <form onSubmit={handleCreateFiscalYear} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="text"
                placeholder="e.g. 2028-2029"
                value={newYearCode}
                onChange={(e) => setNewYearCode(e.target.value)}
                style={{
                  width: '120px',
                  padding: '5px 8px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px'
                }}
              />
              <button
                type="submit"
                disabled={addingYear}
                style={{
                  padding: '5px 10px',
                  borderRadius: '7px',
                  border: 'none',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                {addingYear ? 'Adding...' : 'Save Year'}
              </button>
              <button
                type="button"
                onClick={() => { setShowAddYear(false); setNewYearCode(''); }}
                style={{
                  padding: '5px 8px',
                  borderRadius: '7px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  fontSize: '11.5px',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </div>

      {statusMsg && (
        <div role="status" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          borderRadius: '10px',
          backgroundColor: statusMsg.type === 'error' ? '#fef2f2' : '#f0fdf4',
          color: statusMsg.type === 'error' ? '#991b1b' : '#166534',
          border: `1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
          fontSize: '12.5px',
          fontWeight: '700'
        }}>
          {statusMsg.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* UPLOAD / LINK PANEL */}
      {showManagePanel && (
        <div style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '14px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'inline-flex', backgroundColor: '#e2e8f0', padding: '3px', borderRadius: '9px', gap: '4px' }}>
              {[
                { id: 'upload', label: 'Upload Master File (.xlsx / .pdf / .pptx)', Icon: UploadCloud },
                { id: 'link', label: 'Attach Master Link (Google Sheet / Drive)', Icon: Link2 }
              ].map(t => {
                const active = manageTab === t.id;
                const TIcon = t.Icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setManageTab(t.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 12px',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: active ? '#14245C' : 'transparent',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    <TIcon size={14} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Target Year:</label>
              <select
                value={formYear}
                onChange={(e) => setFormYear(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  backgroundColor: '#ffffff'
                }}
              >
                {years.map(y => (
                  <option key={y.year_code} value={y.year_code}>FY {y.year_code}</option>
                ))}
              </select>
            </div>
          </div>

          {manageTab === 'upload' ? (
            <form onSubmit={handleUploadSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', alignItems: 'end' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Master Sheet File(s) *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".xlsx,.xlsm,.xls,.csv,.pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                  onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Title (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Food Full Year Master Sheet 2026-27"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Annual menu/budget/vendor master..."
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  minHeight: '36px',
                  padding: '8px 16px',
                  borderRadius: '9px',
                  border: 'none',
                  backgroundColor: submitting ? '#94a3b8' : '#14245C',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <UploadCloud size={15} />
                <span>{submitting ? 'Uploading...' : `Upload to FY ${formYear}`}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLinkSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px', alignItems: 'end' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Google Sheet / Drive / Master Link URL *
                </label>
                <input
                  type="url"
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Link Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Food Annual Master Sheet (Next Year)"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Yearly sheet link description..."
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  minHeight: '36px',
                  padding: '8px 16px',
                  borderRadius: '9px',
                  border: 'none',
                  backgroundColor: submitting ? '#94a3b8' : '#14245C',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Link2 size={15} />
                <span>{submitting ? 'Saving...' : `Save Link for FY ${formYear}`}</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* LIST + INLINE LIVE PREVIEW */}
      {loading && items.length === 0 ? (
        <div style={{ padding: '28px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          Loading Master Sheets...
        </div>
      ) : items.length === 0 ? (
        <div style={{
          padding: '28px 18px',
          borderRadius: '14px',
          border: '1.5px dashed #cbd5e1',
          backgroundColor: '#f8fafc',
          textAlign: 'center',
          color: '#475569'
        }}>
          <FileSpreadsheet size={30} color="#94a3b8" style={{ margin: '0 auto 8px', display: 'block' }} />
          <div style={{ fontSize: '14px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
            No Master Sheet uploaded or linked {selectedYear === 'all' ? 'yet' : `for FY ${selectedYear}`}
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
            Click <strong>+ Upload / Link Master Sheet</strong> above to add full-year ({years[0]?.year_code || '2026-2027'}) or next-year ({years[1]?.year_code || '2027-2028'}) master sheets and preview them directly inside the software.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Master Sheet Item Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {items.map((item) => {
              const badge = getFileTypeMeta(item);
              const BIcon = badge.Icon;
              const isActive = selectedPreviewItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedPreviewItem(item)}
                  style={{
                    borderRadius: '14px',
                    border: isActive ? '2px solid #14245C' : '1px solid #cbd5e1',
                    backgroundColor: isActive ? '#f8fafc' : '#ffffff',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    cursor: 'pointer',
                    boxShadow: isActive ? '0 4px 14px rgba(20, 36, 92, 0.1)' : 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      backgroundColor: badge.bg,
                      color: badge.color,
                      border: `1px solid ${badge.border}`
                    }}>
                      <BIcon size={12} />
                      <span>{badge.label}</span>
                    </span>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '3px 8px',
                      borderRadius: '9999px',
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      border: '1px solid #bfdbfe'
                    }}>
                      FY {item.fiscal_year_code}
                    </span>
                  </div>

                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#10183A', wordBreak: 'break-word' }}>
                      {item.title || item.file_name}
                    </div>
                    {item.title && item.title !== item.file_name && !item.is_link && (
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{item.file_name}</div>
                    )}
                    {item.notes && (
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>{item.notes}</div>
                    )}
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                      By {item.uploaded_by || 'User'}
                      {formatFileSize(item.file_size) ? ` • ${formatFileSize(item.file_size)}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginTop: 'auto', paddingTop: '6px', borderTop: '1px solid #edf0f8' }}>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setSelectedPreviewItem(item); }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: isActive ? '#14245C' : '#eff6ff',
                        color: isActive ? '#ffffff' : '#1d4ed8',
                        fontSize: '11.5px',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      <Eye size={13} />
                      <span>{isActive ? 'Previewing' : 'Preview'}</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <a
                        href={getMasterSheetDownloadUrl(item)}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={!item.is_link}
                        onClick={(e) => e.stopPropagation()}
                        title={item.is_link ? 'Open link in new tab' : 'Download file'}
                        style={{
                          padding: '5px 9px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#334155',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11.5px',
                          fontWeight: '700',
                          textDecoration: 'none'
                        }}
                      >
                        {item.is_link ? <ExternalLink size={13} /> : <Download size={13} />}
                      </a>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleDeleteItem(item); }}
                        title="Delete master sheet"
                        style={{
                          padding: '5px 8px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          backgroundColor: '#fef2f2',
                          color: '#dc2626',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center'
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline In-Software Preview */}
          {selectedPreviewItem && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Eye size={16} color="#14245C" />
                  <span style={{ fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
                    In-App Preview: {selectedPreviewItem.title || selectedPreviewItem.file_name}
                  </span>
                  <span style={{
                    fontSize: '11px', fontWeight: '800', padding: '2px 8px',
                    borderRadius: '9999px', backgroundColor: '#eff6ff', color: '#1d4ed8'
                  }}>
                    FY {selectedPreviewItem.fiscal_year_code}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setFullScreenPreview(true)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid #14245C',
                      backgroundColor: '#ffffff',
                      color: '#14245C',
                      fontSize: '12px',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    <Maximize2 size={13} />
                    <span>Expand Full Preview</span>
                  </button>
                </div>
              </div>

              <SheetPreviewRenderer item={selectedPreviewItem} source="master_sheet" height={480} />
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Preview Modal */}
      {fullScreenPreview && selectedPreviewItem && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div style={{
            width: '100%',
            maxWidth: '1280px',
            maxHeight: '92vh',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            padding: '18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            overflow: 'hidden'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '15px', color: '#14245C' }}>
                  {selectedPreviewItem.title || selectedPreviewItem.file_name}
                </strong>
                <span style={{
                  fontSize: '11px', fontWeight: '800', padding: '2px 8px',
                  borderRadius: '9999px', backgroundColor: '#eff6ff', color: '#1d4ed8'
                }}>
                  FY {selectedPreviewItem.fiscal_year_code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFullScreenPreview(false)}
                aria-label="Close full preview"
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '12px',
                  fontWeight: '700'
                }}
              >
                <X size={15} />
                <span>Close</span>
              </button>
            </div>
            <div style={{ overflow: 'auto', flex: 1 }}>
              <SheetPreviewRenderer item={selectedPreviewItem} source="master_sheet" height={680} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
