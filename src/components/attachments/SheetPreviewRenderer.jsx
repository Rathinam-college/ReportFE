import React, { useEffect, useState, useMemo } from 'react';
import {
  FileSpreadsheet, ExternalLink, Download, Search, LoaderCircle, AlertCircle,
  ZoomIn, ZoomOut, RotateCw, ChevronLeft, ChevronRight, Presentation, Globe, FileText
} from 'lucide-react';
import {
  APP_BASE,
  getAttachmentDownloadUrl,
  getAttachmentViewUrl,
  getMasterSheetDownloadUrl,
  getMasterSheetViewUrl
} from '../../utils/api';

function resolveApiMediaUrl(rawPath, fallbackUrl) {
  if (!rawPath) return fallbackUrl;
  if (rawPath.startsWith('/api/')) return `${APP_BASE}${rawPath}`;
  return rawPath;
}

export default function SheetPreviewRenderer({
  item,
  source = 'master_sheet', // 'master_sheet' | 'attachment'
  height = 500
}) {
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [sheetSearch, setSheetSearch] = useState('');
  const [firstRowAsHeader, setFirstRowAsHeader] = useState(true);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  const downloadUrl = source === 'attachment' ? getAttachmentDownloadUrl(item) : getMasterSheetDownloadUrl(item);
  const fallbackViewUrl = source === 'attachment' ? getAttachmentViewUrl(item) : getMasterSheetViewUrl(item);

  useEffect(() => {
    if (!item?.id) {
      setPreviewData(null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setActiveSheetIdx(0);
    setSheetSearch('');
    setActiveSlideIdx(0);
    setZoomLevel(1);
    setRotation(0);

    const endpoint = source === 'attachment'
      ? `/api/attachments/${item.id}/preview`
      : `/api/master-sheets/${item.id}/preview`;

    fetch(endpoint, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.detail || `Preview failed (HTTP ${res.status})`);
        if (!cancelled) setPreviewData(data);
      })
      .catch((err) => {
        if (!cancelled && err.name !== 'AbortError') {
          setError(err.message || 'Could not load in-app preview.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [item?.id, source]);

  const sheets = useMemo(() => previewData?.sheets || [], [previewData]);
  const activeSheet = sheets[activeSheetIdx] || sheets[0] || null;

  const filteredSheetRows = useMemo(() => {
    if (!activeSheet || !Array.isArray(activeSheet.rows)) return [];
    const allRows = activeSheet.rows;
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return allRows;
    if (firstRowAsHeader && allRows.length > 0) {
      const header = allRows[0];
      const matches = allRows.slice(1).filter((r) =>
        r.some((cell) => String(cell ?? '').toLowerCase().includes(q))
      );
      return [header, ...matches];
    }
    return allRows.filter((r) =>
      r.some((cell) => String(cell ?? '').toLowerCase().includes(q))
    );
  }, [activeSheet, sheetSearch, firstRowAsHeader]);

  if (!item) return null;

  if (loading) {
    return (
      <div style={{
        minHeight: `${Math.min(height, 360)}px`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        backgroundColor: '#f8fafc',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        color: '#475569'
      }}>
        <LoaderCircle size={26} className="animate-spin" color="#14245C" />
        <span style={{ fontSize: '13px', fontWeight: '700' }}>Loading preview inside report software...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        padding: '28px 20px',
        backgroundColor: '#fef2f2',
        borderRadius: '12px',
        border: '1px solid #fecaca',
        textAlign: 'center',
        color: '#991b1b'
      }}>
        <AlertCircle size={28} style={{ margin: '0 auto 8px', display: 'block' }} />
        <div style={{ fontSize: '13.5px', fontWeight: '800', marginBottom: '6px' }}>{error}</div>
        <a
          href={downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          download={!item.is_link}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: '8px',
            backgroundColor: '#14245C',
            color: '#ffffff',
            fontSize: '12px',
            fontWeight: '700',
            textDecoration: 'none'
          }}
        >
          {item.is_link ? <ExternalLink size={14} /> : <Download size={14} />}
          <span>{item.is_link ? 'Open External Link' : 'Download Original File'}</span>
        </a>
      </div>
    );
  }

  const kind = previewData?.preview_kind || (item.is_link ? 'link' : item.file_type);
  const inlineMediaUrl = resolveApiMediaUrl(previewData?.view_url, fallbackViewUrl);

  // 1. SPREADSHEET PREVIEW (.xlsx, .xlsm, .csv)
  if (kind === 'spreadsheet' && sheets.length > 0) {
    const headerRow = firstRowAsHeader && filteredSheetRows.length > 0 ? filteredSheetRows[0] : null;
    const bodyRows = firstRowAsHeader && filteredSheetRows.length > 0 ? filteredSheetRows.slice(1) : filteredSheetRows;
    const colCount = activeSheet?.shown_cols || (headerRow?.length || (bodyRows[0]?.length || 0));

    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid #cbd5e1',
        borderRadius: '12px',
        overflow: 'hidden',
        backgroundColor: '#ffffff'
      }}>
        {/* Toolbar: Sheet Tabs + Search + Metadata */}
        <div style={{
          padding: '10px 14px',
          backgroundColor: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {sheets.map((sh, sIdx) => {
              const active = sIdx === activeSheetIdx;
              return (
                <button
                  key={`${sh.name}-${sIdx}`}
                  type="button"
                  onClick={() => setActiveSheetIdx(sIdx)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '8px',
                    border: active ? '1px solid #14245C' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#14245C' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {sh.name}
                </button>
              );
            })}
            <span style={{
              fontSize: '11px',
              fontWeight: '700',
              color: '#475569',
              backgroundColor: '#e2e8f0',
              padding: '3px 8px',
              borderRadius: '9999px'
            }}>
              {activeSheet?.total_rows || 0} rows × {activeSheet?.total_cols || 0} cols
              {activeSheet?.truncated ? ` (showing ${activeSheet.shown_rows}×${activeSheet.shown_cols})` : ''}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '700', color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={firstRowAsHeader}
                onChange={(e) => setFirstRowAsHeader(e.target.checked)}
              />
              <span>Row 1 Header</span>
            </label>
            <div style={{ position: 'relative', width: '190px' }}>
              <Search size={13} color="#64748b" style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search in sheet..."
                value={sheetSearch}
                onChange={(e) => setSheetSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '5px 8px 5px 28px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Spreadsheet Table */}
        <div style={{ overflow: 'auto', maxHeight: `${height}px`, backgroundColor: '#ffffff' }}>
          {colCount === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
              This worksheet has no visible cells.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              {headerRow && (
                <thead style={{ position: 'sticky', top: 0, zIndex: 4 }}>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{
                      padding: '8px 10px',
                      borderRight: '1px solid rgba(255,255,255,0.18)',
                      textAlign: 'center',
                      fontWeight: '800',
                      width: '44px',
                      backgroundColor: '#10183A'
                    }}>
                      #
                    </th>
                    {Array.from({ length: colCount }).map((_, cIdx) => (
                      <th
                        key={`h-${cIdx}`}
                        style={{
                          padding: '8px 10px',
                          borderRight: '1px solid rgba(255,255,255,0.16)',
                          textAlign: 'left',
                          fontWeight: '800',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {headerRow[cIdx] || `Col ${cIdx + 1}`}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {bodyRows.length === 0 ? (
                  <tr>
                    <td colSpan={colCount + 1} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                      No rows match "{sheetSearch}".
                    </td>
                  </tr>
                ) : bodyRows.map((rowVals, rIdx) => (
                  <tr
                    key={`r-${rIdx}`}
                    style={{
                      backgroundColor: rIdx % 2 === 0 ? '#ffffff' : '#f8fafc',
                      borderBottom: '1px solid #e2e8f0'
                    }}
                  >
                    <td style={{
                      padding: '6px 8px',
                      textAlign: 'center',
                      fontWeight: '700',
                      color: '#64748b',
                      backgroundColor: '#f1f5f9',
                      borderRight: '1px solid #e2e8f0'
                    }}>
                      {firstRowAsHeader ? rIdx + 2 : rIdx + 1}
                    </td>
                    {Array.from({ length: colCount }).map((_, cIdx) => {
                      const val = rowVals[cIdx] ?? '';
                      const isNumeric = val !== '' && /^-?[\d,]+(\.\d+)?$/.test(String(val).trim());
                      return (
                        <td
                          key={`c-${rIdx}-${cIdx}`}
                          style={{
                            padding: '6px 10px',
                            borderRight: '1px solid #e2e8f0',
                            color: '#0f172a',
                            fontWeight: isNumeric ? '650' : '500',
                            textAlign: isNumeric ? 'right' : 'left',
                            whiteSpace: 'nowrap',
                            maxWidth: '280px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                          title={String(val)}
                        >
                          {val !== '' ? val : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  // 2. EXTERNAL CLOUD / SHEET / WEB LINK PREVIEW
  if (kind === 'link' || item.is_link) {
    const embedUrl = previewData?.embed_url || item.file_path;
    const providerLabel = previewData?.provider === 'google_sheets'
      ? 'Google Sheets Live Preview'
      : previewData?.provider === 'google_drive_file' || previewData?.provider === 'google_drive_folder'
        ? 'Google Drive Live Preview'
        : previewData?.provider === 'google_docs'
          ? 'Google Docs Preview'
          : 'Live External Document Preview';

    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        border: '1px solid #cbd5e1',
        borderRadius: '12px',
        overflow: 'hidden',
        backgroundColor: '#ffffff'
      }}>
        <div style={{
          padding: '8px 14px',
          backgroundColor: '#eff6ff',
          borderBottom: '1px solid #bfdbfe',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: '700', color: '#1e3a8a' }}>
            <Globe size={15} />
            <span>{providerLabel}</span>
            <span style={{ color: '#475569', fontWeight: '600' }}>(If the host blocks embedding, click Open in New Tab)</span>
          </div>
          <a
            href={previewData?.url || item.file_path}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 12px',
              borderRadius: '8px',
              backgroundColor: '#14245C',
              color: '#ffffff',
              fontSize: '11.5px',
              fontWeight: '800',
              textDecoration: 'none'
            }}
          >
            <ExternalLink size={13} />
            <span>Open in New Tab</span>
          </a>
        </div>
        <iframe
          src={embedUrl}
          title={item.title || item.file_name || 'External Sheet Preview'}
          style={{
            width: '100%',
            height: `${height}px`,
            border: 'none',
            backgroundColor: '#ffffff'
          }}
        />
      </div>
    );
  }

  // 3. PDF PREVIEW
  if (kind === 'pdf') {
    return (
      <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
        <iframe
          src={`${inlineMediaUrl}#toolbar=1&navpanes=0`}
          title={item.file_name}
          style={{ width: '100%', height: `${height}px`, border: 'none', display: 'block' }}
        />
      </div>
    );
  }

  // 4. IMAGE PREVIEW
  if (kind === 'image') {
    return (
      <div style={{
        backgroundColor: '#0f172a',
        borderRadius: '12px',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#ffffff', padding: '4px 10px', borderRadius: '9999px' }}>
          <button type="button" onClick={() => setZoomLevel(z => Math.max(0.5, z - 0.25))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#334155' }} title="Zoom Out">
            <ZoomOut size={15} />
          </button>
          <span style={{ fontSize: '11.5px', fontWeight: '800', minWidth: '40px', textAlign: 'center' }}>{Math.round(zoomLevel * 100)}%</span>
          <button type="button" onClick={() => setZoomLevel(z => Math.min(3, z + 0.25))} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#334155' }} title="Zoom In">
            <ZoomIn size={15} />
          </button>
          <button type="button" onClick={() => setRotation(r => (r + 90) % 360)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#334155' }} title="Rotate">
            <RotateCw size={14} />
          </button>
        </div>
        <div style={{ overflow: 'auto', maxHeight: `${height - 40}px`, width: '100%', textAlign: 'center' }}>
          <img
            src={inlineMediaUrl}
            alt={item.title || item.file_name}
            style={{
              maxWidth: '100%',
              maxHeight: `${height - 56}px`,
              objectFit: 'contain',
              borderRadius: '8px',
              transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
              transition: 'transform 0.2s ease'
            }}
          />
        </div>
      </div>
    );
  }

  // 5. POWERPOINT PPTX SLIDE PREVIEW
  if (kind === 'ppt' && Array.isArray(previewData?.slides) && previewData.slides.length > 0) {
    const slides = previewData.slides;
    const activeSlide = slides[activeSlideIdx] || slides[0];
    return (
      <div style={{ border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#0f172a', color: '#ffffff' }}>
        <div style={{ padding: '10px 16px', backgroundColor: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '800' }}>
            <Presentation size={16} color="#F5A524" />
            <span>Slide {activeSlideIdx + 1} of {slides.length}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              disabled={activeSlideIdx === 0}
              onClick={() => setActiveSlideIdx(i => Math.max(0, i - 1))}
              style={{
                padding: '4px 10px', borderRadius: '6px', border: '1px solid #475569',
                backgroundColor: '#334155', color: '#ffffff', cursor: activeSlideIdx === 0 ? 'not-allowed' : 'pointer',
                opacity: activeSlideIdx === 0 ? 0.5 : 1, display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px'
              }}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={activeSlideIdx >= slides.length - 1}
              onClick={() => setActiveSlideIdx(i => Math.min(slides.length - 1, i + 1))}
              style={{
                padding: '4px 10px', borderRadius: '6px', border: '1px solid #475569',
                backgroundColor: '#334155', color: '#ffffff', cursor: activeSlideIdx >= slides.length - 1 ? 'not-allowed' : 'pointer',
                opacity: activeSlideIdx >= slides.length - 1 ? 0.5 : 1, display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px'
              }}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
        <div style={{ padding: '24px', minHeight: `${Math.min(height, 420)}px`, maxHeight: `${height}px`, overflowY: 'auto', backgroundColor: '#ffffff', color: '#0f172a' }}>
          <h3 style={{ margin: '0 0 14px 0', fontSize: '19px', fontWeight: '800', color: '#14245C', borderBottom: '2px solid #F5A524', paddingBottom: '8px' }}>
            {activeSlide.title}
          </h3>
          {activeSlide.text_blocks?.length > 0 && (
            <ul style={{ margin: '0 0 16px 0', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13.5px' }}>
              {activeSlide.text_blocks.map((tb, tIdx) => (
                <li key={tIdx} style={{ marginLeft: `${Math.min(tb.level || 0, 3) * 16}px` }}>{tb.text}</li>
              ))}
            </ul>
          )}
          {activeSlide.tables?.map((tbl, tbIdx) => (
            <div key={tbIdx} style={{ overflowX: 'auto', marginBottom: '12px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', border: '1px solid #cbd5e1' }}>
                <tbody>
                  {tbl.map((row, rIdx) => (
                    <tr key={rIdx} style={{ backgroundColor: rIdx === 0 ? '#eff6ff' : '#ffffff', fontWeight: rIdx === 0 ? '800' : '500' }}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} style={{ padding: '6px 10px', border: '1px solid #cbd5e1' }}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {activeSlide.notes && (
            <div style={{ marginTop: '14px', padding: '10px 12px', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', fontSize: '12px', color: '#78350f' }}>
              <strong>Speaker Notes:</strong> {activeSlide.notes}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. TEXT PREVIEW
  if (kind === 'text' && previewData?.text !== undefined) {
    return (
      <pre style={{
        margin: 0,
        padding: '16px',
        backgroundColor: '#0f172a',
        color: '#e2e8f0',
        borderRadius: '12px',
        maxHeight: `${height}px`,
        overflow: 'auto',
        fontSize: '12px',
        lineHeight: 1.5
      }}>
        {previewData.text}
      </pre>
    );
  }

  // 7. VIDEO / AUDIO
  if (kind === 'video') {
    return (
      <div style={{ backgroundColor: '#000', borderRadius: '12px', overflow: 'hidden', textAlign: 'center' }}>
        <video controls src={inlineMediaUrl} style={{ width: '100%', maxHeight: `${height}px` }} />
      </div>
    );
  }
  if (kind === 'audio') {
    return (
      <div style={{ padding: '20px', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
        <audio controls src={inlineMediaUrl} style={{ width: '100%' }} />
      </div>
    );
  }

  // 8. FALLBACK CARD (e.g. .xls or unsupported format)
  return (
    <div style={{
      padding: '32px 24px',
      backgroundColor: '#f8fafc',
      borderRadius: '12px',
      border: '1px solid #cbd5e1',
      textAlign: 'center'
    }}>
      {item.file_type === 'excel' ? <FileSpreadsheet size={38} color="#16a34a" style={{ margin: '0 auto 10px' }} /> : <FileText size={38} color="#14245C" style={{ margin: '0 auto 10px' }} />}
      <div style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a', marginBottom: '6px' }}>
        {item.title || item.file_name}
      </div>
      <p style={{ fontSize: '12.5px', color: '#475569', margin: '0 0 16px 0' }}>
        {previewData?.message || 'Inline preview is not available for this binary format. You can download the original file directly.'}
      </p>
      <a
        href={downloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        download={!item.is_link}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '9px 18px',
          borderRadius: '9999px',
          backgroundColor: '#14245C',
          color: '#ffffff',
          fontSize: '12.5px',
          fontWeight: '800',
          textDecoration: 'none'
        }}
      >
        <Download size={14} />
        <span>Download Original File</span>
      </a>
    </div>
  );
}
