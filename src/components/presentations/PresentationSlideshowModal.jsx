import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X, ChevronLeft, ChevronRight, Maximize2, Minimize2, Play, Pause,
  LayoutGrid, StickyNote, Download, FileText, Share2, Edit2, Clock
} from 'lucide-react';
import ScaledSlideCanvas from './ScaledSlideCanvas';
import { APP_BASE } from '../../utils/api';

export default function PresentationSlideshowModal({
  isOpen,
  presentation,
  initialSlideIndex = 0,
  onClose,
  onEdit,
  onOpenShare,
  onNavigateInternal
}) {
  const slides = presentation?.slides || [];
  const [currentIdx, setCurrentIdx] = useState(initialSlideIndex);
  const [direction, setDirection] = useState('next'); // 'next' | 'prev'
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoplay, setAutoplay] = useState(false);
  const [durationSec, setDurationSec] = useState(Number(presentation?.default_slide_duration || 5));
  const [showOverviewGrid, setShowOverviewGrid] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [autoplayElapsedMs, setAutoplayElapsedMs] = useState(0);

  const rootRef = useRef(null);
  const touchStartXRef = useRef(null);

  const canEdit = presentation?.user_permission === 'owner' || presentation?.user_permission === 'edit';

  useEffect(() => {
    if (!isOpen) return;
    setCurrentIdx(Math.max(0, Math.min(initialSlideIndex || 0, Math.max(0, slides.length - 1))));
    setDurationSec(Math.max(1, Number(presentation?.default_slide_duration || 5)));
    setShowOverviewGrid(false);
    setShowNotes(false);
    setAutoplay(false);
    setAutoplayElapsedMs(0);
  }, [isOpen, presentation?.id, initialSlideIndex]);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setDirection('next');
    setCurrentIdx(prev => (prev + 1 < slides.length ? prev + 1 : 0));
    setAutoplayElapsedMs(0);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setDirection('prev');
    setCurrentIdx(prev => (prev - 1 >= 0 ? prev - 1 : slides.length - 1));
    setAutoplayElapsedMs(0);
  }, [slides.length]);

  const toggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard arrow / presenter controls
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setDirection('prev');
        setCurrentIdx(0);
        setAutoplayElapsedMs(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setDirection('next');
        setCurrentIdx(Math.max(0, slides.length - 1));
        setAutoplayElapsedMs(0);
      } else if (e.key === 'Escape') {
        if (showOverviewGrid) {
          setShowOverviewGrid(false);
        } else if (!document.fullscreenElement) {
          onClose && onClose();
        }
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setAutoplay(a => !a);
      } else if (e.key.toLowerCase() === 'n' && canEdit) {
        e.preventDefault();
        setShowNotes(n => !n);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, goNext, goPrev, slides.length, showOverviewGrid, onClose, toggleFullscreen, canEdit]);

  // Autoplay timer with configurable slide duration
  const activeSlide = slides[currentIdx] || slides[0];
  const effectiveDurationSec = Math.max(1, Number(activeSlide?.duration_sec || durationSec || 5));

  useEffect(() => {
    if (!isOpen || !autoplay || slides.length <= 1 || showOverviewGrid) return;
    const totalMs = effectiveDurationSec * 1000;
    const interval = setInterval(() => {
      setAutoplayElapsedMs(prev => {
        if (prev + 100 >= totalMs) {
          goNext();
          return 0;
        }
        return prev + 100;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isOpen, autoplay, effectiveDurationSec, slides.length, showOverviewGrid, goNext]);

  if (!isOpen || !presentation) return null;

  const rawTransition = activeSlide?.transition && activeSlide.transition !== 'inherit'
    ? activeSlide.transition
    : (presentation.default_transition || 'fade');

  const animName = rawTransition === 'slide'
    ? (direction === 'next' ? 'pptSlideInRight' : 'pptSlideInLeft')
    : (rawTransition === 'zoom' ? 'pptZoomIn' : (rawTransition === 'none' ? 'none' : 'pptFadeIn'));

  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    onClose && onClose();
  };

  const progressPct = slides.length > 0 ? ((currentIdx + 1) / slides.length) * 100 : 0;
  const autoPct = autoplay ? Math.min(100, (autoplayElapsedMs / (effectiveDurationSec * 1000)) * 100) : 0;

  return createPortal(
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100010,
        backgroundColor: '#070B18',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        userSelect: 'none'
      }}
      onTouchStart={(e) => {
        touchStartXRef.current = e.changedTouches?.[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartXRef.current;
        const endX = e.changedTouches?.[0]?.clientX;
        if (startX !== null && endX !== undefined) {
          const delta = endX - startX;
          if (Math.abs(delta) > 48) {
            if (delta < 0) goNext();
            else goPrev();
          }
        }
        touchStartXRef.current = null;
      }}
    >
      <style>{`
        @keyframes pptFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pptSlideInRight { from { opacity: 0.35; transform: translateX(48px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes pptSlideInLeft { from { opacity: 0.35; transform: translateX(-48px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes pptZoomIn { from { opacity: 0.25; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
      `}</style>

      {/* Top Presenter HUD */}
      <header style={{
        padding: '10px 18px',
        backgroundColor: 'rgba(15, 23, 42, 0.88)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <span style={{
            padding: '4px 10px',
            borderRadius: '9999px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            fontSize: '11.5px',
            fontWeight: '900'
          }}>
            {currentIdx + 1} / {Math.max(1, slides.length)}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: '800', color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {presentation.title}
            </div>
            {activeSlide?.title && (
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>{activeSlide.title}</div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowOverviewGrid(v => !v)}
            style={{
              padding: '6px 11px',
              borderRadius: '8px',
              backgroundColor: showOverviewGrid ? '#2F4BB8' : 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <LayoutGrid size={13} />
            <span>Slides</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowNotes(v => !v)}
              title="Toggle Private Presenter Notes (N)"
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                backgroundColor: showNotes ? '#F5A524' : 'rgba(255,255,255,0.1)',
                color: showNotes ? '#14245C' : '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <StickyNote size={13} />
              <span>Notes</span>
            </button>
          )}

          {presentation.id && (
            <>
              <a
                href={`${APP_BASE}/api/presentations/${presentation.id}/export/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <FileText size={13} />
                <span>PDF</span>
              </a>
              <a
                href={`${APP_BASE}/api/presentations/${presentation.id}/export/pptx`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Download size={13} />
                <span>PPTX</span>
              </a>
            </>
          )}

          {onOpenShare && (
            <button
              type="button"
              onClick={() => onOpenShare(presentation)}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Share2 size={13} />
              <span>Share</span>
            </button>
          )}

          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                handleClose();
                onEdit(presentation);
              }}
              style={{
                padding: '6px 11px',
                borderRadius: '8px',
                backgroundColor: '#2F4BB8',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Edit2 size={13} />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen (F)"
            style={{
              padding: '6px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
              fontWeight: '700'
            }}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button
            type="button"
            onClick={handleClose}
            style={{
              padding: '6px 12px',
              borderRadius: '8px',
              backgroundColor: '#DC2626',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '800',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <X size={14} />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Main Presentation Stage */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', position: 'relative', overflow: 'hidden' }}>
        <div style={{ flex: 1, minWidth: 0, padding: '18px 54px', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          {slides.length === 0 ? (
            <div style={{ color: '#94a3b8', fontSize: '15px', fontWeight: '700' }}>This presentation has no slides yet.</div>
          ) : showOverviewGrid ? (
            <div style={{
              width: '100%',
              height: '100%',
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
              gap: '16px',
              alignContent: 'start',
              padding: '10px'
            }}>
              {slides.map((sl, idx) => (
                <div
                  key={sl.id || idx}
                  onClick={() => {
                    setDirection(idx >= currentIdx ? 'next' : 'prev');
                    setCurrentIdx(idx);
                    setShowOverviewGrid(false);
                    setAutoplayElapsedMs(0);
                  }}
                  style={{
                    borderRadius: '12px',
                    padding: '8px',
                    backgroundColor: idx === currentIdx ? '#1E3A8A' : 'rgba(255,255,255,0.06)',
                    border: idx === currentIdx ? '2px solid #F5A524' : '1px solid rgba(255,255,255,0.14)',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ aspectRatio: '16 / 9', borderRadius: '8px', overflow: 'hidden', pointerEvents: 'none' }}>
                    <ScaledSlideCanvas slide={sl} fitMode="width" shadow={false} borderRadius={8} />
                  </div>
                  <div style={{ marginTop: '6px', fontSize: '12px', fontWeight: '700', color: '#ffffff' }}>
                    {idx + 1}. {sl.title || `Slide ${idx + 1}`}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              key={`${currentIdx}-${rawTransition}`}
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                animation: animName !== 'none' ? `${animName} 0.34s cubic-bezier(0.16, 1, 0.3, 1)` : 'none'
              }}
            >
              <ScaledSlideCanvas
                slide={activeSlide}
                editable={false}
                fitMode="contain"
                borderRadius={12}
                onNavigateInternal={(target) => {
                  handleClose();
                  onNavigateInternal && onNavigateInternal(target);
                }}
              />
            </div>
          )}

          {/* Side Navigation Buttons */}
          {!showOverviewGrid && slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                title="Previous Slide (Left Arrow)"
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '40px',
                  height: '40px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backdropFilter: 'blur(6px)'
                }}
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                onClick={goNext}
                title="Next Slide (Right Arrow)"
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '40px',
                  height: '40px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backdropFilter: 'blur(6px)'
                }}
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>

        {/* Private Speaker Notes Drawer (Presenter Only) */}
        {canEdit && showNotes && (
          <aside style={{
            width: '300px',
            backgroundColor: '#0F172A',
            borderLeft: '1px solid rgba(255,255,255,0.12)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            overflowY: 'auto'
          }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#F5A524', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <StickyNote size={14} />
              <span>Private Speaker Notes (Slide {currentIdx + 1})</span>
            </div>
            <div style={{ fontSize: '13px', lineHeight: 1.55, color: '#E2E8F0', whiteSpace: 'pre-wrap' }}>
              {activeSlide?.speaker_notes?.trim() ? activeSlide.speaker_notes : 'No presenter notes added for this slide.'}
            </div>
          </aside>
        )}
      </div>

      {/* Autoplay countdown strip */}
      <div style={{ height: '3px', backgroundColor: 'rgba(255,255,255,0.08)', position: 'relative' }}>
        <div style={{ height: '100%', width: `${autoplay ? autoPct : progressPct}%`, backgroundColor: autoplay ? '#18A058' : '#F5A524', transition: 'width 0.12s linear' }} />
      </div>

      {/* Bottom Slideshow Control Bar */}
      <footer style={{
        padding: '10px 18px',
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={goPrev}
            disabled={slides.length <= 1}
            style={{
              padding: '6px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#E2E8F0', minWidth: '58px', textAlign: 'center' }}>
            {currentIdx + 1} / {Math.max(1, slides.length)}
          </span>
          <button
            type="button"
            onClick={goNext}
            disabled={slides.length <= 1}
            style={{
              padding: '6px 12px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>

        {/* Autoplay + Configurable Duration */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={slides.length <= 1}
            onClick={() => setAutoplay(a => !a)}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              backgroundColor: autoplay ? '#18A058' : '#2F4BB8',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '800',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            {autoplay ? <Pause size={13} /> : <Play size={13} />}
            <span>{autoplay ? 'Pause Auto-Play' : 'Auto-Slideshow'}</span>
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: 'rgba(255,255,255,0.08)', padding: '4px 10px', borderRadius: '8px' }}>
            <Clock size={12} color="#F5A524" />
            <span style={{ fontSize: '11.5px', color: '#CBD5E1', fontWeight: '700' }}>Duration:</span>
            <select
              value={[3, 5, 8, 12, 20].includes(durationSec) ? String(durationSec) : 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') setDurationSec(Number(e.target.value));
              }}
              style={{
                backgroundColor: '#1E293B',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: '6px',
                padding: '3px 6px',
                fontSize: '11.5px',
                fontWeight: '700'
              }}
            >
              <option value="3">3s</option>
              <option value="5">5s</option>
              <option value="8">8s</option>
              <option value="12">12s</option>
              <option value="20">20s</option>
              {![3, 5, 8, 12, 20].includes(durationSec) && <option value="custom">{durationSec}s</option>}
            </select>
            <input
              type="number"
              min={1}
              max={120}
              value={durationSec}
              onChange={(e) => setDurationSec(Math.max(1, Math.min(120, Number(e.target.value) || 5)))}
              title="Custom slide duration in seconds"
              style={{
                width: '44px',
                backgroundColor: '#1E293B',
                color: '#F5A524',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: '6px',
                padding: '3px 5px',
                fontSize: '11.5px',
                fontWeight: '800',
                textAlign: 'center'
              }}
            />
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>s</span>
          </div>
        </div>

        <div style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '600' }}>
          Keys: ← → Navigate • F Fullscreen • P Auto-Play • Esc Exit
        </div>
      </footer>
    </div>,
    document.body
  );
}
