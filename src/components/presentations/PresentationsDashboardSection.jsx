import React, { useState, useEffect, useCallback } from 'react';
import {
  Presentation, Plus, Play, Eye, Edit2, Copy, Trash2, Share2,
  Download, FileText, Search, RefreshCw, Calendar, User, Clock,
  ChevronLeft, ChevronRight, Layers, Sparkles, Maximize2
} from 'lucide-react';
import ScaledSlideCanvas from './ScaledSlideCanvas';
import PresentationEditorModal from './PresentationEditorModal';
import PresentationSlideshowModal from './PresentationSlideshowModal';
import PresentationShareModal from './PresentationShareModal';
import { createSlideFromTemplate, SLIDE_TEMPLATES } from './presentationTemplates';
import { APP_BASE } from '../../utils/api';

const formatShortDate = (iso) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '—';
  }
};

export default function PresentationsDashboardSection({
  module = 'food',
  mode = 'entry', // 'entry' | 'dashboard'
  periodId = null,
  periods = [],
  currentUser = null,
  onNavigateInternal = null,
  launchLatestSignal = 0
}) {
  const [presentations, setPresentations] = useState([]);
  const [canCreate, setCanCreate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPeriod, setFilterPeriod] = useState('all');

  // Active modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    period_id: periodId && periodId !== 'all' ? String(periodId) : '',
    starter_template: 'title',
    default_slide_duration: 5
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editorPresentation, setEditorPresentation] = useState(null);
  const [slideshowPresentation, setSlideshowPresentation] = useState(null);
  const [slideshowStartIdx, setSlideshowStartIdx] = useState(0);
  const [sharePresentation, setSharePresentation] = useState(null);

  // Dashboard embedded mini-player state
  const [featuredDeck, setFeaturedDeck] = useState(null);
  const [featuredSlideIdx, setFeaturedSlideIdx] = useState(0);

  const [toastMsg, setToastMsg] = useState(null);

  const notify = (type, text) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchPresentations = useCallback(async () => {
    try {
      setLoading(true);
      const effectivePeriod = filterPeriod !== 'all'
        ? filterPeriod
        : (mode === 'dashboard' && periodId && periodId !== 'all' ? String(periodId) : 'all');
      const qs = new URLSearchParams({ module, search: searchQuery.trim() });
      if (effectivePeriod && effectivePeriod !== 'all') qs.set('period_id', effectivePeriod);
      const res = await fetch(`/api/presentations?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const list = data.presentations || [];
        setPresentations(list);
        setCanCreate(Boolean(data.can_create));
        if (mode === 'dashboard' && list.length > 0) {
          const firstId = list[0].id;
          if (!featuredDeck || !list.some(p => p.id === featuredDeck.id)) {
            const fullRes = await fetch(`/api/presentations/${firstId}`);
            if (fullRes.ok) {
              const fd = await fullRes.json();
              setFeaturedDeck(fd.presentation || null);
              setFeaturedSlideIdx(0);
            }
          }
        } else if (list.length === 0) {
          setFeaturedDeck(null);
        }
      }
    } catch (err) {
      console.warn('[Presentations] fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [module, searchQuery, filterPeriod, mode, periodId]);

  useEffect(() => {
    fetchPresentations();
  }, [fetchPresentations]);

  useEffect(() => {
    if (!launchLatestSignal || mode !== 'dashboard') return;
    if (featuredDeck) {
      setSlideshowStartIdx(0);
      setSlideshowPresentation(featuredDeck);
    } else if (presentations.length > 0) {
      loadFullPresentation(presentations[0].id)
        .then(full => {
          setSlideshowStartIdx(0);
          setSlideshowPresentation(full);
        })
        .catch(() => {});
    } else {
      document.getElementById('food-presentations-section')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [launchLatestSignal]);

  const loadFullPresentation = async (presId) => {
    const res = await fetch(`/api/presentations/${presId}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Could not load presentation');
    }
    const data = await res.json();
    return data.presentation;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      setCreateError('Please enter a presentation name');
      return;
    }
    try {
      setCreating(true);
      setCreateError('');
      const tpl = createForm.starter_template || 'title';
      const initialSlide = createSlideFromTemplate(tpl, createForm.title.trim(), 0);
      const res = await fetch('/api/presentations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module,
          period_id: createForm.period_id ? Number(createForm.period_id) : null,
          title: createForm.title.trim(),
          description: createForm.description.trim(),
          default_slide_duration: Number(createForm.default_slide_duration || 5),
          slides: [initialSlide]
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to create presentation');
      }
      const data = await res.json();
      setShowCreateModal(false);
      setCreateForm({
        title: '',
        description: '',
        period_id: periodId && periodId !== 'all' ? String(periodId) : '',
        starter_template: 'title',
        default_slide_duration: 5
      });
      await fetchPresentations();
      if (data.presentation) {
        setEditorPresentation(data.presentation);
      }
    } catch (err) {
      setCreateError(err.message || 'Creation failed');
    } finally {
      setCreating(false);
    }
  };

  const handleOpenEditor = async (pres) => {
    try {
      const full = await loadFullPresentation(pres.id);
      setEditorPresentation(full);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleOpenSlideshow = async (pres, startIdx = 0) => {
    try {
      const full = pres.slides ? pres : await loadFullPresentation(pres.id);
      setSlideshowStartIdx(startIdx);
      setSlideshowPresentation(full);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDuplicate = async (pres) => {
    try {
      const res = await fetch(`/api/presentations/${pres.id}/duplicate`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Duplicate failed');
      }
      notify('success', `Duplicated "${pres.title}"`);
      await fetchPresentations();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDelete = async (pres) => {
    if (!window.confirm(`Delete presentation "${pres.title}" permanently?`)) return;
    try {
      const res = await fetch(`/api/presentations/${pres.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Delete failed');
      }
      notify('success', `Deleted "${pres.title}"`);
      if (featuredDeck?.id === pres.id) setFeaturedDeck(null);
      await fetchPresentations();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const selectFeaturedDeck = async (pres) => {
    try {
      const full = await loadFullPresentation(pres.id);
      setFeaturedDeck(full);
      setFeaturedSlideIdx(0);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const featuredSlides = featuredDeck?.slides || [];
  const activeFeaturedSlide = featuredSlides[featuredSlideIdx] || featuredSlides[0];

  return (
    <section
      id="food-presentations-section"
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '18px',
        padding: '24px 26px',
        border: '1px solid #E1E6F2',
        boxShadow: '0 4px 16px rgba(20, 36, 92, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}
    >
      {/* Header Bar */}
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
            boxShadow: '0 4px 12px rgba(20, 36, 92, 0.2)'
          }}>
            <Presentation size={21} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#14245C' }}>
                {mode === 'dashboard' ? 'Food Operations Slideshow & Presentations' : 'Food Presentation Studio (PPT Builder)'}
              </h2>
              <span style={{
                fontSize: '11px',
                fontWeight: '800',
                padding: '2px 9px',
                borderRadius: '9999px',
                backgroundColor: '#EEF2FF',
                color: '#2F4BB8'
              }}>
                {presentations.length} {presentations.length === 1 ? 'Deck' : 'Decks'}
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
              {mode === 'dashboard'
                ? 'Interactive slideshow decks synced from Food Data Entry — present full-screen, export PDF/PPTX, or share links'
                : 'Create PowerPoint-style slide decks with text, cropped photos, galleries, tables, videos & clickable links'}
            </p>
          </div>
        </div>

        {/* Search, Month Filter & New Presentation Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: '10px', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search presentations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 12px 7px 32px',
                borderRadius: '10px',
                border: '1px solid #D5DCEE',
                backgroundColor: '#F8FAFC',
                fontSize: '12.5px',
                fontWeight: '600',
                color: '#14245C',
                width: '190px',
                outline: 'none'
              }}
            />
          </div>

          <select
            value={filterPeriod}
            onChange={(e) => setFilterPeriod(e.target.value)}
            style={{
              padding: '7px 10px',
              borderRadius: '10px',
              border: '1px solid #D5DCEE',
              backgroundColor: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              color: '#14245C'
            }}
          >
            <option value="all">All Months</option>
            {periods.map(p => (
              <option key={p.id} value={p.id}>{p.period_label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchPresentations}
            disabled={loading}
            style={{
              padding: '7px 10px',
              borderRadius: '10px',
              border: '1px solid #D5DCEE',
              backgroundColor: '#F8FAFC',
              color: '#475569',
              fontSize: '12px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                backgroundColor: '#F5A524',
                color: '#14245C',
                fontSize: '12.5px',
                fontWeight: '900',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(245, 165, 36, 0.28)'
              }}
            >
              <Plus size={15} />
              <span>Create New Presentation</span>
            </button>
          )}
        </div>
      </div>

      {toastMsg && (
        <div style={{
          padding: '9px 14px',
          borderRadius: '10px',
          backgroundColor: toastMsg.type === 'error' ? '#FEF2F2' : '#E4F6EC',
          color: toastMsg.type === 'error' ? '#991B1B' : '#0F6B3A',
          fontSize: '12.5px',
          fontWeight: '700'
        }}>
          {toastMsg.text}
        </div>
      )}

      {/* DASHBOARD MODE: FEATURED LIVE SLIDESHOW PLAYER */}
      {mode === 'dashboard' && featuredDeck && (
        <div style={{
          backgroundColor: '#0F172A',
          borderRadius: '16px',
          padding: '18px',
          color: '#ffffff',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '20px',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ aspectRatio: '16 / 9', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#1E293B', position: 'relative' }}>
              <ScaledSlideCanvas
                slide={activeFeaturedSlide}
                editable={false}
                fitMode="contain"
                borderRadius={10}
                onNavigateInternal={onNavigateInternal}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  disabled={featuredSlides.length <= 1}
                  onClick={() => setFeaturedSlideIdx(i => (i - 1 >= 0 ? i - 1 : featuredSlides.length - 1))}
                  style={{ padding: '5px 10px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontSize: '12px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span style={{ fontSize: '12px', fontWeight: '800', color: '#F5A524', padding: '0 6px' }}>
                  Slide {featuredSlideIdx + 1} / {Math.max(1, featuredSlides.length)}
                </span>
                <button
                  type="button"
                  disabled={featuredSlides.length <= 1}
                  onClick={() => setFeaturedSlideIdx(i => (i + 1 < featuredSlides.length ? i + 1 : 0))}
                  style={{ padding: '5px 10px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontSize: '12px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleOpenSlideshow(featuredDeck, featuredSlideIdx)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#F5A524',
                  color: '#14245C',
                  fontSize: '12px',
                  fontWeight: '900',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Maximize2 size={13} />
                <span>Full-Screen Slideshow</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '9999px', backgroundColor: 'rgba(245, 165, 36, 0.16)', color: '#F5A524', fontSize: '11px', fontWeight: '800', width: 'fit-content' }}>
              <Sparkles size={12} />
              <span>FEATURED FOOD SLIDESHOW</span>
            </div>
            <h3 style={{ margin: 0, fontSize: '22px', fontWeight: '800', color: '#ffffff' }}>
              {featuredDeck.title}
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#CBD5E1', lineHeight: 1.5 }}>
              {featuredDeck.description || 'Food operations management presentation ready for executive review.'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11.5px', color: '#94A3B8' }}>
              <span>Created by: <strong style={{ color: '#ffffff' }}>{featuredDeck.created_by_name}</strong></span>
              <span>Slides: <strong style={{ color: '#ffffff' }}>{featuredSlides.length}</strong></span>
              <span>Updated: <strong style={{ color: '#ffffff' }}>{formatShortDate(featuredDeck.updated_at)}</strong></span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => handleOpenSlideshow(featuredDeck, 0)}
                style={{
                  padding: '9px 18px',
                  borderRadius: '10px',
                  backgroundColor: '#F5A524',
                  color: '#14245C',
                  fontSize: '13px',
                  fontWeight: '900',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Play size={14} fill="#14245C" />
                <span>Present Now</span>
              </button>
              <a
                href={`${APP_BASE}/api/presentations/${featuredDeck.id}/export/pdf`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ padding: '9px 14px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontSize: '12.5px', fontWeight: '700', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <FileText size={14} /> PDF
              </a>
              <a
                href={`${APP_BASE}/api/presentations/${featuredDeck.id}/export/pptx`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ padding: '9px 14px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff', fontSize: '12.5px', fontWeight: '700', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Download size={14} /> PPTX
              </a>
              {(featuredDeck.user_permission === 'owner' || featuredDeck.user_permission === 'edit') && (
                <button
                  type="button"
                  onClick={() => setEditorPresentation(featuredDeck)}
                  style={{ padding: '9px 14px', borderRadius: '10px', backgroundColor: '#2F4BB8', color: '#ffffff', fontSize: '12.5px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Edit2 size={14} /> Edit Slides
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CARD / GRID DASHBOARD LIST */}
      {loading && presentations.length === 0 ? (
        <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '13px', fontWeight: '600' }}>
          Loading presentations...
        </div>
      ) : presentations.length === 0 ? (
        <div style={{
          padding: '38px 20px',
          textAlign: 'center',
          backgroundColor: '#F8FAFC',
          borderRadius: '14px',
          border: '1.5px dashed #CBD5E1'
        }}>
          <Presentation size={36} color="#94a3b8" style={{ margin: '0 auto 10px' }} />
          <h3 style={{ margin: '0 0 6px', fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>
            No Food Presentations Created Yet
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: '#64748b' }}>
            {canCreate
              ? 'Build a PowerPoint-style slideshow deck for Food Operations and present it directly on the dashboard.'
              : 'Presentations created on the Food Data Entry page will appear here for slideshow viewing.'}
          </p>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              style={{
                padding: '8px 18px',
                borderRadius: '10px',
                backgroundColor: '#14245C',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: '800',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Plus size={14} />
              <span>Create First Presentation</span>
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(305px, 1fr))', gap: '16px' }}>
          {presentations.map(pres => {
            const isEditable = pres.user_permission === 'owner' || pres.user_permission === 'edit';
            const isOwner = pres.user_permission === 'owner';
            const isFeatured = mode === 'dashboard' && featuredDeck?.id === pres.id;

            return (
              <div
                key={pres.id}
                onClick={() => { if (mode === 'dashboard') selectFeaturedDeck(pres); }}
                style={{
                  borderRadius: '14px',
                  border: isFeatured ? '2px solid #2F4BB8' : '1px solid #E1E6F2',
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: isFeatured ? '0 8px 24px rgba(47, 75, 184, 0.14)' : '0 2px 10px rgba(15, 23, 42, 0.04)',
                  cursor: mode === 'dashboard' ? 'pointer' : 'default'
                }}
              >
                {/* Live Slide 1 Thumbnail */}
                <div style={{ aspectRatio: '16 / 9', backgroundColor: '#EEF2FF', position: 'relative', overflow: 'hidden' }}>
                  <ScaledSlideCanvas
                    slide={pres.thumbnail_slide}
                    fitMode="width"
                    shadow={false}
                    borderRadius={0}
                  />
                  <div style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    padding: '3px 9px',
                    borderRadius: '9999px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    color: '#ffffff',
                    fontSize: '10.5px',
                    fontWeight: '800',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}>
                    <Layers size={11} color="#F5A524" />
                    <span>{pres.slides_count || 1} {(pres.slides_count || 1) === 1 ? 'Slide' : 'Slides'}</span>
                  </div>
                  <div style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    padding: '3px 8px',
                    borderRadius: '9999px',
                    backgroundColor: isEditable ? '#E4F6EC' : '#FFF8EA',
                    color: isEditable ? '#0F6B3A' : '#8A4A00',
                    fontSize: '10px',
                    fontWeight: '800'
                  }}>
                    {isOwner ? 'Owner' : (isEditable ? 'Can Edit' : 'View-only')}
                  </div>
                </div>

                {/* Metadata */}
                <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: '800', color: '#14245C', lineHeight: 1.3 }}>
                      {pres.title}
                    </h4>
                    {pres.period_label && (
                      <span style={{
                        padding: '2px 7px',
                        borderRadius: '6px',
                        backgroundColor: '#FEF3C7',
                        color: '#92400E',
                        fontSize: '10px',
                        fontWeight: '800',
                        whiteSpace: 'nowrap'
                      }}>
                        <Calendar size={10} style={{ verticalAlign: 'middle', marginRight: '3px' }} />
                        {pres.period_label}
                      </span>
                    )}
                  </div>

                  <p style={{
                    margin: 0,
                    fontSize: '12px',
                    color: '#64748b',
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}>
                    {pres.description || 'No description added.'}
                  </p>

                  <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', flexDirection: 'column', gap: '2px', marginTop: 'auto', paddingTop: '6px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <User size={11} /> Created by <strong style={{ color: '#334155' }}>{pres.created_by_name}</strong>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={11} /> Created {formatShortDate(pres.created_at)} • Modified {formatShortDate(pres.updated_at)}
                    </span>
                  </div>

                  {/* Card Actions */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '6px',
                      paddingTop: '10px',
                      borderTop: '1px solid #EDF0F8'
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenSlideshow(pres, 0)}
                      style={{
                        flex: 1,
                        minWidth: '88px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        backgroundColor: '#14245C',
                        color: '#F5A524',
                        fontSize: '11.5px',
                        fontWeight: '800',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px'
                      }}
                    >
                      <Play size={12} fill="#F5A524" />
                      <span>Present</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenSlideshow(pres, 0)}
                      title="Preview Presentation"
                      style={{
                        padding: '6px 9px',
                        borderRadius: '8px',
                        backgroundColor: '#EEF2FF',
                        color: '#2F4BB8',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Eye size={12} />
                      <span>Preview</span>
                    </button>

                    {isEditable && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditor(pres)}
                        title="Edit Presentation"
                        style={{
                          padding: '6px 9px',
                          borderRadius: '8px',
                          backgroundColor: '#F1F5F9',
                          color: '#14245C',
                          fontSize: '11.5px',
                          fontWeight: '700',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <Edit2 size={12} />
                        <span>Edit</span>
                      </button>
                    )}

                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => handleDuplicate(pres)}
                        title="Duplicate Presentation"
                        style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #E1E6F2', color: '#475569' }}
                      >
                        <Copy size={12} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSharePresentation(pres)}
                      title="Share & Permissions"
                      style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #E1E6F2', color: '#2F4BB8' }}
                    >
                      <Share2 size={12} />
                    </button>

                    <a
                      href={`${APP_BASE}/api/presentations/${pres.id}/export/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Export PDF"
                      style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #E1E6F2', color: '#DC2626', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <FileText size={12} />
                    </a>

                    <a
                      href={`${APP_BASE}/api/presentations/${pres.id}/export/pptx`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Export PPTX"
                      style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #E1E6F2', color: '#EA580C', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Download size={12} />
                    </a>

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDelete(pres)}
                        title="Delete Presentation"
                        style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #FECACA', color: '#DC2626' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE NEW PRESENTATION MODAL */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowCreateModal(false); }}
        >
          <form
            onSubmit={handleCreateSubmit}
            style={{
              width: '100%',
              maxWidth: '500px',
              backgroundColor: '#ffffff',
              borderRadius: '18px',
              boxShadow: '0 24px 54px rgba(15, 23, 42, 0.25)',
              overflow: 'hidden'
            }}
          >
            <div style={{ padding: '16px 20px', backgroundColor: '#14245C', color: '#ffffff' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>Create New Food Presentation</h3>
              <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#CBD5E1' }}>
                Set details and pick a starting layout to launch the PowerPoint Slide Studio
              </p>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {createError && (
                <div style={{ padding: '8px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '12px', fontWeight: '700' }}>
                  {createError}
                </div>
              )}
              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
                  Presentation Name *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. November Food Operations & Audit Deck"
                  style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '600', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  value={createForm.description}
                  onChange={(e) => setCreateForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Brief overview of metrics, photos, and highlights..."
                  style={{ width: '100%', padding: '8px 11px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
                    Linked Month
                  </label>
                  <select
                    value={createForm.period_id}
                    onChange={(e) => setCreateForm(f => ({ ...f, period_id: e.target.value }))}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }}
                  >
                    <option value="">All Months (General)</option>
                    {periods.map(p => (
                      <option key={p.id} value={p.id}>{p.period_label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>
                    Starter Slide Layout
                  </label>
                  <select
                    value={createForm.starter_template}
                    onChange={(e) => setCreateForm(f => ({ ...f, starter_template: e.target.value }))}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }}
                  >
                    {SLIDE_TEMPLATES.map(t => (
                      <option key={t.key} value={t.key}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ padding: '8px 16px', borderRadius: '9px', border: '1px solid #CBD5E1', color: '#475569', fontSize: '12.5px', fontWeight: '700' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  style={{ padding: '8px 18px', borderRadius: '9px', backgroundColor: '#14245C', color: '#F5A524', fontSize: '12.5px', fontWeight: '900' }}
                >
                  {creating ? 'Creating...' : 'Create & Open Studio'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* POWERPOINT-STYLE SLIDE EDITOR STUDIO */}
      {editorPresentation && (
        <PresentationEditorModal
          isOpen={Boolean(editorPresentation)}
          presentation={editorPresentation}
          periods={periods}
          onClose={() => {
            setEditorPresentation(null);
            fetchPresentations();
          }}
          onSaved={(saved) => {
            setEditorPresentation(saved);
            fetchPresentations();
          }}
          onOpenSlideshow={(liveDeck, startIdx) => {
            setSlideshowStartIdx(startIdx || 0);
            setSlideshowPresentation(liveDeck);
          }}
          onOpenShare={(deck) => setSharePresentation(deck)}
          onNavigateInternal={onNavigateInternal}
        />
      )}

      {/* FULL-SCREEN WEBSITE SLIDESHOW MODE */}
      {slideshowPresentation && (
        <PresentationSlideshowModal
          isOpen={Boolean(slideshowPresentation)}
          presentation={slideshowPresentation}
          initialSlideIndex={slideshowStartIdx}
          onClose={() => setSlideshowPresentation(null)}
          onEdit={(deck) => {
            setSlideshowPresentation(null);
            setEditorPresentation(deck);
          }}
          onOpenShare={(deck) => setSharePresentation(deck)}
          onNavigateInternal={onNavigateInternal}
        />
      )}

      {/* SHARE & PERMISSIONS MODAL */}
      {sharePresentation && (
        <PresentationShareModal
          isOpen={Boolean(sharePresentation)}
          presentation={sharePresentation}
          currentUser={currentUser}
          onClose={() => setSharePresentation(null)}
          onUpdated={fetchPresentations}
        />
      )}
    </section>
  );
}
