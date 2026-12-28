import React, { useState, useEffect, useCallback } from 'react';
import {
  Paperclip, Table2, Monitor, ArrowUpRight, X, RefreshCw
} from 'lucide-react';
import MonthlyAttachmentsDashboardSection from './MonthlyAttachmentsDashboardSection';
import MasterSheetSection from './MasterSheetSection';
import PresentationsDashboardSection from '../presentations/PresentationsDashboardSection';

const MODULE_LABELS = {
  food: 'Food Operations',
  hostel: 'Hostel Operations',
  transport: 'Transport Operations',
  audit: 'Non-academic Audit',
  purchase: 'Purchase Operations',
  store: 'Store Operations',
  asset_audit: 'Asset Audit',
  cctv: 'CCTV Operations',
  development: 'Development'
};

const summarizeNames = (names = [], fallbackPrompt = 'Click View to open') => {
  const clean = names.map((n) => String(n || '').trim()).filter(Boolean);
  if (clean.length === 0) return fallbackPrompt;
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]}, ${clean[1]}`;
  return `${clean[0]}, ${clean[1]}, +${clean.length - 2} more`;
};

export default function DepartmentQuickLinksDock({
  module = 'food',
  titlePrefix = null,
  activePeriod = 'all',
  activePeriodObj = null,
  periods = [],
  currentUser = null,
  onNavigateInternal = null,
  launchLatestSignal = 0,
  onRefresh = null
}) {
  const mod = String(module || 'food').trim().toLowerCase();
  const displayPrefix = titlePrefix || MODULE_LABELS[mod] || `${mod.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`;

  const [activeModal, setActiveModal] = useState(null); // null | 'attachments' | 'master_sheet' | 'presentations'
  const [attachmentsList, setAttachmentsList] = useState([]);
  const [masterSheetsList, setMasterSheetsList] = useState([]);
  const [presentationsList, setPresentationsList] = useState([]);
  const [loadingCounts, setLoadingCounts] = useState(false);

  const periodId = activePeriod === 'all' ? 'all' : (activePeriodObj?.id || activePeriod);
  const periodLabel = activePeriod === 'all' ? 'All Months' : (activePeriodObj?.period_label || 'Focus Month');

  const fetchSummaries = useCallback(async () => {
    setLoadingCounts(true);
    try {
      const attUrl = (!periodId || periodId === 'all')
        ? `/api/attachments?module=${encodeURIComponent(mod)}`
        : `/api/attachments?module=${encodeURIComponent(mod)}&period_id=${encodeURIComponent(periodId)}`;
      const presQs = new URLSearchParams({ module: mod });
      if (periodId && periodId !== 'all') presQs.set('period_id', String(periodId));

      const [attRes, msRes, presRes] = await Promise.all([
        fetch(attUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/master-sheets?module=${encodeURIComponent(mod)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/presentations?${presQs.toString()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      ]);

      setAttachmentsList(Array.isArray(attRes?.attachments) ? attRes.attachments : []);
      setMasterSheetsList(Array.isArray(msRes?.items) ? msRes.items : []);
      setPresentationsList(Array.isArray(presRes?.presentations) ? presRes.presentations : []);
    } finally {
      setLoadingCounts(false);
    }
  }, [mod, periodId]);

  useEffect(() => {
    fetchSummaries();
  }, [fetchSummaries]);

  useEffect(() => {
    if (launchLatestSignal > 0) {
      setActiveModal('presentations');
    }
  }, [launchLatestSignal]);

  useEffect(() => {
    if (!activeModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const handleChildRefresh = useCallback(() => {
    fetchSummaries();
    onRefresh?.();
  }, [fetchSummaries, onRefresh]);

  const attachmentPrompt = summarizeNames(
    attachmentsList.map((a) => (a.is_link ? `Link: ${a.file_name}` : a.file_name)),
    `No files or links for ${periodLabel} — click to upload or add link`
  );

  const masterSheetPrompt = summarizeNames(
    masterSheetsList.map((m) => (m.fiscal_year ? `${m.fiscal_year}: ${m.title || m.file_name}` : (m.title || m.file_name))),
    'No yearly master sheets added yet — click to open'
  );

  const presentationPrompt = summarizeNames(
    presentationsList.map((p) => `${p.title || 'Deck'} (${p.slide_count || 0} slides)`),
    'No presentations yet — click to view or create slideshow'
  );

  const masterSheetTitle = `${displayPrefix} · Master Sheet (Full Year & Next Year)`;
  const presentationTitle = `${displayPrefix} Slideshow & Presentations`;

  const cards = [
    {
      id: 'attachments',
      title: 'Attached Files, Presentations & Bills',
      countLabel: `${attachmentsList.length} ${attachmentsList.length === 1 ? 'item' : 'items'}`,
      prompt: attachmentPrompt,
      accent: '#9B3B2B',
      badgeBg: '#FDE8E4',
      badgeText: '#9B3B2B',
      Icon: Paperclip
    },
    {
      id: 'master_sheet',
      title: masterSheetTitle,
      countLabel: `${masterSheetsList.length} ${masterSheetsList.length === 1 ? 'sheet' : 'sheets'}`,
      prompt: masterSheetPrompt,
      accent: '#166534',
      badgeBg: '#DCFCE7',
      badgeText: '#166534',
      Icon: Table2
    },
    {
      id: 'presentations',
      title: presentationTitle,
      countLabel: `${presentationsList.length} ${presentationsList.length === 1 ? 'deck' : 'decks'}`,
      prompt: presentationPrompt,
      accent: '#92400E',
      badgeBg: '#FEF3C7',
      badgeText: '#92400E',
      Icon: Monitor
    }
  ];

  const modalTitleMap = {
    attachments: `Attached Files, Presentations & Bills · ${displayPrefix}`,
    master_sheet: masterSheetTitle,
    presentations: presentationTitle
  };

  return (
    <>
      {/* Single-Row Three-Card Quick Dock */}
      <section style={{
        width: '100%',
        boxSizing: 'border-box',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '14px',
          alignItems: 'stretch'
        }}>
          {cards.map((card) => {
            const CIcon = card.Icon;
            return (
              <div
                key={card.id}
                onClick={() => setActiveModal(card.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveModal(card.id);
                  }
                }}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #E5E7EB',
                  padding: '18px 20px',
                  boxShadow: '0 1px 6px rgba(15, 23, 42, 0.04)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  minWidth: 0,
                  transition: 'transform 0.12s ease, box-shadow 0.12s ease'
                }}
              >
                {/* Top Icon + Count Pill Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '9px',
                    backgroundColor: card.badgeBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <CIcon size={17} color={card.accent} />
                  </div>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: '700',
                    padding: '4px 11px',
                    borderRadius: '9999px',
                    backgroundColor: card.badgeBg,
                    color: card.badgeText,
                    flexShrink: 0
                  }}>
                    {loadingCounts ? '...' : card.countLabel}
                  </span>
                </div>

                {/* Title + Prompt Line */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0 }}>
                  <div style={{
                    fontSize: '14.5px',
                    fontWeight: '700',
                    color: '#111827',
                    lineHeight: 1.35
                  }}>
                    {card.title}
                  </div>
                  <div
                    title={card.prompt}
                    style={{
                      fontSize: '12px',
                      fontWeight: '500',
                      color: '#6B7280',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {card.prompt}
                  </div>
                </div>

                {/* Bottom Outlined View Button */}
                <div style={{ marginTop: 'auto', paddingTop: '4px' }}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveModal(card.id);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 14px',
                      borderRadius: '9px',
                      border: '1px solid #D1D5DB',
                      backgroundColor: '#ffffff',
                      color: '#111827',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    <span>View</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Popup Modal */}
      {activeModal && (
        <div
          className="quick-dock-modal-backdrop"
          onClick={() => setActiveModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1100,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <div
            className="quick-dock-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '1240px',
              maxHeight: '90vh',
              backgroundColor: '#F8FAFC',
              borderRadius: '18px',
              border: '1px solid #CBD5E1',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}
          >
            {/* Popup Top Bar */}
            <div style={{
              backgroundColor: '#14245C',
              color: '#ffffff',
              padding: '14px 20px',
              borderBottom: '3px solid #F5A524',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}>
              <div style={{ fontSize: '15.5px', fontWeight: '900' }}>
                {modalTitleMap[activeModal]}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={fetchSummaries}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.28)',
                    backgroundColor: 'rgba(255,255,255,0.1)',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                >
                  <RefreshCw size={12} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="Close popup"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    color: '#ffffff',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Popup Scrollable Body */}
            <div style={{ padding: '18px', overflowY: 'auto', flex: 1 }}>
              {activeModal === 'attachments' && (
                <MonthlyAttachmentsDashboardSection
                  module={mod}
                  periodId={periodId}
                  periodLabel={periodLabel}
                  periods={periods}
                  currentUser={currentUser}
                  onRefresh={handleChildRefresh}
                />
              )}

              {activeModal === 'master_sheet' && (
                <MasterSheetSection
                  module={mod}
                  mode="dashboard"
                  currentUser={currentUser}
                />
              )}

              {activeModal === 'presentations' && (
                <PresentationsDashboardSection
                  module={mod}
                  mode="dashboard"
                  periodId={activePeriod}
                  periods={periods}
                  currentUser={currentUser}
                  onNavigateInternal={onNavigateInternal}
                  launchLatestSignal={launchLatestSignal}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
