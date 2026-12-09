import React, { useEffect, useRef, useState } from 'react';
import { SLIDE_WIDTH, SLIDE_HEIGHT, resolveMediaUrl } from './presentationTemplates';
import SlideCanvasElement from './SlideCanvasElement';

/**
 * Proportionally scales a canonical 960x540 (16:9) slide inside any container
 * (thumbnail cards, editor stage, or full-screen slideshow viewport).
 */
export default function ScaledSlideCanvas({
  slide,
  editable = false,
  selectedElementId = null,
  onSelectElement,
  onClearSelection,
  onStartDragElement,
  onStartResizeElement,
  onChangeElement,
  onRequestUploadForElement,
  onNavigateInternal,
  stageZoom = null,
  fitMode = 'contain', // 'contain' | 'width'
  shadow = true,
  borderRadius = 10,
  onStageRef = null
}) {
  const hostRef = useRef(null);
  const [size, setSize] = useState({ width: 320, height: 180 });

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  let scale = size.width / SLIDE_WIDTH;
  if (stageZoom !== null && stageZoom > 0) {
    scale = stageZoom;
  } else if (fitMode === 'contain' && size.height > 0) {
    scale = Math.min(size.width / SLIDE_WIDTH, size.height / SLIDE_HEIGHT);
  }
  scale = Math.max(0.05, scale);

  const bg = slide?.background || {};
  const bgImg = bg.imageUrl ? resolveMediaUrl(bg.imageUrl) : '';
  const backgroundCss = bgImg
    ? `url("${bgImg}") center / cover no-repeat, ${bg.color || '#ffffff'}`
    : (bg.type === 'gradient' && bg.gradient ? bg.gradient : (bg.color || '#ffffff'));

  const sortedElements = [...(slide?.elements || [])].sort(
    (a, b) => Number(a.zIndex || 1) - Number(b.zIndex || 1)
  );

  const scaledW = Math.round(SLIDE_WIDTH * scale);
  const scaledH = Math.round(SLIDE_HEIGHT * scale);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        height: fitMode === 'width' ? `${scaledH}px` : '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          borderRadius: `${borderRadius}px`,
          overflow: 'hidden',
          boxShadow: shadow ? '0 14px 36px rgba(15, 23, 42, 0.22)' : 'none',
          border: shadow ? '1px solid rgba(203, 213, 225, 0.45)' : 'none',
          position: 'relative',
          flexShrink: 0
        }}
      >
        <div
          ref={onStageRef}
          onMouseDown={() => {
            if (editable && onClearSelection) onClearSelection();
          }}
          style={{
            width: `${SLIDE_WIDTH}px`,
            height: `${SLIDE_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            position: 'relative',
            background: backgroundCss,
            overflow: 'hidden'
          }}
        >
          {sortedElements.map((el) => (
            <SlideCanvasElement
              key={el.id}
              element={el}
              editable={editable}
              isSelected={editable && selectedElementId === el.id}
              onSelect={onSelectElement}
              onStartDrag={onStartDragElement}
              onStartResize={onStartResizeElement}
              onChangeElement={onChangeElement}
              onRequestUploadForElement={onRequestUploadForElement}
              onNavigateInternal={onNavigateInternal}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
