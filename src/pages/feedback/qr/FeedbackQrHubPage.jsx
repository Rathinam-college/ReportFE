import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  QrCode, Download, Printer, Copy, Check, ExternalLink, RefreshCw,
  Bus, Building2, Lock, FileDown, Sparkles, AlertCircle, Layers, Phone, Save
} from 'lucide-react';
import { APP_BASE } from '../../../utils/api';

// Permanently locked production base URL so printed posters NEVER break or change
const PERMANENT_BASE_URL = 'https://rguedu.in/Report';

export default function FeedbackQrHubPage() {
  const [sectionTab, setSectionTab] = useState('universal'); // universal | custom
  const [catalog, setCatalog] = useState({
    universal: [],
    counts: { universal: 2 }
  });
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Selected poster state
  const [selectedItem, setSelectedItem] = useState(null);

  // Per-QR Contact / Helpline Number drafts (saved to PostgreSQL; QR link never changes)
  const [contactDrafts, setContactDrafts] = useState({ transport: '', hostel: '' });
  const [savingContactKey, setSavingContactKey] = useState('');
  const [savedContactKey, setSavedContactKey] = useState('');
  const [contactError, setContactError] = useState('');

  // Custom QR state (for future forms only — Transport & Hostel are permanently locked)
  const [customTitle, setCustomTitle] = useState('FOOD FEEDBACK');
  const [customSubtitle, setCustomSubtitle] = useState('Scan to Share Feedback');
  const [customBadge, setCustomBadge] = useState('');
  const [customBadgeSub, setCustomBadgeSub] = useState('');
  const [customUrl, setCustomUrl] = useState(`${PERMANENT_BASE_URL}/#transport-feedback`);

  // Preview image state
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewBlobRef = useRef('');

  // PDF bulk download state
  const [pdfScope, setPdfScope] = useState('all_universal'); // all_universal | transport_universal | hostel_all | single
  const [pdfLayout, setPdfLayout] = useState('4up');
  const [busyAction, setBusyAction] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setCatalogError('');
    try {
      const res = await fetch(`${APP_BASE}/api/feedback/qr/catalog`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `Failed to load QR catalog (${res.status})`);
      const uniRows = Array.isArray(data.universal) ? data.universal : [];
      setCatalog({
        universal: uniRows,
        counts: data.counts || { universal: 2 }
      });
      const nextDrafts = { transport: '', hostel: '' };
      for (const row of uniRows) {
        if (row.qr_key === 'transport' || row.qr_key === 'hostel') {
          nextDrafts[row.qr_key] = row.contact_number || '';
        }
      }
      setContactDrafts(nextDrafts);
      setSelectedItem((prev) => {
        if (!prev) return uniRows[0] || null;
        return uniRows.find((x) => x.id === prev.id) || uniRows[0] || null;
      });
    } catch (err) {
      setCatalogError(err.message || 'Could not load QR catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const activePoster = useMemo(() => {
    if (sectionTab === 'custom') {
      return {
        id: 'custom',
        group: 'custom',
        permanent: false,
        title: customTitle.trim() || 'FEEDBACK',
        subtitle: customSubtitle.trim() || 'Scan to Share Feedback',
        badge_text: customBadge.trim(),
        badge_sub: customBadgeSub.trim(),
        label: customTitle.trim() || 'Custom QR Poster',
        meta: customUrl.trim(),
        url: customUrl.trim() || `${PERMANENT_BASE_URL}/#transport-feedback`
      };
    }
    if (selectedItem) return selectedItem;
    return catalog.universal[0] || {
      id: 'universal:transport',
      group: 'transport',
      permanent: true,
      title: 'TRANSPORT FEEDBACK',
      subtitle: 'Scan to Share Feedback',
      badge_text: '',
      badge_sub: '',
      label: 'Transport Feedback (Single Universal QR)',
      meta: 'One permanent fixed QR for ALL campus buses',
      url: `${PERMANENT_BASE_URL}/#transport-feedback`
    };
  }, [sectionTab, customTitle, customSubtitle, customBadge, customBadgeSub, customUrl, selectedItem, catalog.universal]);

  const posterApiUrl = useMemo(() => {
    const qs = new URLSearchParams({
      url: activePoster.url || `${PERMANENT_BASE_URL}/#transport-feedback`,
      title: activePoster.title || 'FEEDBACK',
      subtitle: activePoster.subtitle || 'Scan to Share Feedback',
      badge_text: activePoster.badge_text || '',
      badge_sub: activePoster.badge_sub || ''
    });
    return `${APP_BASE}/api/feedback/qr/poster.png?${qs.toString()}`;
  }, [activePoster]);

  // Fetch live poster preview PNG via authenticated APP_BASE fetch -> blob URL
  useEffect(() => {
    if (!activePoster.url || !/^https?:\/\//i.test(activePoster.url)) {
      setPreviewError('Enter a valid http:// or https:// URL to preview the QR poster.');
      return undefined;
    }
    const ctrl = new AbortController();
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${posterApiUrl}&inline=true`, {
          signal: ctrl.signal,
          cache: 'no-store'
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Preview error (${res.status})`);
        }
        const blob = await res.blob();
        if (cancelled) return;
        const nextUrl = URL.createObjectURL(blob);
        if (previewBlobRef.current) URL.revokeObjectURL(previewBlobRef.current);
        previewBlobRef.current = nextUrl;
        setPreviewUrl(nextUrl);
      } catch (err) {
        if (cancelled || err?.name === 'AbortError') return;
        setPreviewError(err.message || 'Could not load poster preview.');
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, previewBlobRef.current ? 220 : 0);

    return () => {
      cancelled = true;
      clearTimeout(t);
      ctrl.abort();
    };
  }, [posterApiUrl, activePoster.url]);

  useEffect(() => {
    return () => {
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current);
        previewBlobRef.current = '';
      }
    };
  }, []);

  const copyText = async (txt, key) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? '' : prev)), 1800);
    } catch {
      // ignore clipboard refusal
    }
  };

  const triggerDownload = async (apiUrl, fallbackName, actionKey) => {
    setBusyAction(actionKey);
    setActionError('');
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
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    } catch (err) {
      setActionError(err.message || 'Download failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDownloadPosterItem = (item, e) => {
    if (e) e.stopPropagation();
    const qs = new URLSearchParams({
      url: item.url,
      title: item.title,
      subtitle: item.subtitle || 'Scan to Share Feedback',
      badge_text: item.badge_text || '',
      badge_sub: item.badge_sub || ''
    });
    const safeName = `${item.title}_${item.badge_text || 'permanent'}`.replace(/[^A-Za-z0-9_-]+/g, '_') + '.png';
    triggerDownload(`${APP_BASE}/api/feedback/qr/poster.png?${qs.toString()}`, safeName, `dl:${item.id}`);
  };

  const handleDownloadSvg = () => {
    const safeName = `${activePoster.title}_${activePoster.badge_text || 'permanent_qr'}`.replace(/[^A-Za-z0-9_-]+/g, '_');
    const apiUrl = `${APP_BASE}/api/feedback/qr/svg?url=${encodeURIComponent(activePoster.url)}&filename=${encodeURIComponent(safeName)}`;
    triggerDownload(apiUrl, `${safeName}.svg`, 'svg');
  };

  const handlePrintPoster = async () => {
    setBusyAction('print');
    setActionError('');
    try {
      const res = await fetch(`${posterApiUrl}&inline=true`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load poster image for printing.');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const w = window.open('', '_blank', 'width=760,height=960');
      if (!w) {
        URL.revokeObjectURL(objUrl);
        throw new Error('Popup blocked — please allow popups or use Download PNG.');
      }
      w.document.write(`
        <!doctype html>
        <html>
          <head>
            <title>${activePoster.label}</title>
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
      setActionError(err.message || 'Print failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDownloadPdfSheet = () => {
    const qs = new URLSearchParams({
      scope: pdfScope,
      layout: pdfLayout
    });
    if (pdfScope === 'single') {
      qs.set('url', activePoster.url);
      qs.set('title', activePoster.title);
      qs.set('subtitle', activePoster.subtitle || 'Scan to Share Feedback');
      qs.set('badge_text', activePoster.badge_text || '');
      qs.set('badge_sub', activePoster.badge_sub || '');
    }
    triggerDownload(`${APP_BASE}/api/feedback/qr/sheet.pdf?${qs.toString()}`, `rathinam_permanent_qr_${pdfScope}_${pdfLayout}.pdf`, 'pdf');
  };

  const handleSaveContact = async (item, e) => {
    if (e) e.stopPropagation();
    const key = item.qr_key || (item.group === 'hostel' ? 'hostel' : 'transport');
    setSavingContactKey(key);
    setContactError('');
    try {
      const res = await fetch(`${APP_BASE}/api/feedback/qr/contact`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qr_key: key,
          contact_number: (contactDrafts[key] || '').trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || `Could not save contact number (${res.status})`);
      const updatedItem = {
        ...item,
        contact_number: data.contact_number || '',
        badge_text: data.badge_text || ''
      };
      setContactDrafts((prev) => ({ ...prev, [key]: data.contact_number || '' }));
      setCatalog((prev) => ({
        ...prev,
        universal: prev.universal.map((u) => (u.qr_key === key ? { ...u, contact_number: data.contact_number || '', badge_text: data.badge_text || '' } : u))
      }));
      setSelectedItem(updatedItem);
      if (sectionTab === 'custom') setSectionTab('universal');
      setSavedContactKey(key);
      setTimeout(() => setSavedContactKey((prev) => (prev === key ? '' : prev)), 2000);
    } catch (err) {
      setContactError(err.message || 'Could not save contact number.');
    } finally {
      setSavingContactKey('');
    }
  };

  const renderCard = (item, accentColor = '#14245C', softBg = '#EAF0FF') => {
    const isSel = sectionTab !== 'custom' && activePoster.id === item.id;
    const isHostel = item.group === 'hostel';
    const isGirls = item.category === 'Girls';
    const iconColor = isHostel ? (isGirls ? '#9D174D' : '#1E3A8A') : accentColor;
    const iconBg = isHostel ? (isGirls ? '#FCE7F3' : '#DBEAFE') : softBg;
    const qrKey = item.qr_key || (isHostel ? 'hostel' : 'transport');
    const draftVal = contactDrafts[qrKey] ?? '';
    const isDirty = draftVal.trim() !== (item.contact_number || '').trim();
    const isSaving = savingContactKey === qrKey;
    const justSaved = savedContactKey === qrKey && !isDirty;
    return (
      <div
        key={item.id}
        onClick={() => {
          setSelectedItem(item);
          if (sectionTab === 'custom') setSectionTab('universal');
        }}
        style={{
          backgroundColor: isSel ? '#F4F7FF' : '#FFFFFF',
          border: `1.5px solid ${isSel ? '#14245C' : '#E1E6F2'}`,
          borderRadius: '14px',
          padding: '13px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          cursor: 'pointer',
          boxShadow: isSel ? '0 4px 16px rgba(20,36,92,0.12)' : '0 1px 3px rgba(15,23,42,0.03)',
          transition: 'all 0.15s ease'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            backgroundColor: iconBg,
            color: iconColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {isHostel ? <Building2 size={18} /> : <Bus size={18} />}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '13px', fontWeight: '800', color: '#14245C', lineHeight: 1.25, wordBreak: 'break-word' }}>
              {item.label}
            </div>
            <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px', lineHeight: 1.3 }}>
              {item.meta}
            </div>
          </div>
          {isSel && (
            <span style={{
              fontSize: '10px',
              fontWeight: '800',
              color: '#14245C',
              backgroundColor: '#FEF3C7',
              border: '1px solid #F5A524',
              borderRadius: '999px',
              padding: '2px 7px',
              flexShrink: 0
            }}>
              ACTIVE
            </span>
          )}
        </div>

        {/* Saved Contact / Helpline Phone Number Entry */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            marginTop: 'auto',
            backgroundColor: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            padding: '8px 9px',
            display: 'flex',
            flexDirection: 'column',
            gap: '5px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
            <Phone size={11} color="#14245C" />
            Contact / Helpline Number
            {justSaved && (
              <span style={{ marginLeft: 'auto', color: '#0F6B3A', fontSize: '10.5px', textTransform: 'none', letterSpacing: 0 }}>
                Saved ✓
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <input
              type="tel"
              value={draftVal}
              onChange={(e) => {
                setContactError('');
                setContactDrafts((prev) => ({ ...prev, [qrKey]: e.target.value }));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveContact(item, e);
                }
              }}
              placeholder="e.g. +91 98765 43210"
              maxLength={50}
              style={{
                flex: 1,
                minWidth: 0,
                height: '30px',
                padding: '0 8px',
                borderRadius: '7px',
                border: `1px solid ${isDirty ? '#F5A524' : '#CBD5E1'}`,
                fontSize: '12px',
                color: '#0F172A',
                backgroundColor: '#FFFFFF',
                boxSizing: 'border-box'
              }}
            />
            <button
              type="button"
              onClick={(e) => handleSaveContact(item, e)}
              disabled={isSaving}
              style={{
                height: '30px',
                padding: '0 10px',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: isDirty ? '#F5A524' : '#14245C',
                color: isDirty ? '#14245C' : '#FFFFFF',
                fontSize: '11.5px',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0,
                opacity: isSaving ? 0.65 : 1
              }}
            >
              <Save size={12} />
              {isSaving ? '...' : 'Save'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); copyText(item.url, item.id); }}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              height: '30px',
              padding: '0 8px',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: copiedId === item.id ? '#E4F6EC' : '#FFFFFF',
              color: copiedId === item.id ? '#0F6B3A' : '#334155',
              fontSize: '11.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            {copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
            {copiedId === item.id ? 'Copied' : 'Link'}
          </button>
          <button
            type="button"
            onClick={(e) => handleDownloadPosterItem(item, e)}
            disabled={busyAction === `dl:${item.id}`}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              height: '30px',
              padding: '0 8px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#14245C',
              color: '#FFFFFF',
              fontSize: '11.5px',
              fontWeight: '700',
              cursor: 'pointer',
              opacity: busyAction === `dl:${item.id}` ? 0.65 : 1
            }}
          >
            <Download size={13} />
            {busyAction === `dl:${item.id}` ? '...' : 'PNG'}
          </button>
        </div>
      </div>
    );
  };

  const tabBtnStyle = (active) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 14px',
    borderRadius: '10px',
    border: `1.5px solid ${active ? '#14245C' : '#E1E6F2'}`,
    backgroundColor: active ? '#14245C' : '#FFFFFF',
    color: active ? '#FFFFFF' : '#334155',
    fontSize: '12.5px',
    fontWeight: '700',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: '100%', minWidth: 0 }}>
      <style>{`
        .fb-qr-layout { display: grid; grid-template-columns: minmax(0, 1.38fr) minmax(320px, 0.92fr); gap: 18px; align-items: start; }
        .fb-qr-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(225px, 1fr)); gap: 12px; }
        .fb-qr-cards-2x2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .fb-qr-sticky { position: sticky; top: 16px; }
        @media (max-width: 1024px) {
          .fb-qr-layout { grid-template-columns: minmax(0, 1fr); }
          .fb-qr-sticky { position: static; }
        }
        @media (max-width: 560px) {
          .fb-qr-cards, .fb-qr-cards-2x2 { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>

      {/* Top Header Card */}
      <div style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E1E6F2',
        borderRadius: '16px',
        padding: '16px 20px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #1B4380 0%, #14245C 100%)',
            color: '#F5A524',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <QrCode size={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: '19px', fontWeight: '900', color: '#14245C', letterSpacing: '-0.02em' }}>
              Feedback QR Codes Hub
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: '#64748B' }}>
              One permanent common QR for Transport &amp; one permanent common QR for Hostel — safe to print &amp; paste
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#E4F6EC',
            border: '1px solid #86EFAC',
            color: '#0F6B3A',
            borderRadius: '10px',
            padding: '7px 11px',
            fontSize: '12px',
            fontWeight: '800'
          }}>
            <Lock size={13} />
            Permanent Fixed Link · rguedu.in
          </div>

          <button
            type="button"
            onClick={fetchCatalog}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#14245C',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="fb-qr-layout">
        {/* LEFT COLUMN: Permanent Catalog + Bulk PDF */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E1E6F2',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}>
            {/* Category Tabs — ONLY the 2 permanent common QRs (+ Custom QR for future forms) */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" style={tabBtnStyle(sectionTab === 'universal')} onClick={() => setSectionTab('universal')}>
                <Layers size={14} /> Permanent Common QRs ({catalog.counts.universal || 2})
              </button>
              <button type="button" style={tabBtnStyle(sectionTab === 'custom')} onClick={() => setSectionTab('custom')}>
                <Sparkles size={14} /> Custom QR
              </button>
            </div>

            {catalogError && (
              <div style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                fontSize: '12.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertCircle size={15} /> {catalogError}
              </div>
            )}

            {contactError && (
              <div style={{
                padding: '9px 12px',
                borderRadius: '10px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '7px'
              }}>
                <AlertCircle size={14} /> {contactError}
              </div>
            )}

            {/* Section Body */}
            {sectionTab === 'universal' && (
              <>
                <div style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  color: '#166534',
                  fontSize: '12px',
                  lineHeight: 1.45,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <Lock size={14} style={{ flexShrink: 0 }} />
                  <span>
                    Both <strong>Transport</strong> and <strong>Hostel</strong> use <strong>ONE permanent common QR each</strong>, locked to <strong>https://rguedu.in/Report</strong> so printed posters never break or change.
                  </span>
                </div>
                <div className="fb-qr-cards-2x2">
                  {loading && catalog.universal.length === 0 ? (
                    <div style={{ fontSize: '13px', color: '#64748B', padding: '12px 0' }}>Loading permanent QR codes…</div>
                  ) : (
                    catalog.universal.map((item) => renderCard(item, '#14245C', '#EAF0FF'))
                  )}
                </div>
              </>
            )}

            {sectionTab === 'custom' && (
              <>
                <div style={{
                  padding: '8px 12px',
                  borderRadius: '9px',
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  color: '#92400E',
                  fontSize: '12px'
                }}>
                  Use Custom QR only for future forms. Official <strong>Transport</strong> &amp; <strong>Hostel</strong> QR links are permanently locked in the other tabs.
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', fontWeight: '700', color: '#14245C' }}>
                    Poster Title (Uppercase)
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="e.g. FOOD FEEDBACK"
                      maxLength={60}
                      style={{ padding: '9px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', fontWeight: '700', color: '#14245C' }}>
                    Subtitle
                    <input
                      type="text"
                      value={customSubtitle}
                      onChange={(e) => setCustomSubtitle(e.target.value)}
                      placeholder="Scan to Share Feedback"
                      maxLength={80}
                      style={{ padding: '9px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', fontWeight: '700', color: '#14245C' }}>
                    Bottom Pill Title (Optional)
                    <input
                      type="text"
                      value={customBadge}
                      onChange={(e) => setCustomBadge(e.target.value)}
                      placeholder="e.g. MESS BLOCK A"
                      maxLength={60}
                      style={{ padding: '9px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', fontWeight: '700', color: '#14245C' }}>
                    Bottom Pill Subtext (Optional)
                    <input
                      type="text"
                      value={customBadgeSub}
                      onChange={(e) => setCustomBadgeSub(e.target.value)}
                      placeholder="e.g. Dining Hall"
                      maxLength={90}
                      style={{ padding: '9px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12px', fontWeight: '700', color: '#14245C', gridColumn: '1 / -1' }}>
                    Target URL (encoded into QR)
                    <input
                      type="url"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      placeholder="https://rguedu.in/Report/#..."
                      style={{ padding: '9px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          {/* Bulk A4 Print Sheet Generator */}
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E1E6F2',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <FileDown size={18} color="#0F6B3A" />
              <div style={{ fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
                Bulk Print-Ready A4 PDF Sheet
              </div>
              <span style={{ fontSize: '11px', color: '#64748B', marginLeft: 'auto' }}>Includes dashed scissor cut lines</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', alignItems: 'end' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
                Include Posters
                <select
                  value={pdfScope}
                  onChange={(e) => setPdfScope(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', backgroundColor: '#FFFFFF' }}
                >
                  <option value="all_universal">Both Common QRs (Transport + Hostel)</option>
                  <option value="transport_universal">Common Transport QR (Repeated Copies)</option>
                  <option value="hostel_universal">Common Hostel QR (Repeated Copies)</option>
                  <option value="single">Selected Poster Only (Repeated)</option>
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11.5px', fontWeight: '700', color: '#475569' }}>
                A4 Layout
                <select
                  value={pdfLayout}
                  onChange={(e) => setPdfLayout(e.target.value)}
                  style={{ padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', backgroundColor: '#FFFFFF' }}
                >
                  <option value="4up">4 Posters / Page (Compact)</option>
                  <option value="2up">2 Posters / Page (Medium)</option>
                  <option value="1up">1 Poster / Page (Full Wall Poster)</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleDownloadPdfSheet}
                disabled={busyAction === 'pdf'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '9px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#0F6B3A',
                  color: '#FFFFFF',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  opacity: busyAction === 'pdf' ? 0.65 : 1
                }}
              >
                <FileDown size={15} />
                {busyAction === 'pdf' ? 'Generating PDF…' : 'Download PDF Sheet'}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Live Poster Preview */}
        <div className="fb-qr-sticky" style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E1E6F2',
          borderRadius: '16px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#F5A524', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Live Official Poster Preview
              </div>
              <div style={{ fontSize: '14px', fontWeight: '900', color: '#14245C', marginTop: '1px', wordBreak: 'break-word' }}>
                {activePoster.label}
              </div>
            </div>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '10.5px',
              fontWeight: '800',
              color: activePoster.permanent !== false ? '#0F6B3A' : '#475569',
              backgroundColor: activePoster.permanent !== false ? '#E4F6EC' : '#F1F5F9',
              border: activePoster.permanent !== false ? '1px solid #86EFAC' : '1px solid #E2E8F0',
              borderRadius: '999px',
              padding: '3px 9px',
              flexShrink: 0
            }}>
              {activePoster.permanent !== false && <Lock size={10} />}
              {activePoster.permanent !== false ? 'PERMANENT' : '300 DPI'}
            </span>
          </div>

          {/* Poster Image Frame (1200x1540 aspect ratio) */}
          <div style={{
            width: '100%',
            aspectRatio: '1200 / 1540',
            borderRadius: '14px',
            overflow: 'hidden',
            backgroundColor: '#1B4380',
            border: '1px solid #CBD5E1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            boxShadow: '0 10px 26px rgba(20,36,92,0.16)'
          }}>
            {previewUrl && !previewError && (
              <img
                src={previewUrl}
                alt={activePoster.title}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', opacity: previewLoading ? 0.5 : 1, transition: 'opacity 0.2s ease' }}
              />
            )}
            {previewLoading && (
              <div style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: '700',
                backgroundColor: previewUrl ? 'rgba(20,36,92,0.25)' : 'transparent'
              }}>
                Rendering poster…
              </div>
            )}
            {previewError && (
              <div style={{ padding: '20px', textAlign: 'center', color: '#FEE2E2', fontSize: '12.5px' }}>
                {previewError}
              </div>
            )}
          </div>

          {/* Encoded Target Link */}
          <div style={{
            backgroundColor: '#F8FAFC',
            border: '1px solid #E2E8F0',
            borderRadius: '10px',
            padding: '8px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{
              fontSize: '11.5px',
              color: '#334155',
              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flex: 1
            }}>
              {activePoster.url}
            </span>
            <button
              type="button"
              onClick={() => copyText(activePoster.url, 'preview_link')}
              title="Copy link"
              style={{
                border: '1px solid #CBD5E1',
                backgroundColor: copiedId === 'preview_link' ? '#E4F6EC' : '#FFFFFF',
                color: copiedId === 'preview_link' ? '#0F6B3A' : '#14245C',
                borderRadius: '7px',
                padding: '5px 7px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              {copiedId === 'preview_link' ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <a
              href={activePoster.url}
              target="_blank"
              rel="noreferrer"
              title="Open feedback form"
              style={{
                border: '1px solid #CBD5E1',
                backgroundColor: '#FFFFFF',
                color: '#14245C',
                borderRadius: '7px',
                padding: '5px 7px',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <ExternalLink size={14} />
            </a>
          </div>

          {actionError && (
            <div style={{
              padding: '8px 10px',
              borderRadius: '9px',
              backgroundColor: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#991B1B',
              fontSize: '12px'
            }}>
              {actionError}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              type="button"
              onClick={() => handleDownloadPosterItem(activePoster)}
              disabled={busyAction === `dl:${activePoster.id}` || !!previewError}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '11px 16px',
                borderRadius: '11px',
                border: 'none',
                background: 'linear-gradient(135deg, #1B4380 0%, #14245C 100%)',
                color: '#FFFFFF',
                fontSize: '13.5px',
                fontWeight: '800',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(20,36,92,0.2)'
              }}
            >
              <Download size={16} color="#F5A524" />
              {busyAction === `dl:${activePoster.id}` ? 'Preparing PNG…' : 'Download Poster PNG (300 DPI)'}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={busyAction === 'svg' || !!previewError}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  color: '#14245C',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <QrCode size={14} /> Vector SVG
              </button>
              <button
                type="button"
                onClick={handlePrintPoster}
                disabled={busyAction === 'print' || !!previewError}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FEF8EC',
                  color: '#92400E',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <Printer size={14} /> Print Poster
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
