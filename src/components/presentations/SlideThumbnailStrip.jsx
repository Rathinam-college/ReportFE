import React, { useState } from 'react';
import { Plus, Copy, Trash2, ArrowUp, ArrowDown, LayoutTemplate } from 'lucide-react';
import ScaledSlideCanvas from './ScaledSlideCanvas';
import { SLIDE_TEMPLATES } from './presentationTemplates';

export default function SlideThumbnailStrip({
  slides = [],
  activeIndex = 0,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onReorderSlides,
  canEdit = true
}) {
  const [showTemplates, setShowTemplates] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  return (
    <aside className="pres-editor-strip" style={{
      width: '220px',
      minWidth: '200px',
      backgroundColor: '#F8FAFC',
      borderRight: '1px solid #E1E6F2',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      position: 'relative',
      flexShrink: 0
    }}>
      {/* Top Action Header */}
      <div style={{
        padding: '12px',
        borderBottom: '1px solid #E1E6F2',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        backgroundColor: '#ffffff'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#14245C', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            Slides ({slides.length})
          </span>
        </div>

        {canEdit && (
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => onAddSlide && onAddSlide('blank')}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: '8px',
                backgroundColor: '#14245C',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px'
              }}
            >
              <Plus size={14} />
              <span>Add Slide</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTemplates(v => !v)}
              title="Add slide from template"
              style={{
                padding: '7px 9px',
                borderRadius: '8px',
                backgroundColor: showTemplates ? '#EEF2FF' : '#F1F5F9',
                color: '#2F4BB8',
                border: '1px solid #D5DCEE',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <LayoutTemplate size={14} />
            </button>
          </div>
        )}

        {/* Template Quick Picker */}
        {canEdit && showTemplates && (
          <div style={{
            position: 'absolute',
            top: '86px',
            left: '12px',
            right: '12px',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #CBD5E1',
            boxShadow: '0 16px 36px rgba(15, 23, 42, 0.2)',
            padding: '8px',
            zIndex: 40,
            maxHeight: '340px',
            overflowY: 'auto'
          }}>
            <div style={{ fontSize: '11px', fontWeight: '800', color: '#64748b', padding: '4px 6px 6px', textTransform: 'uppercase' }}>
              Insert Slide Template
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {SLIDE_TEMPLATES.map(tpl => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => {
                    onAddSlide && onAddSlide(tpl.key);
                    setShowTemplates(false);
                  }}
                  style={{
                    padding: '7px 9px',
                    borderRadius: '8px',
                    textAlign: 'left',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E1E6F2',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>{tpl.name}</div>
                  <div style={{ fontSize: '10.5px', color: '#64748b' }}>{tpl.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Thumbnail Strip */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}>
        {slides.map((sl, idx) => {
          const isActive = idx === activeIndex;
          const isDropTarget = overIdx === idx && dragIdx !== null && dragIdx !== idx;
          return (
            <div
              key={sl.id || `sl-${idx}`}
              draggable={canEdit}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIdx !== null && dragIdx !== idx && onReorderSlides) {
                  onReorderSlides(dragIdx, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              onClick={() => onSelectSlide && onSelectSlide(idx)}
              style={{
                borderRadius: '10px',
                padding: '7px',
                backgroundColor: isActive ? '#EEF2FF' : '#ffffff',
                border: isDropTarget
                  ? '2px dashed #F5A524'
                  : (isActive ? '2px solid #2F4BB8' : '1px solid #E1E6F2'),
                boxShadow: isActive ? '0 4px 12px rgba(47, 75, 184, 0.14)' : '0 1px 3px rgba(15, 23, 42, 0.04)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: '800',
                  padding: '1px 7px',
                  borderRadius: '9999px',
                  backgroundColor: isActive ? '#2F4BB8' : '#E2E8F0',
                  color: isActive ? '#ffffff' : '#475569'
                }}>
                  {idx + 1}
                </span>
                <span style={{
                  flex: 1,
                  fontSize: '10.5px',
                  fontWeight: '700',
                  color: '#334155',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {sl.title || `Slide ${idx + 1}`}
                </span>
                {canEdit && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }} onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderSlides && onReorderSlides(idx, idx - 1)}
                      title="Move Up"
                      style={{ padding: '2px', color: idx === 0 ? '#CBD5E1' : '#64748b' }}
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => onReorderSlides && onReorderSlides(idx, idx + 1)}
                      title="Move Down"
                      style={{ padding: '2px', color: idx === slides.length - 1 ? '#CBD5E1' : '#64748b' }}
                    >
                      <ArrowDown size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSlide && onDuplicateSlide(idx)}
                      title="Duplicate Slide"
                      style={{ padding: '2px', color: '#475569' }}
                    >
                      <Copy size={11} />
                    </button>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSlide && onDeleteSlide(idx)}
                        title="Delete Slide"
                        style={{ padding: '2px', color: '#DC2626' }}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: '6px', overflow: 'hidden', pointerEvents: 'none' }}>
                <ScaledSlideCanvas slide={sl} fitMode="width" shadow={false} borderRadius={6} />
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
