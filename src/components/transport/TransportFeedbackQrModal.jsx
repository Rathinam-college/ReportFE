import React, { useState, useEffect, useRef } from 'react';
import {
  QrCode, X, Download, Printer, Copy, Check, FileDown, Lock,
  Layers, ExternalLink, RefreshCw, AlertCircle
} from 'lucide-react';
import { APP_BASE } from '../../utils/api';

// Permanently locked Transport feedback URL — safe to print & paste across ALL buses
const PERMANENT_TRANSPORT_URL = 'https://rguedu.in/Report/#transport-feedback';

export default function TransportFeedbackQrModal({
  isOpen,
  onClose
}) {
  const [pdfLayout, setPdfLayout] = useState('4up'); // '4up' | '2up' | '1up'
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [stickerPreviewUrl, setStickerPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewBlobRef = useRef('');

  const stickerApiUrl = `${APP_BASE}/api/transport/feedback/qr/sticker.png`;

  useEffect(() => {
    if (!isOpen) return undefined;
    setErrorMsg('');
    const ctrl = new AbortController();
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    fetch(`${stickerApiUrl}?inline=true`, { signal: ctrl.signal, cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Preview failed (${res.status})`);
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.startsWith('image/')) {
          throw new Error('Server returned an unexpected response instead of a PNG image.');
        }
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        const objUrl = URL.createObjectURL(blob);
        if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current);
        previewBlobRef.current = objUrl;
        setStickerPreviewUrl(objUrl);
      })
      .catch((err) => {
        if (cancelled || err?.name === 'AbortError') return;
        setPreviewError(err?.message || 'Could not load sticker preview.');
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      ctrl.abort();
    };
  }, [isOpen, stickerApiUrl]);

  useEffect(() => {
    return () => {
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current);
        previewBlobRef.current = '';
      }
    };
  }, []);

  if (!isOpen) return null;

  const triggerDownload = async (apiUrl, fallbackName, actionKey) => {
    setBusyAction(actionKey);
    setErrorMsg('');
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Download failed (${res.status})`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      const cd = res.headers.get('content-disposition') || '';
      const m = cd.match(/filename="?([^"]+)"?/i);
      a.download = m ? m[1] : fallbackName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate file.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDownloadPng = () => {
    triggerDownload(stickerApiUrl, 'bus_sticker_universal_permanent.png', 'png');
  };

  const handleDownloadSvg = () => {
    const svgUrl = `${APP_BASE}/api/transport/feedback/qr/svg?url=${encodeURIComponent(PERMANENT_TRANSPORT_URL)}`;
    triggerDownload(svgUrl, 'rathinam_transport_feedback_permanent_qr.svg', 'svg');
  };

  const handleDownloadPdf = () => {
    triggerDownload(
      `${APP_BASE}/api/transport/feedback/qr/all-buses.pdf?layout=${pdfLayout}`,
      `rathinam_transport_universal_permanent_${pdfLayout}.pdf`,
      'pdf'
    );
  };

  const handlePrintSticker = async () => {
    setBusyAction('print');
    setErrorMsg('');
    try {
      const res = await fetch(`${stickerApiUrl}?inline=true`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not render sticker for printing.');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const w = window.open('', '_blank', 'width=720,height=920');
      if (!w) {
        URL.revokeObjectURL(objUrl);
        throw new Error('Popup blocked — please allow popups or use Download PNG.');
      }
      w.document.write(`
        <!doctype html>
        <html>
          <head>
            <title>Transport Feedback Permanent QR Poster</title>
            <style>
              @page { margin: 8mm; }
              body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 98vh; background: #fff; }
              img { max-width: 100%; max-height: 96vh; object-fit: contain; }
            </style>
          </head>
          <body>
            <img src="${objUrl}" onload="window.focus(); window.print();" />
          </body>
        </html>
      `);
      w.document.close();
      setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
    } catch (err) {
      setErrorMsg(err.message || 'Print failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(PERMANENT_TRANSPORT_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard refusal
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Permanent Universal Transport QR Sticker"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 2000,
        backgroundColor: 'rgba(13, 25, 66, 0.62)',
        backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '860px', maxHeight: '92vh',
          backgroundColor: '#FFFFFF', borderRadius: '20px', overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(13, 25, 66, 0.35)',
          display: 'flex', flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #14245C 0%, #1E3A8A 100%)',
          color: '#ffffff', padding: '16px 22px',
          borderBottom: '3px solid #F5A524',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '11px',
              backgroundColor: '#F5A524', color: '#14245C',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              <QrCode size={22} />
            </div>
            <div>
              <div style={{ fontSize: '16.5px', fontWeight: '800' }}>
                Permanent Universal Transport QR Sticker
              </div>
              <div style={{ fontSize: '12px', color: '#CBD5E1', fontWeight: '500' }}>
                One fixed QR link for all campus buses — never changes after printing
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Sticker modal"
            style={{
              width: '34px', height: '34px', borderRadius: '9px',
              backgroundColor: 'rgba(255,255,255,0.14)', color: '#ffffff',
              border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{
          padding: '20px', overflowY: 'auto',
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '22px', alignItems: 'start', backgroundColor: '#F4F6FA'
        }}>
          {/* LEFT: Live Poster Preview */}
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
            backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '18px',
            border: '1px solid #E1E6F2'
          }}>
            <div style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              fontSize: '12px', fontWeight: '800', color: '#14245C'
            }}>
              <span>LIVE PRINT PREVIEW (300 DPI)</span>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                backgroundColor: '#E4F6EC', color: '#0F6B3A', borderRadius: '999px',
                padding: '2px 8px', fontSize: '10.5px', fontWeight: '800'
              }}>
                <Lock size={10} /> PERMANENT
              </span>
            </div>

            <div style={{
              width: '100%', maxWidth: '330px', aspectRatio: '1200 / 1540',
              borderRadius: '14px', overflow: 'hidden', backgroundColor: '#1B4380',
              border: '1px solid #D5DCEE', boxShadow: '0 10px 30px rgba(20, 36, 92, 0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'
            }}>
              {stickerPreviewUrl && !previewError && (
                <img
                  src={stickerPreviewUrl}
                  alt="Permanent Transport Feedback QR Poster"
                  style={{
                    width: '100%', height: '100%', objectFit: 'contain', display: 'block',
                    opacity: previewLoading ? 0.35 : 1, transition: 'opacity 0.18s ease'
                  }}
                />
              )}
              {previewError && !previewLoading && (
                <div style={{
                  padding: '20px', textAlign: 'center', color: '#FEE2E2',
                  fontSize: '12.5px', fontWeight: '700', lineHeight: 1.45,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'
                }}>
                  <AlertCircle size={24} color="#FCA5A5" />
                  <span>{previewError}</span>
                </div>
              )}
              {previewLoading && (
                <div style={{
                  position: 'absolute', inset: 0,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: '8px', pointerEvents: 'none', color: '#FFFFFF', fontSize: '12px', fontWeight: '700'
                }}>
                  <RefreshCw size={22} color="#F5A524" />
                  <span>Generating poster preview...</span>
                </div>
              )}
            </div>

            <div style={{ width: '100%', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handleDownloadPng}
                style={{
                  flex: '1 1 140px', minHeight: '42px', padding: '9px 14px', borderRadius: '10px',
                  border: 'none', backgroundColor: '#14245C', color: '#F5A524',
                  fontSize: '13px', fontWeight: '800', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px'
                }}
              >
                <Download size={15} />
                {busyAction === 'png' ? 'Generating...' : 'Download PNG'}
              </button>
              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handleDownloadSvg}
                style={{
                  minHeight: '42px', padding: '9px 12px', borderRadius: '10px',
                  border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', color: '#14245C',
                  fontSize: '12.5px', fontWeight: '700', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: '6px'
                }}
              >
                <QrCode size={14} /> SVG
              </button>
              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handlePrintSticker}
                style={{
                  minHeight: '42px', padding: '9px 12px', borderRadius: '10px',
                  border: '1px solid #CBD5E1', backgroundColor: '#FEF8EC', color: '#92400E',
                  fontSize: '12.5px', fontWeight: '700', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: '6px'
                }}
              >
                <Printer size={14} /> Print
              </button>
            </div>
          </div>

          {/* RIGHT: Locked Permanent Link & A4 PDF Sheet */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {errorMsg && (
              <div style={{
                padding: '10px 12px', borderRadius: '10px',
                backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B',
                fontSize: '12.5px', fontWeight: '700',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <AlertCircle size={16} /> <span>{errorMsg}</span>
              </div>
            )}

            <div style={{
              backgroundColor: '#F0FDF4', borderRadius: '16px', padding: '16px',
              border: '1.5px solid #86EFAC'
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                fontSize: '12.5px', fontWeight: '800', color: '#0F6B3A',
                textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px'
              }}>
                <Lock size={14} />
                Locked Permanent Universal Link
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '12.5px', color: '#166534', lineHeight: 1.45 }}>
                Transport uses <strong>only this single permanent QR</strong> across all buses. Even if routes, bus numbers, or drivers change in Master Data, printed stickers stay valid forever.
              </p>
              <div style={{
                padding: '9px 10px', borderRadius: '9px',
                backgroundColor: '#FFFFFF', border: '1px solid #BBF7D0',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <code style={{ flex: 1, fontSize: '11.5px', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {PERMANENT_TRANSPORT_URL}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  style={{
                    padding: '5px 10px', borderRadius: '6px', border: 'none',
                    backgroundColor: copied ? '#18A058' : '#14245C', color: '#FFFFFF',
                    fontSize: '11px', fontWeight: '700', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0
                  }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <a
                  href={PERMANENT_TRANSPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open form URL"
                  style={{ color: '#0F6B3A', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
                >
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

            <div style={{
              backgroundColor: '#FFFBEB', borderRadius: '16px', padding: '16px',
              border: '1.5px solid #F5A524'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>
                <Layers size={15} color="#B45309" />
                Print Sheet PDF (All Buses)
              </div>
              <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#78350F', lineHeight: 1.4 }}>
                Generates a ready-to-print A4 sheet of identical permanent Universal Transport QR stickers with dashed scissor cut lines.
              </p>

              <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#78350F', marginBottom: '4px' }}>
                A4 Layout
              </label>
              <select
                value={pdfLayout}
                onChange={(e) => setPdfLayout(e.target.value)}
                style={{ width: '100%', minHeight: '38px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #FCD34D', backgroundColor: '#FFFFFF', fontSize: '12.5px', fontWeight: '700', color: '#14245C', marginBottom: '12px' }}
              >
                <option value="4up">4 Stickers / A4 (Cut &amp; Stick)</option>
                <option value="2up">2 Stickers / A4 (Large)</option>
                <option value="1up">1 Poster / A4 (Full Page)</option>
              </select>

              <button
                type="button"
                disabled={busyAction !== ''}
                onClick={handleDownloadPdf}
                style={{
                  width: '100%', minHeight: '42px', padding: '9px 14px', borderRadius: '10px',
                  border: 'none', backgroundColor: '#F5A524', color: '#14245C',
                  fontSize: '13px', fontWeight: '900', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                  boxShadow: '0 3px 12px rgba(245, 165, 36, 0.35)'
                }}
              >
                <FileDown size={16} />
                {busyAction === 'pdf'
                  ? 'Building Print PDF...'
                  : `Download Universal Sheet PDF (${pdfLayout === '4up' ? 4 : pdfLayout === '2up' ? 2 : 1} stickers)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
