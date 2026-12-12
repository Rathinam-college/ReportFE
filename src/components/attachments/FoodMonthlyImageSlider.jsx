import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Image as ImageIcon, LoaderCircle, Trash2, UploadCloud } from 'lucide-react';
import { getAttachmentViewUrl } from '../../utils/api';
import './FoodMonthlyImageSlider.css';

const IMAGE_TOPIC = 'Food Dashboard Images';
const IMAGE_FILE_PATTERN = /\.(png|jpe?g|webp|gif|bmp)$/i;

export default function FoodMonthlyImageSlider({
  mode = 'dashboard',
  periodId,
  periodLabel = '',
  periods = [],
  currentUser = null
}) {
  const [images, setImages] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedPeriodKey, setLoadedPeriodKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(null);
  const fileInputRef = useRef(null);
  const isDashboard = mode === 'dashboard';
  const periodKey = periodId ? String(periodId) : '';
  const loading = loadedPeriodKey !== periodKey;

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
      setActiveIndex(0);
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
    if (!isDashboard || images.length < 2) return undefined;
    const timerId = window.setInterval(() => {
      setActiveIndex(index => (index + 1) % images.length);
    }, 5000);
    return () => window.clearInterval(timerId);
  }, [isDashboard, images.length]);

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

  const activeImage = images[activeIndex];
  const selectedPeriodLabel = periodId === 'all'
    ? 'All months'
    : periodLabel || getImagePeriodLabel(activeImage || {});

  if (isDashboard) {
    if (loading || (!activeImage && message?.type !== 'error')) {
      return null;
    }

    return (
      <section className="food-gallery-image-only" aria-label="Food monthly images">
        {message?.type === 'error' && (
          <div className="food-gallery-load-error" role="alert" title={message.text}>
            <AlertCircle size={16} />
          </div>
        )}

        <div className="food-gallery-image-layout">
          <div className="food-gallery-main-frame">
              {loading ? (
                <div className="food-gallery-image-empty"><LoaderCircle size={24} className="animate-spin" /></div>
              ) : activeImage ? (
                <img
                  key={activeImage.id}
                  className="food-gallery-active-image"
                  src={getAttachmentViewUrl(activeImage)}
                  alt={`${getImagePeriodLabel(activeImage)} food operations`}
                />
              ) : (
                <div className="food-gallery-image-empty"><ImageIcon size={30} /></div>
              )}
          </div>

        </div>
      </section>
    );
  }

  return (
    <section style={{
      width: '100%',
      backgroundColor: '#ffffff',
      border: '1px solid #E1E6F2',
      borderRadius: '16px',
      padding: isDashboard ? '16px 18px' : '20px',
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

        {!isDashboard && (
          <>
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
          </>
        )}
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
          {images.map(image => (
            <div key={image.id} style={{ position: 'relative', overflow: 'hidden', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
              <img
                src={getAttachmentViewUrl(image)}
                alt={image.file_name}
                style={{ display: 'block', width: '100%', height: '122px', objectFit: 'cover', backgroundColor: '#f1f5f9' }}
              />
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

    </section>
  );
}
