import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight,
  Image as ImageIcon, LoaderCircle, Maximize2, Trash2, UploadCloud,
  X, ZoomIn, ZoomOut
} from 'lucide-react';
import { getAttachmentViewUrl } from '../../utils/api';
import './FoodMonthlyImageSlider.css';

const IMAGE_TOPIC = 'Food Dashboard Images';
const IMAGE_FILE_PATTERN = /\.(png|jpe?g|webp|gif|bmp)$/i;
const AUTO_SCROLL_MS = 3800;

export default function FoodMonthlyImageSlider({
  mode = 'dashboard',
  periodId,
  periodLabel = '',
  periods = [],
  currentUser = null
}) {
  const [images, setImages] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [skipTransition, setSkipTransition] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 720px)').matches : false
  ));
  const [previewIndex, setPreviewIndex] = useState(null);
  const [previewZoomed, setPreviewZoomed] = useState(false);
  const [loadedPeriodKey, setLoadedPeriodKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(null);
  const fileInputRef = useRef(null);
  const isDashboard = mode === 'dashboard';
  const periodKey = periodId ? String(periodId) : '';
  const loading = loadedPeriodKey !== periodKey;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 720px)');
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const loadImages = useCallback(async () => {
    if (!periodId) {
      return;
    }

    try {
      const periodQuery = periodId === 'all' ? '' : `&period_id=${encodeURIComponent(periodId)}`;
      const response = await fetch(`/api/attachments?module=food${periodQuery}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Could not load monthly images');
      }

      const data = await response.json();
      setMessage(null);
      const monthlyImages = (data.attachments || []).filter(attachment =>
        attachment.file_type === 'image' &&
        !attachment.is_link &&
        attachment.topic === IMAGE_TOPIC
      );
      setImages(monthlyImages);
      setSkipTransition(true);
      setSlideIndex(0);
      setPreviewIndex(null);
      setPreviewZoomed(false);
    } catch (error) {
      console.error('[FoodMonthlyImageSlider] Failed to load images:', error);
      setMessage({ type: 'error', text: error.message || 'Could not load monthly images.' });
    } finally {
      setLoadedPeriodKey(periodKey);
    }
  }, [periodId, periodKey]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  useEffect(() => {
    if (!skipTransition) return undefined;
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setSkipTransition(false));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [skipTransition]);

  useEffect(() => {
    if (!isDashboard || images.length < 2 || isPaused || previewIndex !== null) return undefined;
    const timerId = window.setInterval(() => {
      setSlideIndex(prev => prev + 1);
    }, AUTO_SCROLL_MS);
    return () => window.clearInterval(timerId);
  }, [isDashboard, images.length, isPaused, previewIndex]);

  useEffect(() => {
    if (previewIndex === null) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewIndex(null);
        setPreviewZoomed(false);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setPreviewZoomed(false);
        setPreviewIndex(i => (i === null ? 0 : (i + 1) % images.length));
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setPreviewZoomed(false);
        setPreviewIndex(i => (i === null ? 0 : (i - 1 + images.length) % images.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIndex, images.length]);

  const trackImages = useMemo(() => {
    if (images.length <= 1) return images.map((img, realIdx) => ({ img, realIdx }));
    const cloneCount = Math.min(2, images.length);
    const items = images.map((img, realIdx) => ({ img, realIdx, key: `orig-${img.id}-${realIdx}` }));
    for (let i = 0; i < cloneCount; i += 1) {
      items.push({ img: images[i], realIdx: i, key: `clone-${images[i].id}-${i}` });
    }
    return items;
  }, [images]);

  const handleTrackTransitionEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (images.length > 1 && slideIndex >= images.length) {
      setSkipTransition(true);
      setSlideIndex(slideIndex % images.length);
    }
  };

  const handlePrevSlide = () => {
    if (images.length < 2) return;
    setSlideIndex(prev => (prev <= 0 ? images.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    if (images.length < 2) return;
    setSlideIndex(prev => prev + 1);
  };

  const openPreview = (idx) => {
    setPreviewZoomed(false);
    setPreviewIndex(idx);
  };

  const uploadImages = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;

    if (!periodId || periodId === 'all') {
      setMessage({ type: 'error', text: 'Select a month before uploading images.' });
      return;
    }

    const invalidFile = files.find(file =>
      !IMAGE_FILE_PATTERN.test(file.name) || (file.type && !file.type.startsWith('image/'))
    );
    if (invalidFile) {
      setMessage({ type: 'error', text: `${invalidFile.name} is not a supported image. Use PNG, JPG, WEBP, GIF, or BMP.` });
      return;
    }

    try {
      setUploading(true);
      setMessage(null);
      const formData = new FormData();
      formData.append('module', 'food');
      formData.append('period_id', String(periodId));
      formData.append('branch', 'Common');
      formData.append('uploaded_by', currentUser?.full_name || currentUser?.username || 'User');
      formData.append('topic', IMAGE_TOPIC);
      files.forEach(file => formData.append('files', file));

      const response = await fetch('/api/attachments/upload', {
        method: 'POST',
        body: formData
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Image upload failed');
      }

      const result = await response.json();
      await loadImages();
      setMessage({ type: 'success', text: result.message || 'Images uploaded successfully.' });
    } catch (error) {
      console.error('[FoodMonthlyImageSlider] Upload failed:', error);
      setMessage({ type: 'error', text: error.message || 'Image upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const deleteImage = async (image) => {
    if (!window.confirm(`Delete "${image.file_name}" from this month's dashboard images?`)) return;
    try {
      const response = await fetch(`/api/attachments/${image.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Could not delete the image');
      }
      await loadImages();
      setMessage({ type: 'success', text: 'Image deleted.' });
    } catch (error) {
      console.error('[FoodMonthlyImageSlider] Delete failed:', error);
      setMessage({ type: 'error', text: error.message || 'Could not delete the image.' });
    }
  };

  const getImagePeriodLabel = (image) => {
    const imagePeriod = periods.find(period => String(period.id) === String(image.period_id));
    return imagePeriod?.period_label || imagePeriod?.period_code || periodLabel || 'Food Operations';
  };

  const selectedPeriodLabel = periodId === 'all'
    ? 'All months'
    : periodLabel || getImagePeriodLabel(images[0] || {});

  const previewImage = previewIndex !== null ? images[previewIndex] : null;
  const previewModal = previewImage && typeof document !== 'undefined'
    ? createPortal(
      <div
        className="food-gallery-lightbox-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Full image preview"
        onClick={() => {
          setPreviewIndex(null);
          setPreviewZoomed(false);
        }}
      >
        <div className="food-gallery-lightbox-shell" onClick={(e) => e.stopPropagation()}>
          <div className="food-gallery-lightbox-topbar">
            <div className="food-gallery-lightbox-meta">
              <span className="food-gallery-lightbox-badge">
                {getImagePeriodLabel(previewImage)}
              </span>
              <span className="food-gallery-lightbox-name" title={previewImage.file_name}>
                {previewImage.file_name}
              </span>
              {images.length > 1 && (
                <span className="food-gallery-lightbox-count">
                  {previewIndex + 1} / {images.length}
                </span>
              )}
            </div>
            <div className="food-gallery-lightbox-actions">
              <button
                type="button"
                className="food-gallery-lightbox-btn"
                onClick={() => setPreviewZoomed(z => !z)}
                title={previewZoomed ? 'Fit to screen' : 'Zoom actual size'}
              >
                {previewZoomed ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
                <span>{previewZoomed ? 'Fit' : 'Zoom'}</span>
              </button>
              <button
                type="button"
                className="food-gallery-lightbox-close"
                onClick={() => {
                  setPreviewIndex(null);
                  setPreviewZoomed(false);
                }}
                aria-label="Close full image preview"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className={`food-gallery-lightbox-stage${previewZoomed ? ' is-zoomed' : ''}`}>
            {images.length > 1 && (
              <button
                type="button"
                className="food-gallery-lightbox-nav prev"
                onClick={() => {
                  setPreviewZoomed(false);
                  setPreviewIndex(i => (i === null ? 0 : (i - 1 + images.length) % images.length));
                }}
                aria-label="Previous image"
              >
                <ChevronLeft size={22} />
              </button>
            )}

            <img
              src={getAttachmentViewUrl(previewImage)}
              alt={previewImage.file_name || `${getImagePeriodLabel(previewImage)} food operations`}
              className={`food-gallery-lightbox-img${previewZoomed ? ' is-zoomed' : ''}`}
              onClick={() => setPreviewZoomed(z => !z)}
            />

            {images.length > 1 && (
              <button
                type="button"
                className="food-gallery-lightbox-nav next"
                onClick={() => {
                  setPreviewZoomed(false);
                  setPreviewIndex(i => (i === null ? 0 : (i + 1) % images.length));
                }}
                aria-label="Next image"
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>
        </div>
      </div>,
      document.body
    )
    : null;

  if (isDashboard) {
    if (loading || (images.length === 0 && message?.type !== 'error')) {
      return null;
    }

    const stepPct = isMobile ? 100 : 50;
    const normalizedDot = images.length > 0 ? (slideIndex % images.length) : 0;

    return (
      <section
        className="food-gallery-image-only"
        aria-label="Food monthly images"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {message?.type === 'error' && (
          <div className="food-gallery-load-error" role="alert" title={message.text}>
            <AlertCircle size={16} />
          </div>
        )}

        {images.length === 1 ? (
          <div className="food-gallery-single-wrap">
            <button
              type="button"
              className="food-gallery-card"
              onClick={() => openPreview(0)}
              title="Click to view full image"
            >
              <img
                className="food-gallery-active-image"
                src={getAttachmentViewUrl(images[0])}
                alt={`${getImagePeriodLabel(images[0])} food operations`}
              />
              <span className="food-gallery-zoom-pill">
                <Maximize2 size={13} />
                <span>Full Preview</span>
              </span>
            </button>
          </div>
        ) : (
          <div className="food-gallery-carousel-shell">
            <button
              type="button"
              className="food-gallery-nav-arrow prev"
              onClick={handlePrevSlide}
              aria-label="Scroll left"
            >
              <ChevronLeft size={20} />
            </button>

            <div className="food-gallery-viewport">
              <div
                className={`food-gallery-track${skipTransition ? ' no-transition' : ''}`}
                style={{ transform: `translate3d(-${slideIndex * stepPct}%, 0, 0)` }}
                onTransitionEnd={handleTrackTransitionEnd}
              >
                {trackImages.map(({ img, realIdx, key }) => (
                  <div key={key} className="food-gallery-slide">
                    <button
                      type="button"
                      className="food-gallery-card"
                      onClick={() => openPreview(realIdx)}
                      title="Click to view full image"
                    >
                      <img
                        className="food-gallery-active-image"
                        src={getAttachmentViewUrl(img)}
                        alt={img.file_name || `${getImagePeriodLabel(img)} food operations`}
                      />
                      <span className="food-gallery-zoom-pill">
                        <Maximize2 size={13} />
                        <span>Click to View Full</span>
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="food-gallery-nav-arrow next"
              onClick={handleNextSlide}
              aria-label="Scroll right"
            >
              <ChevronRight size={20} />
            </button>

            <div className="food-gallery-dots" role="tablist" aria-label="Image slides">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  role="tab"
                  aria-selected={normalizedDot === i}
                  aria-label={`Show image ${i + 1}`}
                  className={`food-gallery-dot${normalizedDot === i ? ' active' : ''}`}
                  onClick={() => setSlideIndex(i)}
                />
              ))}
            </div>
          </div>
        )}

        {previewModal}
      </section>
    );
  }

  return (
    <section style={{
      width: '100%',
      backgroundColor: '#ffffff',
      border: '1px solid #E1E6F2',
      borderRadius: '16px',
      padding: '20px',
      boxShadow: '0 3px 14px rgba(20, 36, 92, 0.06)',
      boxSizing: 'border-box'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '14px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            display: 'grid',
            placeItems: 'center',
            color: '#14245C',
            backgroundColor: '#FFF4DB'
          }}>
            <ImageIcon size={18} />
          </div>
          <div>
            <h2 style={{ margin: 0, color: '#14245C', fontSize: '15px', fontWeight: '800' }}>
              Food Monthly Images
            </h2>
            <p style={{ margin: '3px 0 0', color: '#64748b', fontSize: '11.5px' }}>
              {selectedPeriodLabel}{images.length > 0 ? ` · ${images.length} image${images.length === 1 ? '' : 's'}` : ''}
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp"
          multiple
          onChange={uploadImages}
          style={{ display: 'none' }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || !periodId}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            minHeight: '38px',
            padding: '8px 14px',
            border: 'none',
            borderRadius: '9px',
            backgroundColor: uploading || !periodId ? '#cbd5e1' : '#F5A524',
            color: '#14245C',
            fontSize: '12px',
            fontWeight: '800',
            cursor: uploading || !periodId ? 'not-allowed' : 'pointer'
          }}
        >
          {uploading ? <LoaderCircle size={15} className="animate-spin" /> : <UploadCloud size={15} />}
          <span>{uploading ? 'Uploading…' : 'Add images'}</span>
        </button>
      </div>

      {message && (
        <div role="status" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '7px',
          padding: '9px 11px',
          marginBottom: '12px',
          borderRadius: '9px',
          color: message.type === 'error' ? '#991b1b' : '#166534',
          backgroundColor: message.type === 'error' ? '#fef2f2' : '#f0fdf4',
          fontSize: '12px',
          fontWeight: '700'
        }}>
          {message.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{message.text}</span>
        </div>
      )}

      {images.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
          {images.map((image, idx) => (
            <div key={image.id} style={{ position: 'relative', overflow: 'hidden', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
              <button
                type="button"
                onClick={() => openPreview(idx)}
                title="Click to preview full image"
                style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: '#f1f5f9', cursor: 'pointer' }}
              >
                <img
                  src={getAttachmentViewUrl(image)}
                  alt={image.file_name}
                  style={{ display: 'block', width: '100%', height: '122px', objectFit: 'cover', backgroundColor: '#f1f5f9' }}
                />
              </button>
              <div style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span title={image.file_name} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#334155', fontSize: '11px', fontWeight: '700' }}>
                  {image.file_name}
                </span>
                <button
                  type="button"
                  aria-label={`Delete ${image.file_name}`}
                  onClick={() => deleteImage(image)}
                  style={{ flexShrink: 0, border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: '3px' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ padding: '24px 16px', border: '1px dashed #cbd5e1', borderRadius: '12px', backgroundColor: '#f8fafc', textAlign: 'center' }}>
          <ImageIcon size={24} color="#94a3b8" style={{ margin: '0 auto 7px', display: 'block' }} />
          <p style={{ margin: 0, color: '#475569', fontSize: '12px', fontWeight: '700' }}>
            {periodId ? `No images uploaded for ${selectedPeriodLabel}.` : 'Select a month to add images.'}
          </p>
          <p style={{ margin: '5px 0 0', color: '#64748b', fontSize: '11px' }}>
            Uploaded images appear in the Food Dashboard gallery for their month.
          </p>
        </div>
      )}

      {previewModal}
    </section>
  );
}
