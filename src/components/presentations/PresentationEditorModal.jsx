import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, Play, Share2, Download, FileText, Save, Undo2, Redo2,
  Type, Image as ImageIcon, LayoutGrid, Link2, Table, Shapes, Sparkles, Film,
  CheckCircle2, RefreshCw, AlertCircle, StickyNote, ChevronUp, ChevronDown,
  PanelLeft, PanelRight, ZoomIn, ZoomOut, Plus
} from 'lucide-react';
import SlideThumbnailStrip from './SlideThumbnailStrip';
import SlidePropertiesPanel from './SlidePropertiesPanel';
import ScaledSlideCanvas from './ScaledSlideCanvas';
import {
  SLIDE_WIDTH,
  SLIDE_HEIGHT,
  createElementDefaults,
  createSlideFromTemplate,
  uid
} from './presentationTemplates';
import { APP_BASE } from '../../utils/api';

export default function PresentationEditorModal({
  isOpen,
  presentation,
  periods = [],
  onClose,
  onSaved,
  onOpenSlideshow,
  onOpenShare,
  onNavigateInternal
}) {
  const [title, setTitle] = useState(presentation?.title || '');
  const [description, setDescription] = useState(presentation?.description || '');
  const [periodId, setPeriodId] = useState(presentation?.period_id ?? '');
  const [slides, setSlides] = useState([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState(null);

  const [historyPast, setHistoryPast] = useState([]);
  const [historyFuture, setHistoryFuture] = useState([]);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'dirty' | 'saving' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [stageZoom, setStageZoom] = useState(null); // null = Fit
  const [notesOpen, setNotesOpen] = useState(true);
  const [openInsertMenu, setOpenInsertMenu] = useState(null); // 'text' | 'shape' | 'link' | null
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 900 : true));
  const [rightDrawerOpen, setRightDrawerOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1150 : true));
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const stageElRef = useRef(null);
  const interactionRef = useRef(null);
  const imageUploadInputRef = useRef(null);
  const pendingUploadTargetElRef = useRef(null);
  const autosaveTimerRef = useRef(null);
  const hydratedRef = useRef(false);

  const canEdit = presentation?.user_permission === 'owner' || presentation?.user_permission === 'edit';
  const backupKey = presentation?.id ? `rathinam_ppt_backup_${presentation.id}` : null;

  // Hydrate initial state (and recover unsaved local draft if interrupted on refresh)
  useEffect(() => {
    if (!isOpen || !presentation) return;
    hydratedRef.current = false;
    let initTitle = presentation.title || '';
    let initDesc = presentation.description || '';
    let initPeriod = presentation.period_id ?? '';
    let initSlides = Array.isArray(presentation.slides) && presentation.slides.length > 0
      ? presentation.slides
      : [createSlideFromTemplate('blank', 'Slide 1', 0)];

    if (backupKey) {
      try {
        const raw = localStorage.getItem(backupKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          const serverTime = new Date(presentation.updated_at || 0).getTime();
          if (parsed?.savedAt && parsed.savedAt > serverTime && Array.isArray(parsed.slides) && parsed.slides.length > 0) {
            initTitle = parsed.title ?? initTitle;
            initDesc = parsed.description ?? initDesc;
            initPeriod = parsed.periodId ?? initPeriod;
            initSlides = parsed.slides;
            setSaveState('dirty');
          } else {
            localStorage.removeItem(backupKey);
          }
        }
      } catch {
        // ignore backup parse issues
      }
    }

    setTitle(initTitle);
    setDescription(initDesc);
    setPeriodId(initPeriod);
    setSlides(initSlides);
    setActiveSlideIdx(0);
    setSelectedElId(null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setErrorMsg('');
    setTimeout(() => {
      hydratedRef.current = true;
    }, 60);
  }, [isOpen, presentation?.id]);

  // Warn before page refresh/tab close when unsaved edits exist
  useEffect(() => {
    if (!isOpen) return;
    const onBeforeUnload = (e) => {
      if (saveState === 'dirty' || saveState === 'saving') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isOpen, saveState]);

  const currentSlide = slides[activeSlideIdx] || slides[0];
  const selectedElement = (currentSlide?.elements || []).find(el => el.id === selectedElId) || null;

  const commitSlidesChange = useCallback((updater, pushHistory = true) => {
    setSlides(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (pushHistory) {
        setHistoryPast(hp => [...hp.slice(-29), prev]);
        setHistoryFuture([]);
      }
      return next;
    });
    setSaveState('dirty');
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast(hp => {
      if (hp.length === 0) return hp;
      const previous = hp[hp.length - 1];
      setSlides(curr => {
        setHistoryFuture(hf => [curr, ...hf.slice(0, 29)]);
        return previous;
      });
      setSaveState('dirty');
      return hp.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture(hf => {
      if (hf.length === 0) return hf;
      const next = hf[0];
      setSlides(curr => {
        setHistoryPast(hp => [...hp.slice(-29), curr]);
        return next;
      });
      setSaveState('dirty');
      return hf.slice(1);
    });
  }, []);

  // Persist to backend API
  const performSave = useCallback(async () => {
    if (!presentation?.id || !canEdit) return;
    if (!title.trim()) {
      setErrorMsg('Presentation title cannot be empty');
      setSaveState('error');
      return;
    }
    try {
      setSaveState('saving');
      setErrorMsg('');
      const payload = {
        title: title.trim(),
        description: description || '',
        period_id: periodId ? Number(periodId) : null,
        clear_period: !periodId,
        slides: slides.map((s, idx) => ({
          id: typeof s.id === 'number' ? s.id : undefined,
          slide_order: idx,
          title: s.title || `Slide ${idx + 1}`,
          template_key: s.template_key || 'blank',
          background: s.background || { type: 'color', color: '#ffffff' },
          elements: s.elements || [],
          speaker_notes: s.speaker_notes || '',
          transition: s.transition || 'inherit',
          duration_sec: s.duration_sec || null
        }))
      };

      const res = await fetch(`/api/presentations/${presentation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Save failed');
      }
      const data = await res.json();
      if (backupKey) {
        try { localStorage.removeItem(backupKey); } catch { /* ignore */ }
      }
      setSaveState('saved');
      if (onSaved && data.presentation) {
        onSaved(data.presentation);
      }
    } catch (err) {
      setSaveState('error');
      setErrorMsg(err.message || 'Could not save presentation');
    }
  }, [presentation?.id, canEdit, title, description, periodId, slides, backupKey, onSaved]);

  // Write local backup & trigger debounced autosave whenever dirty
  useEffect(() => {
    if (!isOpen || !hydratedRef.current || !canEdit || saveState !== 'dirty') return;
    if (backupKey) {
      try {
        localStorage.setItem(backupKey, JSON.stringify({
          title,
          description,
          periodId,
          slides,
          savedAt: Date.now()
        }));
      } catch {
        // ignore quota errors
      }
    }
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      performSave();
    }, 1200);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [isOpen, canEdit, saveState, title, description, periodId, slides, backupKey, performSave]);

  // Upload media helper
  const handleUploadMediaFiles = useCallback(async (files) => {
    if (!files?.length || !presentation?.id || !canEdit) return [];
    setUploadingMedia(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      files.forEach(f => fd.append('files', f));
      const res = await fetch(`/api/presentations/${presentation.id}/upload-media`, {
        method: 'POST',
        body: fd
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Upload failed');
      }
      const data = await res.json();
      return data.assets || [];
    } catch (err) {
      setErrorMsg(err.message || 'Media upload failed');
      return [];
    } finally {
      setUploadingMedia(false);
    }
  }, [presentation?.id, canEdit]);

  // Slide-level mutators
  const updateCurrentSlide = (patch) => {
    if (!canEdit) return;
    commitSlidesChange(prev => prev.map((s, idx) => idx === activeSlideIdx ? { ...s, ...patch } : s));
  };

  const applyTemplateToSlide = (templateKey) => {
    if (!canEdit) return;
    const tplSlide = createSlideFromTemplate(templateKey, currentSlide?.title || '', activeSlideIdx);
    commitSlidesChange(prev => prev.map((s, idx) => idx === activeSlideIdx ? { ...s, ...tplSlide, id: s.id } : s));
    setSelectedElId(null);
  };

  const handleAddSlide = (templateKey = 'blank') => {
    if (!canEdit) return;
    const newSlide = createSlideFromTemplate(templateKey, `Slide ${slides.length + 1}`, slides.length);
    newSlide.id = uid('new_sl');
    const insertAt = activeSlideIdx + 1;
    commitSlidesChange(prev => [
      ...prev.slice(0, insertAt),
      newSlide,
      ...prev.slice(insertAt)
    ]);
    setActiveSlideIdx(insertAt);
    setSelectedElId(null);
  };

  const handleDuplicateSlide = (idx) => {
    if (!canEdit || !slides[idx]) return;
    const src = slides[idx];
    const cloned = {
      ...src,
      id: uid('dup_sl'),
      title: `${src.title || `Slide ${idx + 1}`} (Copy)`,
      elements: (src.elements || []).map(el => ({ ...el, id: uid('el') }))
    };
    const insertAt = idx + 1;
    commitSlidesChange(prev => [...prev.slice(0, insertAt), cloned, ...prev.slice(insertAt)]);
    setActiveSlideIdx(insertAt);
    setSelectedElId(null);
  };

  const handleDeleteSlide = (idx) => {
    if (!canEdit || slides.length <= 1) return;
    commitSlidesChange(prev => prev.filter((_, i) => i !== idx));
    setActiveSlideIdx(curr => Math.max(0, Math.min(curr >= idx ? curr - 1 : curr, slides.length - 2)));
    setSelectedElId(null);
  };

  const handleReorderSlides = (fromIdx, toIdx) => {
    if (!canEdit || fromIdx === toIdx || toIdx < 0 || toIdx >= slides.length) return;
    commitSlidesChange(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setActiveSlideIdx(toIdx);
  };

  // Element-level mutators
  const insertElement = (type, extra = {}) => {
    if (!canEdit) return;
    const maxZ = (currentSlide?.elements || []).reduce((m, e) => Math.max(m, Number(e.zIndex || 1)), 1);
    const newEl = createElementDefaults(type, { ...extra, zIndex: maxZ + 1 });
    commitSlidesChange(prev => prev.map((s, idx) =>
      idx === activeSlideIdx ? { ...s, elements: [...(s.elements || []), newEl] } : s
    ));
    setSelectedElId(newEl.id);
    setOpenInsertMenu(null);
  };

  const updateElement = (elId, patch, pushHistory = true) => {
    if (!canEdit) return;
    commitSlidesChange(prev => prev.map((s, idx) => {
      if (idx !== activeSlideIdx) return s;
      return {
        ...s,
        elements: (s.elements || []).map(el => el.id === elId ? { ...el, ...patch } : el)
      };
    }), pushHistory);
  };

  const deleteElement = useCallback((elId) => {
    if (!canEdit) return;
    commitSlidesChange(prev => prev.map((s, idx) =>
      idx === activeSlideIdx
        ? { ...s, elements: (s.elements || []).filter(el => el.id !== elId) }
        : s
    ));
    setSelectedElId(prevSel => (prevSel === elId ? null : prevSel));
  }, [canEdit, activeSlideIdx, commitSlidesChange]);

  const duplicateElement = (elId) => {
    if (!canEdit) return;
    const src = (currentSlide?.elements || []).find(el => el.id === elId);
    if (!src) return;
    const maxZ = (currentSlide?.elements || []).reduce((m, e) => Math.max(m, Number(e.zIndex || 1)), 1);
    const clone = { ...src, id: uid('el'), x: Number(src.x || 0) + 24, y: Number(src.y || 0) + 24, zIndex: maxZ + 1 };
    commitSlidesChange(prev => prev.map((s, idx) =>
      idx === activeSlideIdx ? { ...s, elements: [...(s.elements || []), clone] } : s
    ));
    setSelectedElId(clone.id);
  };

  const layerElement = (elId, direction) => {
    if (!canEdit) return;
    const list = currentSlide?.elements || [];
    const target = list.find(e => e.id === elId);
    if (!target) return;
    const nextZ = direction === 'up' ? Number(target.zIndex || 1) + 1 : Math.max(0, Number(target.zIndex || 1) - 1);
    updateElement(elId, { zIndex: nextZ });
  };

  // Canvas Drag & 8-Handle Resize with accurate scale factor measurement
  const getActualScale = () => {
    if (!stageElRef.current) return 1;
    const rect = stageElRef.current.getBoundingClientRect();
    return rect.width > 0 ? rect.width / SLIDE_WIDTH : 1;
  };

  const handleStartDragElement = (e, el) => {
    if (!canEdit) return;
    setHistoryPast(hp => [...hp.slice(-29), slides]);
    setHistoryFuture([]);
    interactionRef.current = {
      mode: 'drag',
      elId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      scale: getActualScale(),
      origX: Number(el.x || 0),
      origY: Number(el.y || 0),
      origW: Number(el.w || 200),
      origH: Number(el.h || 60)
    };
  };

  const handleStartResizeElement = (e, el, handle) => {
    if (!canEdit) return;
    setHistoryPast(hp => [...hp.slice(-29), slides]);
    setHistoryFuture([]);
    interactionRef.current = {
      mode: 'resize',
      handle,
      elId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      scale: getActualScale(),
      origX: Number(el.x || 0),
      origY: Number(el.y || 0),
      origW: Number(el.w || 200),
      origH: Number(el.h || 60)
    };
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleMouseMove = (e) => {
      const act = interactionRef.current;
      if (!act) return;
      const dx = (e.clientX - act.startClientX) / act.scale;
      const dy = (e.clientY - act.startClientY) / act.scale;

      if (act.mode === 'drag') {
        const nextX = Math.max(-act.origW + 40, Math.min(SLIDE_WIDTH - 40, Math.round(act.origX + dx)));
        const nextY = Math.max(-act.origH + 20, Math.min(SLIDE_HEIGHT - 20, Math.round(act.origY + dy)));
        updateElement(act.elId, { x: nextX, y: nextY }, false);
      } else if (act.mode === 'resize') {
        let nx = act.origX;
        let ny = act.origY;
        let nw = act.origW;
        let nh = act.origH;
        const h = act.handle;
        if (h.includes('e')) nw = Math.max(36, Math.round(act.origW + dx));
        if (h.includes('s')) nh = Math.max(20, Math.round(act.origH + dy));
        if (h.includes('w')) {
          const proposedW = Math.max(36, Math.round(act.origW - dx));
          nx = act.origX + (act.origW - proposedW);
          nw = proposedW;
        }
        if (h.includes('n')) {
          const proposedH = Math.max(20, Math.round(act.origH - dy));
          ny = act.origY + (act.origH - proposedH);
          nh = proposedH;
        }
        updateElement(act.elId, { x: nx, y: ny, w: nw, h: nh }, false);
      }
    };

    const handleMouseUp = () => {
      if (interactionRef.current) {
        interactionRef.current = null;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isOpen, activeSlideIdx, canEdit]);

  // Global keyboard shortcuts inside Editor (Undo/Redo/Save/Delete)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        performSave();
        return;
      }
      if (isTyping) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElId && canEdit) {
        e.preventDefault();
        deleteElement(selectedElId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedElId, canEdit, performSave, handleUndo, handleRedo, deleteElement]);

  if (!isOpen || !presentation) return null;

  const liveDeckSnapshot = {
    ...presentation,
    title,
    description,
    period_id: periodId ? Number(periodId) : null,
    slides,
    slides_count: slides.length
  };

  const menuBtnStyle = {
    padding: '7px 11px',
    borderRadius: '8px',
    border: '1px solid #E1E6F2',
    backgroundColor: '#ffffff',
    color: '#14245C',
    fontSize: '12px',
    fontWeight: '700',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    cursor: 'pointer'
  };

  const content = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100000,
        backgroundColor: '#E8EDF6',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}
      onClick={() => setOpenInsertMenu(null)}
    >
      {/* Hidden multi-file upload handler for Insert Images */}
      <input
        ref={imageUploadInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={async (e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (!files.length) return;
          const uploaded = await handleUploadMediaFiles(files);
          if (!uploaded.length) return;

          if (pendingUploadTargetElRef.current) {
            updateElement(pendingUploadTargetElRef.current, { url: uploaded[0].url });
            pendingUploadTargetElRef.current = null;
            return;
          }

          if (uploaded.length === 1) {
            insertElement('image', { url: uploaded[0].url, caption: (uploaded[0].file_name || '').replace(/\.[^/.]+$/, '') });
          } else {
            insertElement('gallery', {
              columns: Math.min(3, uploaded.length),
              images: uploaded.map(u => ({ id: uid('gi'), url: u.url, caption: (u.file_name || '').replace(/\.[^/.]+$/, '') }))
            });
          }
        }}
      />

      {/* ============================================================ */}
      {/* TOP BAR: DECK IDENTITY + INSERT TOOLBAR + SAVE + PRESENT     */}
      {/* ============================================================ */}
      <header style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        padding: '10px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.2)',
        zIndex: 20
      }}>
        {/* Row 1: Identity, Save Status & Export/Share/Present */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={async () => {
                if (canEdit && saveState === 'dirty') {
                  await performSave();
                }
                onClose && onClose();
              }}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <ArrowLeft size={14} />
              <span>Dashboard</span>
            </button>

            <input
              type="text"
              disabled={!canEdit}
              value={title}
              onChange={(e) => { setTitle(e.target.value); setSaveState('dirty'); }}
              placeholder="Presentation Title"
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.22)',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#ffffff',
                fontSize: '15px',
                fontWeight: '800',
                minWidth: '220px',
                outline: 'none'
              }}
            />

            <select
              disabled={!canEdit}
              value={periodId}
              onChange={(e) => { setPeriodId(e.target.value); setSaveState('dirty'); }}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.2)',
                backgroundColor: '#1E3A8A',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700'
              }}
            >
              <option value="">All Months (General Deck)</option>
              {periods.map(p => (
                <option key={p.id} value={p.id}>{p.period_label}</option>
              ))}
            </select>

            {/* Save status pill */}
            <span style={{
              fontSize: '11.5px',
              fontWeight: '700',
              padding: '4px 10px',
              borderRadius: '9999px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              backgroundColor: saveState === 'error' ? '#FEE2E2' : (saveState === 'saving' ? '#FEF3C7' : (saveState === 'dirty' ? '#DBEAFE' : 'rgba(24, 160, 88, 0.22)')),
              color: saveState === 'error' ? '#991B1B' : (saveState === 'saving' ? '#92400E' : (saveState === 'dirty' ? '#1E40AF' : '#A7F3D0'))
            }}>
              {saveState === 'saving' || uploadingMedia ? <RefreshCw size={12} className="spin" /> : (saveState === 'error' ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />)}
              <span>
                {uploadingMedia ? 'Uploading media...' : (saveState === 'saving' ? 'Saving...' : (saveState === 'dirty' ? 'Unsaved changes' : (saveState === 'error' ? 'Save error' : 'Saved to DB')))}
              </span>
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {canEdit && (
              <button
                type="button"
                onClick={performSave}
                style={{
                  padding: '7px 13px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Save size={14} />
                <span>Save</span>
              </button>
            )}

            <a
              href={`${APP_BASE}/api/presentations/${presentation.id}/export/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <FileText size={14} />
              <span>PDF</span>
            </a>

            <a
              href={`${APP_BASE}/api/presentations/${presentation.id}/export/pptx`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Download size={14} />
              <span>PPTX</span>
            </a>

            <button
              type="button"
              onClick={() => onOpenShare && onOpenShare(liveDeckSnapshot)}
              style={{
                padding: '7px 13px',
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
              <Share2 size={14} />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                if (canEdit && saveState === 'dirty') {
                  await performSave();
                }
                onOpenSlideshow && onOpenSlideshow(liveDeckSnapshot, activeSlideIdx);
              }}
              style={{
                padding: '7px 18px',
                borderRadius: '8px',
                backgroundColor: '#F5A524',
                color: '#14245C',
                fontSize: '13px',
                fontWeight: '900',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(245, 165, 36, 0.35)'
              }}
            >
              <Play size={14} fill="#14245C" />
              <span>Present</span>
            </button>
          </div>
        </div>

        {/* Row 2: Insert Ribbon & View Controls */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: '#F8FAFC',
            borderRadius: '10px',
            padding: '6px 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', position: 'relative' }}>
            <button
              type="button"
              onClick={() => setLeftDrawerOpen(v => !v)}
              title="Toggle Slides Panel"
              style={menuBtnStyle}
            >
              <PanelLeft size={14} />
            </button>

            {canEdit && (
              <>
                <button
                  type="button"
                  disabled={historyPast.length === 0}
                  onClick={handleUndo}
                  title="Undo (Ctrl+Z)"
                  style={{ ...menuBtnStyle, opacity: historyPast.length === 0 ? 0.45 : 1 }}
                >
                  <Undo2 size={14} />
                </button>
                <button
                  type="button"
                  disabled={historyFuture.length === 0}
                  onClick={handleRedo}
                  title="Redo (Ctrl+Y)"
                  style={{ ...menuBtnStyle, opacity: historyFuture.length === 0 ? 0.45 : 1 }}
                >
                  <Redo2 size={14} />
                </button>

                <span style={{ width: '1px', height: '22px', backgroundColor: '#CBD5E1', margin: '0 2px' }} />

                {/* Insert Text Dropdown */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setOpenInsertMenu(m => m === 'text' ? null : 'text')}
                    style={{ ...menuBtnStyle, backgroundColor: openInsertMenu === 'text' ? '#EEF2FF' : '#ffffff' }}
                  >
                    <Type size={14} color="#2F4BB8" />
                    <span>Text & Notes</span>
                  </button>
                  {openInsertMenu === 'text' && (
                    <div style={{
                      position: 'absolute',
                      top: '38px',
                      left: 0,
                      width: '200px',
                      backgroundColor: '#ffffff',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)',
                      padding: '6px',
                      zIndex: 50,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px'
                    }}>
                      {[
                        { variant: 'heading', label: 'Heading' },
                        { variant: 'subheading', label: 'Subheading' },
                        { variant: 'paragraph', label: 'Paragraph' },
                        { variant: 'bullets', label: 'Bullet Points' },
                        { variant: 'numbered', label: 'Numbered List' },
                        { variant: 'note', label: 'Text Note Card' }
                      ].map(opt => (
                        <button
                          key={opt.variant}
                          type="button"
                          onClick={() => insertElement('text', { variant: opt.variant })}
                          style={{
                            padding: '7px 10px',
                            borderRadius: '7px',
                            textAlign: 'left',
                            fontSize: '12px',
                            fontWeight: '700',
                            color: '#14245C',
                            backgroundColor: '#F8FAFC'
                          }}
                        >
                          + {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Insert Image (Upload direct!) */}
                <button
                  type="button"
                  onClick={() => {
                    pendingUploadTargetElRef.current = null;
                    imageUploadInputRef.current?.click();
                  }}
                  style={menuBtnStyle}
                  title="Upload one or multiple images directly onto the slide"
                >
                  <ImageIcon size={14} color="#0284C7" />
                  <span>Upload Image</span>
                </button>

                <button
                  type="button"
                  onClick={() => insertElement('gallery')}
                  style={menuBtnStyle}
                >
                  <LayoutGrid size={14} color="#7C3AED" />
                  <span>Gallery</span>
                </button>

                {/* Insert Link Dropdown */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setOpenInsertMenu(m => m === 'link' ? null : 'link')}
                    style={{ ...menuBtnStyle, backgroundColor: openInsertMenu === 'link' ? '#EEF2FF' : '#ffffff' }}
                  >
                    <Link2 size={14} color="#18A058" />
                    <span>Links</span>
                  </button>
                  {openInsertMenu === 'link' && (
                    <div style={{
                      position: 'absolute',
                      top: '38px',
                      left: 0,
                      width: '220px',
                      backgroundColor: '#ffffff',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)',
                      padding: '6px',
                      zIndex: 50,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px'
                    }}>
                      <button
                        type="button"
                        onClick={() => insertElement('link', { styleVariant: 'button', linkKind: 'external', label: 'Visit Resource Link ↗' })}
                        style={{ padding: '7px 10px', borderRadius: '7px', textAlign: 'left', fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#F8FAFC' }}
                      >
                        + Button with External URL
                      </button>
                      <button
                        type="button"
                        onClick={() => insertElement('link', { styleVariant: 'text', linkKind: 'external', label: 'Clickable Reference Website →' })}
                        style={{ padding: '7px 10px', borderRadius: '7px', textAlign: 'left', fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#F8FAFC' }}
                      >
                        + Clickable Text Link
                      </button>
                      <button
                        type="button"
                        onClick={() => insertElement('link', { styleVariant: 'card', linkKind: 'external', label: 'External Portal Resource' })}
                        style={{ padding: '7px 10px', borderRadius: '7px', textAlign: 'left', fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#F8FAFC' }}
                      >
                        + Website Preview Card
                      </button>
                      <button
                        type="button"
                        onClick={() => insertElement('link', { styleVariant: 'button', linkKind: 'internal', internalTarget: 'dashboard/food', label: 'Open Food Dashboard', openInNewTab: false, bgColor: '#14245C', textColor: '#ffffff' })}
                        style={{ padding: '7px 10px', borderRadius: '7px', textAlign: 'left', fontSize: '12px', fontWeight: '700', color: '#2F4BB8', backgroundColor: '#EEF2FF' }}
                      >
                        + Internal App Page Link
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => insertElement('table')}
                  style={menuBtnStyle}
                >
                  <Table size={14} color="#EA580C" />
                  <span>Table</span>
                </button>

                {/* Insert Shape Dropdown */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setOpenInsertMenu(m => m === 'shape' ? null : 'shape')}
                    style={{ ...menuBtnStyle, backgroundColor: openInsertMenu === 'shape' ? '#EEF2FF' : '#ffffff' }}
                  >
                    <Shapes size={14} color="#D6455D" />
                    <span>Shape</span>
                  </button>
                  {openInsertMenu === 'shape' && (
                    <div style={{
                      position: 'absolute',
                      top: '38px',
                      left: 0,
                      width: '185px',
                      backgroundColor: '#ffffff',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)',
                      padding: '6px',
                      zIndex: 50,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px'
                    }}>
                      {[
                        { shapeKind: 'rounded', label: 'Rounded Card' },
                        { shapeKind: 'rect', label: 'Rectangle' },
                        { shapeKind: 'circle', label: 'Circle / Badge' },
                        { shapeKind: 'pill', label: 'Pill Tag' },
                        { shapeKind: 'line', label: 'Accent Line' }
                      ].map(opt => (
                        <button
                          key={opt.shapeKind}
                          type="button"
                          onClick={() => insertElement('shape', {
                            shapeKind: opt.shapeKind,
                            ...(opt.shapeKind === 'line' ? { w: 260, h: 12, text: '', borderWidth: 0, bgColor: '#F5A524' } : {})
                          })}
                          style={{ padding: '7px 10px', borderRadius: '7px', textAlign: 'left', fontSize: '12px', fontWeight: '700', color: '#14245C', backgroundColor: '#F8FAFC' }}
                        >
                          + {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => insertElement('icon')}
                  style={menuBtnStyle}
                >
                  <Sparkles size={14} color="#F59E0B" />
                  <span>Icon</span>
                </button>

                <button
                  type="button"
                  onClick={() => insertElement('video')}
                  style={menuBtnStyle}
                >
                  <Film size={14} color="#0F172A" />
                  <span>Video</span>
                </button>
              </>
            )}
          </div>

          {/* Right Zoom & Panel Toggles */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', backgroundColor: '#ffffff', padding: '2px 6px', borderRadius: '8px', border: '1px solid #E1E6F2' }}>
              <button
                type="button"
                onClick={() => setStageZoom(z => Math.max(0.5, Number(((z || 0.85) - 0.1).toFixed(2))))}
                style={{ padding: '4px', color: '#475569' }}
                title="Zoom Out"
              >
                <ZoomOut size={13} />
              </button>
              <button
                type="button"
                onClick={() => setStageZoom(null)}
                style={{ fontSize: '11px', fontWeight: '800', color: '#14245C', padding: '2px 6px' }}
                title="Fit Slide to Screen"
              >
                {stageZoom ? `${Math.round(stageZoom * 100)}%` : 'Fit'}
              </button>
              <button
                type="button"
                onClick={() => setStageZoom(z => Math.min(1.4, Number(((z || 0.85) + 0.1).toFixed(2))))}
                style={{ padding: '4px', color: '#475569' }}
                title="Zoom In"
              >
                <ZoomIn size={13} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setRightDrawerOpen(v => !v)}
              title="Toggle Properties Panel"
              style={menuBtnStyle}
            >
              <PanelRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div style={{ padding: '8px 16px', backgroundColor: '#FEF2F2', color: '#991B1B', borderBottom: '1px solid #FECACA', fontSize: '12px', fontWeight: '700', display: 'flex', justifyContent: 'space-between' }}>
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} style={{ color: '#991B1B', fontWeight: '800' }}>Dismiss</button>
        </div>
      )}

      {/* ============================================================ */}
      {/* 3-COLUMN STUDIO BODY                                         */}
      {/* ============================================================ */}
      <div className="pres-editor-body" style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        {leftDrawerOpen && (
          <SlideThumbnailStrip
            slides={slides}
            activeIndex={activeSlideIdx}
            onSelectSlide={(idx) => {
              setActiveSlideIdx(idx);
              setSelectedElId(null);
            }}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onReorderSlides={handleReorderSlides}
            canEdit={canEdit}
          />
        )}

        {/* Center Canvas Stage + Speaker Notes Drawer */}
        <main style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#E8EDF6',
          overflow: 'hidden'
        }}>
          {/* Stage Area */}
          <div className="pres-editor-stage" style={{
            flex: 1,
            minHeight: 0,
            padding: '22px 26px',
            overflow: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ScaledSlideCanvas
              slide={currentSlide}
              editable={canEdit}
              selectedElementId={selectedElId}
              onSelectElement={setSelectedElId}
              onClearSelection={() => setSelectedElId(null)}
              onStartDragElement={handleStartDragElement}
              onStartResizeElement={handleStartResizeElement}
              onChangeElement={(elId, patch) => updateElement(elId, patch)}
              onRequestUploadForElement={(elId) => {
                pendingUploadTargetElRef.current = elId;
                imageUploadInputRef.current?.click();
              }}
              onNavigateInternal={onNavigateInternal}
              stageZoom={stageZoom}
              fitMode="contain"
              onStageRef={(el) => { stageElRef.current = el; }}
            />
          </div>

          {/* Collapsible Private Speaker Notes Drawer (Presenter Only) */}
          {canEdit && (
            <div style={{
              backgroundColor: '#ffffff',
              borderTop: '1px solid #CBD5E1',
              flexShrink: 0
            }}>
              <button
                type="button"
                onClick={() => setNotesOpen(v => !v)}
                style={{
                  width: '100%',
                  padding: '6px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#F8FAFC',
                  borderBottom: notesOpen ? '1px solid #E1E6F2' : 'none',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  color: '#14245C'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <StickyNote size={13} color="#F59E0B" />
                  <span>Speaker Notes (Private to Presenter Only)</span>
                </span>
                {notesOpen ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
              {notesOpen && (
                <div style={{ padding: '8px 14px' }}>
                  <textarea
                    rows={2}
                    placeholder="Add private presenter talking points, metrics notes, or Q&A reminders for this slide..."
                    value={currentSlide?.speaker_notes || ''}
                    onChange={(e) => updateCurrentSlide({ speaker_notes: e.target.value })}
                    style={{
                      width: '100%',
                      border: '1px solid #E1E6F2',
                      borderRadius: '8px',
                      padding: '6px 10px',
                      fontSize: '12px',
                      color: '#334155',
                      resize: 'none',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </main>

        {rightDrawerOpen && (
          <SlidePropertiesPanel
            slide={currentSlide}
            selectedElement={selectedElement}
            onUpdateSlide={updateCurrentSlide}
            onApplyTemplateToSlide={applyTemplateToSlide}
            onUpdateElement={(elId, patch) => updateElement(elId, patch)}
            onDeleteElement={deleteElement}
            onDuplicateElement={duplicateElement}
            onLayerElement={layerElement}
            onUploadMediaFiles={handleUploadMediaFiles}
            canEdit={canEdit}
          />
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
