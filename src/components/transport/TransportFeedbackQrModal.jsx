import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  QrCode, X, Download, Printer, Copy, Check, FileDown, Globe, Bus,
  Layers, ExternalLink, RefreshCw, AlertCircle
} from 'lucide-react';
import { APP_BASE } from '../../utils/api';

const LIVE_BASE_URL = 'https://rguedu.in/Report';

const formatFleetLabel = (name, fleets = []) => {
  const matched = fleets.find((f) => (f.fleet_name || f.name) === name);
  if (matched?.display_label || matched?.label) return matched.display_label || matched.label;
  if (name === 'University') return 'University Fleet';
  if (name === 'RPS' || name === 'KPM') return `${name} Branch`;
  return name || 'Campus Bus';
};

export default function TransportFeedbackQrModal({
  isOpen,
  onClose,
  initialMode = 'universal',
  initialFleet = '',
  initialBus = '',
  initialRoute = ''
}) {
  const defaultBaseUrl = useMemo(() => {
    if (typeof window === 'undefined') return LIVE_BASE_URL;
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return LIVE_BASE_URL;
    }
    return `${window.location.origin}${APP_BASE}`;
  }, []);

  const currentOriginUrl = useMemo(() => {
    if (typeof window === 'undefined') return LIVE_BASE_URL;
    return `${window.location.origin}${APP_BASE}`;
  }, []);

  const [mode, setMode] = useState(initialMode); // 'universal' | 'bus'
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [fleets, setFleets] = useState([]);
  const [buses, setBuses] = useState([]);
  const [selectedFleet, setSelectedFleet] = useState(initialFleet || 'University');
  const [selectedBusNo, setSelectedBusNo] = useState(initialBus || '');
  const [selectedRoute, setSelectedRoute] = useState(initialRoute || '');
  const [pdfLayout, setPdfLayout] = useState('4up'); // '4up' | '2up' | '1up'
  const [pdfFleet, setPdfFleet] = useState('all'); // 'all' | fleet name
  const [pdfMode, setPdfMode] = useState('bus'); // 'bus' | 'universal'
  const [loadingMaster, setLoadingMaster] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [stickerPreviewUrl, setStickerPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewBlobRef = useRef('');

  // Sync initial selection whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setMode(initialBus ? 'bus' : initialMode);
    if (initialFleet) setSelectedFleet(initialFleet);
    setSelectedBusNo(initialBus || '');
    setSelectedRoute(initialRoute || '');
  }, [isOpen, initialMode, initialFleet, initialBus, initialRoute]);

  // Load live fleets & buses from master DB when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingMaster(true);
    Promise.all([
      fetch('/api/transport/feedback/master/fleets').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/transport/feedback/master/buses').then((r) => (r.ok ? r.json() : null))
    ])
      .then(([flData, busData]) => {
        if (!active) return;
        const flRows = Array.isArray(flData?.items) ? flData.items.filter((f) => f.is_active) : [];
        const busRows = Array.isArray(busData?.items) ? busData.items.filter((b) => b.is_active) : [];
        setFleets(flRows);
        setBuses(busRows);
        if (!initialFleet && flRows.length > 0) {
          setSelectedFleet((prev) => (flRows.some((f) => f.fleet_name === prev) ? prev : flRows[0].fleet_name));
        }
        if (initialBus && !initialRoute) {
          const hit = busRows.find((b) => b.vehicle_no === initialBus);
          if (hit?.route_name) setSelectedRoute(hit.route_name);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMaster(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialFleet, initialBus, initialRoute]);

  const cleanBase = useMemo(() => (baseUrl || LIVE_BASE_URL).trim().replace(/\/+$/, ''), [baseUrl]);

  const fleetBuses = useMemo(
    () => buses.filter((b) => b.fleet === selectedFleet),
    [buses, selectedFleet]
  );

  const activeBusObj = useMemo(
    () => fleetBuses.find((b) => b.vehicle_no === selectedBusNo) || null,
    [fleetBuses, selectedBusNo]
  );

  const activeRoute = activeBusObj ? (activeBusObj.route_name || selectedRoute) : selectedRoute;
  const activeFleetLabel = formatFleetLabel(selectedFleet, fleets);

  const targetFormUrl = useMemo(() => {
    if (mode === 'bus' && selectedBusNo) {
      const qs = new URLSearchParams({ fleet: selectedFleet, bus: selectedBusNo });
      return `${cleanBase}/#transport-feedback?${qs.toString()}`;
    }
    return `${cleanBase}/#transport-feedback`;
  }, [cleanBase, mode, selectedFleet, selectedBusNo]);

  // Build backend sticker PNG preview URL (uses same-origin cookies automatically)
  const stickerApiUrl = useMemo(() => {
    const qs = new URLSearchParams({
      base_url: cleanBase,
      mode: mode === 'bus' && selectedBusNo ? 'bus' : 'universal',
      fleet: mode === 'bus' ? selectedFleet : '',
      fleet_label: mode === 'bus' ? activeFleetLabel : '',
      bus: mode === 'bus' ? selectedBusNo : '',
      route: mode === 'bus' ? activeRoute : ''
    });
    return `${APP_BASE}/api/transport/feedback/qr/sticker.png?${qs.toString()}`;
  }, [cleanBase, mode, selectedFleet, activeFleetLabel, selectedBusNo, activeRoute]);

  // Fetch sticker preview PNG through APP_BASE + credentials so subpath hosting (/Report) always works
  useEffect(() => {
    if (!isOpen) return undefined;
    const ctrl = new AbortController();
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${stickerApiUrl}&inline=true`, {
          signal: ctrl.signal,
          cache: 'no-store'
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Preview failed (${res.status})`);
        }
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!ct.startsWith('image/')) {
          throw new Error('Server returned an unexpected response instead of a PNG image.');
        }
        const blob = await res.blob();
        if (cancelled) return;
        const objUrl = URL.createObjectURL(blob);
        if (previewBlobRef.current) {
          URL.revokeObjectURL(previewBlobRef.current);
        }
        previewBlobRef.current = objUrl;
        setStickerPreviewUrl(objUrl);
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return;
        setPreviewError(err?.message || 'Could not load sticker preview.');
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, previewBlobRef.current ? 180 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
      ctrl.abort();
    };
  }, [isOpen, stickerApiUrl]);

  // Revoke blob URL on unmount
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
    const safeBus = (selectedBusNo || 'all').replace(/[^A-Za-z0-9_-]+/g, '_');
    const name = mode === 'bus' && selectedBusNo
      ? `bus_sticker_${selectedFleet}_${safeBus}.png`
      : 'bus_sticker_universal_all_buses.png';
    triggerDownload(stickerApiUrl, name, 'png');
  };

  const handleDownloadSvg = () => {
    const svgUrl = `${APP_BASE}/api/transport/feedback/qr/svg?url=${encodeURIComponent(targetFormUrl)}`;
    triggerDownload(svgUrl, 'rathinam_transport_feedback_qr.svg', 'svg');
  };

  const handleDownloadPdf = () => {
    const qs = new URLSearchParams({
      base_url: cleanBase,
      fleet: pdfFleet,
      mode: pdfMode,
      layout: pdfLayout
    });
    const name = pdfMode === 'universal'
      ? `rathinam_transport_universal_qr_${pdfLayout}.pdf`
      : `rathinam_bus_qr_stickers_${pdfFleet}_${pdfLayout}.pdf`;
    triggerDownload(`${APP_BASE}/api/transport/feedback/qr/all-buses.pdf?${qs.toString()}`, name, 'pdf');
  };

  const handlePrintSticker = async () => {
    setBusyAction('print');
    setErrorMsg('');
    try {
      const res = await fetch(`${stickerApiUrl}&inline=true`);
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
            <title>Print Bus QR Sticker</title>
            <style>
              @page { margin: 8mm; }
              body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 96vh; background: #fff; }
              img { max-width: 100%; max-height: 96vh; height: auto; width: auto; display: block; }
            </style>
          </head>
          <body>
            <img src="${objUrl}" alt="Transport Feedback QR Sticker" onload="setTimeout(() => { window.print(); }, 250);" />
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
      await navigator.clipboard.writeText(targetFormUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this feedback link:', targetFormUrl);
    }
  };

  const activeBusCount = pdfFleet === 'all'
    ? buses.length
    : buses.filter((b) => b.fleet === pdfFleet).length;

  const isLocalBase = cleanBase.includes('localhost') || cleanBase.includes('127.0.0.1');

  return (
    <div
      className="responsive-modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1200,
        backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
      }}
    >
      <div
        className="responsive-modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '1020px', maxHeight: '92vh',
          backgroundColor: '#ffffff', borderRadius: '20px', overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.35)',
          display: 'flex', flexDirection: 'column',
          fontFamily: "'Plus Jakarta Sans', sans-serif"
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
                Feedback QR Code &amp; Printable Bus Sticker
              </div>
              <div style={{ fontSize: '12px', color: '#CBD5E1', fontWeight: '500' }}>
                Download 300-DPI stickers or print one A4 PDF for all campus buses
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
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '22px', alignItems: 'start', backgroundColor: '#F4F6FA'
        }}>
          {/* LEFT: Live Printable Sticker Preview */}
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
              <span style={{ color: '#64748B', fontWeight: '700' }}>4 × 5.1 in</span>
            </div>

            <div style={{
              width: '100%', maxWidth: '330px', aspectRatio: '1200 / 1540',
              borderRadius: '14px', overflow: 'hidden', backgroundColor: '#F8FAFC',
              border: '1px solid #D5DCEE', boxShadow: '0 10px 30px rgba(20, 36, 92, 0.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'
            }}>
              {stickerPreviewUrl && !previewError && (
                <img
                  src={stickerPreviewUrl}
                  alt="Bus QR Sticker Preview"
                  style={{
                    width: '100%', height: '100%', objectFit: 'contain', display: 'block',
                    opacity: previewLoading ? 0.35 : 1, transition: 'opacity 0.18s ease'
                  }}
                />
              )}
              {previewError && !previewLoading && (
                <div style={{
                  padding: '20px', textAlign: 'center', color: '#991B1B',
                  fontSize: '12.5px', fontWeight: '700', lineHeight: 1.45,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'
                }}>
                  <AlertCircle size={24} color="#DC2626" />
                  <span>{previewError}</span>
                </div>
              )}
              {previewLoading && (
                <div style={{
                  position: 'absolute', inset: 0,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: '8px', pointerEvents: 'none', color: '#14245C', fontSize: '12px', fontWeight: '700'
                }}>
                  <RefreshCw size={22} color="#14245C" />
                  <span>Generating sticker preview...</span>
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
                onClick={handlePrintSticker}
                style={{
                  flex: '1 1 120px', minHeight: '42px', padding: '9px 14px', borderRadius: '10px',
                  border: '1.5px solid #14245C', backgroundColor: '#FFFFFF', color: '#14245C',
                  fontSize: '13px', fontWeight: '800', cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px'
                }}
              >
                <Printer size={15} />
                {busyAction === 'print' ? 'Preparing...' : 'Print Sticker'}
              </button>
            </div>

            <button
              type="button"
              disabled={busyAction !== ''}
              onClick={handleDownloadSvg}
              style={{
                width: '100%', minHeight: '38px', padding: '7px 12px', borderRadius: '10px',
                border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#334155',
                fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
              }}
            >
              <QrCode size={14} />
              {busyAction === 'svg' ? 'Exporting SVG...' : 'Download QR Code Only (Vector SVG)'}
            </button>
          </div>

          {/* RIGHT: Controls + All-Buses Print PDF Pack */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {errorMsg && (
              <div style={{
                padding: '10px 14px', borderRadius: '10px',
                backgroundColor: '#FEF2F2', border: '1px solid #FECACA',
                color: '#991B1B', fontSize: '12.5px', fontWeight: '700',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <AlertCircle size={16} /> <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. Sticker Type */}
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '16px', border: '1px solid #E1E6F2' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>
                1. Sticker Type
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setMode('universal')}
                  style={{
                    minHeight: '46px', padding: '8px 12px', borderRadius: '11px',
                    border: mode === 'universal' ? '2px solid #14245C' : '1.5px solid #CBD5E1',
                    backgroundColor: mode === 'universal' ? '#EAF0FF' : '#FFFFFF',
                    color: '#14245C', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Globe size={14} /> Universal</span>
                  <span style={{ fontSize: '10.5px', fontWeight: '600', color: '#475569' }}>1 design for all buses</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('bus');
                    if (!selectedBusNo && fleetBuses.length > 0) {
                      setSelectedBusNo(fleetBuses[0].vehicle_no);
                      setSelectedRoute(fleetBuses[0].route_name || '');
                    }
                  }}
                  style={{
                    minHeight: '46px', padding: '8px 12px', borderRadius: '11px',
                    border: mode === 'bus' ? '2px solid #14245C' : '1.5px solid #CBD5E1',
                    backgroundColor: mode === 'bus' ? '#FFF8EA' : '#FFFFFF',
                    color: '#14245C', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Bus size={14} /> Per Bus</span>
                  <span style={{ fontSize: '10.5px', fontWeight: '600', color: '#8A4A00' }}>Auto-fills Bus &amp; Route</span>
                </button>
              </div>

              {mode === 'bus' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                      BUS Fleet / Institution
                    </label>
                    <select
                      value={selectedFleet}
                      onChange={(e) => {
                        const fl = e.target.value;
                        setSelectedFleet(fl);
                        const first = buses.find((b) => b.fleet === fl);
                        setSelectedBusNo(first?.vehicle_no || '');
                        setSelectedRoute(first?.route_name || '');
                      }}
                      style={{ width: '100%', minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1.5px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#14245C' }}
                    >
                      {(fleets.length > 0 ? fleets : [{ fleet_name: 'University', display_label: 'University Fleet' }, { fleet_name: 'RPS', display_label: 'RPS Branch' }, { fleet_name: 'KPM', display_label: 'KPM Branch' }]).map((f) => (
                        <option key={f.fleet_name} value={f.fleet_name}>{f.display_label || f.fleet_name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                      Bus / Vehicle Number {loadingMaster ? '(loading...)' : `(${fleetBuses.length} buses)`}
                    </label>
                    <select
                      value={selectedBusNo}
                      onChange={(e) => {
                        const vno = e.target.value;
                        setSelectedBusNo(vno);
                        const hit = fleetBuses.find((b) => b.vehicle_no === vno);
                        setSelectedRoute(hit?.route_name || '');
                      }}
                      style={{ width: '100%', minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1.5px solid #CBD5E1', fontSize: '13px', fontWeight: '700', color: '#0F172A' }}
                    >
                      {fleetBuses.length === 0 ? (
                        <option value="">No buses in this fleet</option>
                      ) : (
                        fleetBuses.map((b) => (
                          <option key={b.id || b.vehicle_no} value={b.vehicle_no}>
                            {b.vehicle_no}{b.route_name ? ` — ${b.route_name}` : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#334155', marginBottom: '4px' }}>
                      Route Name Shown on Sticker (Optional)
                    </label>
                    <input
                      type="text"
                      value={activeRoute}
                      onChange={(e) => setSelectedRoute(e.target.value)}
                      placeholder="Auto-filled from master or type custom text"
                      style={{ width: '100%', minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1.5px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. Link / Domain Target */}
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '16px', border: '1px solid #E1E6F2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  2. QR Destination URL
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setBaseUrl(LIVE_BASE_URL)}
                    style={{
                      padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800',
                      border: cleanBase === LIVE_BASE_URL ? '1.5px solid #18A058' : '1px solid #CBD5E1',
                      backgroundColor: cleanBase === LIVE_BASE_URL ? '#E4F6EC' : '#F8FAFC',
                      color: cleanBase === LIVE_BASE_URL ? '#0F6B3A' : '#475569', cursor: 'pointer'
                    }}
                  >
                    Live Site
                  </button>
                  {currentOriginUrl !== LIVE_BASE_URL && (
                    <button
                      type="button"
                      onClick={() => setBaseUrl(currentOriginUrl)}
                      style={{
                        padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700',
                        border: cleanBase === currentOriginUrl ? '1.5px solid #14245C' : '1px solid #CBD5E1',
                        backgroundColor: cleanBase === currentOriginUrl ? '#EAF0FF' : '#F8FAFC',
                        color: '#334155', cursor: 'pointer'
                      }}
                    >
                      Local Test
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://rguedu.in/Report"
                style={{ width: '100%', minHeight: '38px', padding: '6px 10px', borderRadius: '9px', border: '1.5px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600', color: '#0F172A', boxSizing: 'border-box' }}
              />
              {isLocalBase && (
                <div style={{ marginTop: '6px', fontSize: '11px', color: '#B45309', fontWeight: '700' }}>
                  Tip: Switch to &ldquo;Live Site&rdquo; before printing so students&rsquo; phones can open the form!
                </div>
              )}
              <div style={{
                marginTop: '10px', padding: '8px 10px', borderRadius: '9px',
                backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <code style={{ flex: 1, fontSize: '11px', color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {targetFormUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  style={{
                    padding: '4px 9px', borderRadius: '6px', border: 'none',
                    backgroundColor: copied ? '#18A058' : '#14245C', color: '#FFFFFF',
                    fontSize: '11px', fontWeight: '700', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0
                  }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <a
                  href={targetFormUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open form URL"
                  style={{ color: '#2F4BB8', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}
                >
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>

            {/* 3. Bulk Print PDF for ALL Buses */}
            <div style={{
              backgroundColor: '#FFFBEB', borderRadius: '16px', padding: '16px',
              border: '1.5px solid #F5A524'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '4px' }}>
                <Layers size={15} color="#B45309" />
                3. Print Sheet PDF (All Buses)
              </div>
              <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#78350F', lineHeight: 1.4 }}>
                Generates a ready-to-print A4 PDF with dashed scissor cut lines to stick across every bus.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#78350F', marginBottom: '4px' }}>
                    Content
                  </label>
                  <select
                    value={pdfMode}
                    onChange={(e) => setPdfMode(e.target.value)}
                    style={{ width: '100%', minHeight: '36px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #FCD34D', backgroundColor: '#FFFFFF', fontSize: '12px', fontWeight: '700', color: '#14245C' }}
                  >
                    <option value="bus">All Buses (Unique Bus QR)</option>
                    <option value="universal">Universal (Identical QR Sheet)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#78350F', marginBottom: '4px' }}>
                    A4 Layout
                  </label>
                  <select
                    value={pdfLayout}
                    onChange={(e) => setPdfLayout(e.target.value)}
                    style={{ width: '100%', minHeight: '36px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #FCD34D', backgroundColor: '#FFFFFF', fontSize: '12px', fontWeight: '700', color: '#14245C' }}
                  >
                    <option value="4up">4 Stickers / A4 (Cut &amp; Stick)</option>
                    <option value="2up">2 Stickers / A4 (Large)</option>
                    <option value="1up">1 Poster / A4 (Full Page)</option>
                  </select>
                </div>
              </div>

              {pdfMode === 'bus' && (
                <div style={{ marginBottom: '10px' }}>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#78350F', marginBottom: '4px' }}>
                    Fleet Filter
                  </label>
                  <select
                    value={pdfFleet}
                    onChange={(e) => setPdfFleet(e.target.value)}
                    style={{ width: '100%', minHeight: '36px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #FCD34D', backgroundColor: '#FFFFFF', fontSize: '12px', fontWeight: '700', color: '#14245C' }}
                  >
                    <option value="all">All Fleets ({buses.length} buses)</option>
                    {fleets.map((f) => (
                      <option key={f.fleet_name} value={f.fleet_name}>
                        {f.display_label || f.fleet_name} ({buses.filter((b) => b.fleet === f.fleet_name).length} buses)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                disabled={busyAction !== '' || (pdfMode === 'bus' && activeBusCount === 0)}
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
                  : pdfMode === 'universal'
                    ? `Download Universal Sheet PDF (${pdfLayout === '4up' ? 4 : pdfLayout === '2up' ? 2 : 1} stickers)`
                    : `Download Print PDF (${activeBusCount} buses)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
