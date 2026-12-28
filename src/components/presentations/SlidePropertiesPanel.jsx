import React, { useState, useEffect } from 'react';
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  ArrowUp, ArrowDown, Trash2, Copy, Upload, Image as ImageIcon,
  Plus, Minus, Crop, Layers, Palette, Sliders, X, Utensils,
  CheckCircle2, TrendingUp, Award, Users, Zap, Droplets, Calendar,
  ShieldCheck, Star, AlertTriangle, Info, Flame, Clock, ExternalLink,
  Sparkles, Building2, FileText, Target, Lightbulb, PieChart, BarChart3,
  Link2, ThumbsUp
} from 'lucide-react';
import {
  FONT_FAMILIES,
  COLOR_SWATCHES,
  BG_GRADIENT_PRESETS,
  INTERNAL_APP_PAGES,
  SLIDE_TEMPLATES,
  ICON_LIST,
  uid
} from './presentationTemplates';

const ICON_PICKER_MAP = {
  Utensils, CheckCircle2, TrendingUp, Award, Users, Zap, Droplets, Calendar,
  ShieldCheck, Star, AlertTriangle, Info, Flame, Clock, ExternalLink, Sparkles,
  Building2, FileText, Target, Lightbulb, PieChart, BarChart3, Link2, ThumbsUp
};

export default function SlidePropertiesPanel({
  slide,
  selectedElement,
  onUpdateSlide,
  onApplyTemplateToSlide,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onLayerElement,
  onUploadMediaFiles,
  canEdit = true
}) {
  const [panelTab, setPanelTab] = useState(selectedElement ? 'element' : 'design');

  useEffect(() => {
    setPanelTab(selectedElement ? 'element' : 'design');
  }, [selectedElement?.id]);

  const inputStyle = {
    width: '100%',
    padding: '6px 9px',
    borderRadius: '8px',
    border: '1px solid #D5DCEE',
    fontSize: '12px',
    fontWeight: '600',
    color: '#14245C',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box'
  };

  const labelStyle = {
    display: 'block',
    fontSize: '11px',
    fontWeight: '700',
    color: '#475569',
    marginBottom: '4px'
  };

  const renderSwatchRow = (value, onSelect, allowTransparent = false) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
      {allowTransparent && (
        <button
          type="button"
          onClick={() => onSelect('transparent')}
          title="Transparent"
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '5px',
            border: value === 'transparent' ? '2px solid #2F4BB8' : '1px solid #CBD5E1',
            background: 'linear-gradient(135deg, #fff 45%, #ef4444 45%, #ef4444 55%, #fff 55%)'
          }}
        />
      )}
      {COLOR_SWATCHES.map(c => (
        <button
          key={c}
          type="button"
          onClick={() => onSelect(c)}
          title={c}
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '5px',
            backgroundColor: c,
            border: value?.toLowerCase() === c.toLowerCase() ? '2px solid #2F4BB8' : '1px solid #CBD5E1'
          }}
        />
      ))}
      <input
        type="color"
        value={value && value.startsWith('#') ? value.slice(0, 7) : '#14245C'}
        onChange={(e) => onSelect(e.target.value)}
        title="Custom Color"
        style={{ width: '24px', height: '22px', padding: 0, border: 'none', background: 'none', cursor: 'pointer' }}
      />
    </div>
  );

  return (
    <aside className="pres-editor-props" style={{
      width: '310px',
      minWidth: '280px',
      backgroundColor: '#F8FAFC',
      borderLeft: '1px solid #E1E6F2',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      flexShrink: 0
    }}>
      {/* Panel Header Tabs */}
      <div style={{
        padding: '10px 12px',
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #E1E6F2',
        display: 'flex',
        gap: '6px'
      }}>
        <button
          type="button"
          disabled={!selectedElement}
          onClick={() => setPanelTab('element')}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            backgroundColor: panelTab === 'element' && selectedElement ? '#14245C' : '#F1F5F9',
            color: panelTab === 'element' && selectedElement ? '#ffffff' : (!selectedElement ? '#94a3b8' : '#475569'),
            cursor: selectedElement ? 'pointer' : 'not-allowed',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px'
          }}
        >
          <Sliders size={13} />
          <span>Element</span>
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('design')}
          style={{
            flex: 1,
            padding: '7px 10px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: '700',
            backgroundColor: panelTab === 'design' || !selectedElement ? '#14245C' : '#F1F5F9',
            color: panelTab === 'design' || !selectedElement ? '#ffffff' : '#475569',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px'
          }}
        >
          <Palette size={13} />
          <span>Slide Design</span>
        </button>
      </div>

      {/* Scrollable Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {!canEdit && (
          <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#FFF8EA', border: '1px solid #FDE68A', fontSize: '11.5px', fontWeight: '700', color: '#8A4A00' }}>
            View-only permission: Formatting controls are disabled.
          </div>
        )}

        {panelTab === 'element' && selectedElement ? (
          <fieldset disabled={!canEdit} style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Quick Actions + Layering */}
            <div style={{ backgroundColor: '#ffffff', padding: '10px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase' }}>
                  {selectedElement.type} Properties
                </span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => onDuplicateElement && onDuplicateElement(selectedElement.id)}
                    title="Duplicate element"
                    style={{ padding: '4px 7px', borderRadius: '6px', backgroundColor: '#EEF2FF', color: '#2F4BB8', fontSize: '11px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteElement && onDeleteElement(selectedElement.id)}
                    title="Delete element"
                    style={{ padding: '4px 7px', borderRadius: '6px', backgroundColor: '#FEF2F2', color: '#DC2626', fontSize: '11px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Layering Bar */}
              <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '4px', marginRight: 'auto' }}>
                  <Layers size={12} /> Layer:
                </span>
                <button
                  type="button"
                  onClick={() => onLayerElement && onLayerElement(selectedElement.id, 'up')}
                  style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #D5DCEE', fontSize: '11px', fontWeight: '700', color: '#14245C', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                >
                  <ArrowUp size={11} /> Forward
                </button>
                <button
                  type="button"
                  onClick={() => onLayerElement && onLayerElement(selectedElement.id, 'down')}
                  style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #D5DCEE', fontSize: '11px', fontWeight: '700', color: '#14245C', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                >
                  <ArrowDown size={11} /> Backward
                </button>
              </div>

              {/* Position / Size */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {[
                  { key: 'x', label: 'X' },
                  { key: 'y', label: 'Y' },
                  { key: 'w', label: 'W' },
                  { key: 'h', label: 'H' }
                ].map(dim => (
                  <div key={dim.key}>
                    <label style={{ fontSize: '10px', fontWeight: '700', color: '#64748b' }}>{dim.label}</label>
                    <input
                      type="number"
                      value={Math.round(Number(selectedElement[dim.key] || 0))}
                      onChange={(e) => onUpdateElement(selectedElement.id, { [dim.key]: Number(e.target.value) || 0 })}
                      style={{ ...inputStyle, padding: '4px 6px', fontSize: '11px' }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* TEXT ELEMENT CONTROLS */}
            {selectedElement.type === 'text' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Text Style</label>
                  <select
                    value={selectedElement.variant || 'paragraph'}
                    onChange={(e) => onUpdateElement(selectedElement.id, { variant: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="heading">Heading</option>
                    <option value="subheading">Subheading</option>
                    <option value="paragraph">Paragraph</option>
                    <option value="bullets">Bullet Points</option>
                    <option value="numbered">Numbered List</option>
                    <option value="note">Text Note Card</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Content (or double-click on canvas)</label>
                  <textarea
                    rows={4}
                    value={selectedElement.content || ''}
                    onChange={(e) => onUpdateElement(selectedElement.id, { content: e.target.value })}
                    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.4 }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={labelStyle}>Font Family</label>
                    <select
                      value={selectedElement.fontFamily || 'Plus Jakarta Sans'}
                      onChange={(e) => onUpdateElement(selectedElement.id, { fontFamily: e.target.value })}
                      style={inputStyle}
                    >
                      {FONT_FAMILIES.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Size (px)</label>
                    <input
                      type="number"
                      min={10}
                      max={96}
                      value={Number(selectedElement.fontSize || 16)}
                      onChange={(e) => onUpdateElement(selectedElement.id, { fontSize: Math.max(10, Math.min(96, Number(e.target.value) || 16)) })}
                      style={inputStyle}
                    />
                  </div>
                </div>

                {/* Bold / Italic / Underline + Align */}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[
                      { key: 'bold', Icon: Bold, title: 'Bold' },
                      { key: 'italic', Icon: Italic, title: 'Italic' },
                      { key: 'underline', Icon: Underline, title: 'Underline' }
                    ].map(({ key, Icon, title }) => (
                      <button
                        key={key}
                        type="button"
                        title={title}
                        onClick={() => onUpdateElement(selectedElement.id, { [key]: !selectedElement[key] })}
                        style={{
                          padding: '6px 9px',
                          borderRadius: '7px',
                          border: '1px solid #D5DCEE',
                          backgroundColor: selectedElement[key] ? '#14245C' : '#ffffff',
                          color: selectedElement[key] ? '#ffffff' : '#334155'
                        }}
                      >
                        <Icon size={13} />
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[
                      { val: 'left', Icon: AlignLeft },
                      { val: 'center', Icon: AlignCenter },
                      { val: 'right', Icon: AlignRight }
                    ].map(({ val, Icon }) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateElement(selectedElement.id, { align: val })}
                        style={{
                          padding: '6px 9px',
                          borderRadius: '7px',
                          border: '1px solid #D5DCEE',
                          backgroundColor: (selectedElement.align || 'left') === val ? '#2F4BB8' : '#ffffff',
                          color: (selectedElement.align || 'left') === val ? '#ffffff' : '#334155'
                        }}
                      >
                        <Icon size={13} />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Text Color</label>
                  {renderSwatchRow(selectedElement.color || '#0f172a', (c) => onUpdateElement(selectedElement.id, { color: c }))}
                </div>

                <div>
                  <label style={labelStyle}>Box Background Fill</label>
                  {renderSwatchRow(selectedElement.bgColor || 'transparent', (c) => onUpdateElement(selectedElement.id, { bgColor: c }), true)}
                </div>
              </div>
            )}

            {/* IMAGE ELEMENT CONTROLS */}
            {selectedElement.type === 'image' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#2F4BB8',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}>
                  <Upload size={14} />
                  <span>{selectedElement.url ? 'Replace Image File' : 'Upload Image File'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      if (files.length && onUploadMediaFiles) {
                        const uploaded = await onUploadMediaFiles(files);
                        if (uploaded?.[0]?.url) {
                          onUpdateElement(selectedElement.id, { url: uploaded[0].url });
                        }
                      }
                    }}
                  />
                </label>

                <div>
                  <label style={labelStyle}>Image URL</label>
                  <input
                    type="text"
                    value={selectedElement.url || ''}
                    placeholder="/api/presentations/media/... or https://..."
                    onChange={(e) => onUpdateElement(selectedElement.id, { url: e.target.value })}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Image Caption</label>
                  <input
                    type="text"
                    value={selectedElement.caption || ''}
                    placeholder="Optional caption below image"
                    onChange={(e) => onUpdateElement(selectedElement.id, { caption: e.target.value })}
                    style={inputStyle}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={labelStyle}>Fit Mode</label>
                    <select
                      value={selectedElement.fit || 'cover'}
                      onChange={(e) => onUpdateElement(selectedElement.id, { fit: e.target.value })}
                      style={inputStyle}
                    >
                      <option value="cover">Fill (Cover)</option>
                      <option value="contain">Fit Whole Image</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Corners ({selectedElement.borderRadius ?? 12}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={Number(selectedElement.borderRadius ?? 12)}
                      onChange={(e) => onUpdateElement(selectedElement.id, { borderRadius: Number(e.target.value) })}
                      style={{ width: '100%', marginTop: '6px' }}
                    />
                  </div>
                </div>

                {/* Crop Sliders */}
                <div style={{ padding: '10px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #E1E6F2' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: '11px', fontWeight: '800', color: '#14245C', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Crop size={12} /> Crop Image Edges (%)
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(selectedElement.id, { crop: { top: 0, right: 0, bottom: 0, left: 0 } })}
                      style={{ fontSize: '10.5px', fontWeight: '700', color: '#2F4BB8' }}
                    >
                      Reset
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {['top', 'bottom', 'left', 'right'].map(side => (
                      <div key={side}>
                        <label style={{ fontSize: '10px', fontWeight: '700', color: '#64748b', textTransform: 'capitalize' }}>
                          {side}: {Number(selectedElement.crop?.[side] || 0)}%
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={Number(selectedElement.crop?.[side] || 0)}
                          onChange={(e) => onUpdateElement(selectedElement.id, {
                            crop: { ...(selectedElement.crop || {}), [side]: Number(e.target.value) }
                          })}
                          style={{ width: '100%' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* GALLERY ELEMENT CONTROLS */}
            {selectedElement.type === 'gallery' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Grid Columns</label>
                  <select
                    value={Number(selectedElement.columns || 2)}
                    onChange={(e) => onUpdateElement(selectedElement.id, { columns: Number(e.target.value) })}
                    style={inputStyle}
                  >
                    <option value={1}>1 Column</option>
                    <option value={2}>2 Columns</option>
                    <option value={3}>3 Columns</option>
                  </select>
                </div>

                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#2F4BB8',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}>
                  <Upload size={14} />
                  <span>Upload Multiple Photos to Gallery</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      if (files.length && onUploadMediaFiles) {
                        const uploaded = await onUploadMediaFiles(files);
                        if (uploaded?.length) {
                          const existing = (selectedElement.images || []).filter(it => it.url);
                          const added = uploaded.map(u => ({
                            id: uid('gi'),
                            url: u.url,
                            caption: (u.file_name || '').replace(/\.[^/.]+$/, '')
                          }));
                          onUpdateElement(selectedElement.id, { images: [...existing, ...added] });
                        }
                      }
                    }}
                  />
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(selectedElement.images || []).map((imgItem, idx) => (
                    <div key={imgItem.id || idx} style={{ padding: '8px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11px', fontWeight: '800', color: '#14245C' }}>Photo {idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (selectedElement.images || []).filter((_, i) => i !== idx);
                            onUpdateElement(selectedElement.id, { images: next });
                          }}
                          style={{ color: '#DC2626', fontSize: '11px' }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Caption"
                        value={imgItem.caption || ''}
                        onChange={(e) => {
                          const next = (selectedElement.images || []).map((it, i) => i === idx ? { ...it, caption: e.target.value } : it);
                          onUpdateElement(selectedElement.id, { images: next });
                        }}
                        style={{ ...inputStyle, padding: '4px 7px', fontSize: '11px' }}
                      />
                      <label style={{ fontSize: '11px', fontWeight: '700', color: '#2F4BB8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <ImageIcon size={12} /> {imgItem.url ? 'Change photo' : 'Upload photo'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            e.target.value = '';
                            if (files.length && onUploadMediaFiles) {
                              const uploaded = await onUploadMediaFiles(files);
                              if (uploaded?.[0]?.url) {
                                const next = (selectedElement.images || []).map((it, i) => i === idx ? { ...it, url: uploaded[0].url } : it);
                                onUpdateElement(selectedElement.id, { images: next });
                              }
                            }
                          }}
                        />
                      </label>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => onUpdateElement(selectedElement.id, { images: [...(selectedElement.images || []), { id: uid('gi'), url: '', caption: 'New Photo' }] })}
                    style={{ padding: '6px', borderRadius: '8px', border: '1px dashed #2F4BB8', color: '#2F4BB8', fontSize: '11.5px', fontWeight: '700' }}
                  >
                    + Add Empty Gallery Slot
                  </button>
                </div>
              </div>
            )}

            {/* LINK ELEMENT CONTROLS */}
            {selectedElement.type === 'link' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Display Style</label>
                  <select
                    value={selectedElement.styleVariant || 'button'}
                    onChange={(e) => onUpdateElement(selectedElement.id, { styleVariant: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="button">Action Button</option>
                    <option value="text">Clickable Text Link</option>
                    <option value="card">Website Preview Card</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Link Destination Type</label>
                  <select
                    value={selectedElement.linkKind || 'external'}
                    onChange={(e) => onUpdateElement(selectedElement.id, { linkKind: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="external">External Website URL</option>
                    <option value="internal">Internal Application Page</option>
                  </select>
                </div>

                {(selectedElement.linkKind || 'external') === 'external' ? (
                  <div>
                    <label style={labelStyle}>Website URL</label>
                    <input
                      type="text"
                      value={selectedElement.url || ''}
                      placeholder="https://example.com"
                      onChange={(e) => onUpdateElement(selectedElement.id, { url: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                ) : (
                  <div>
                    <label style={labelStyle}>Target Application Page</label>
                    <select
                      value={selectedElement.internalTarget || 'dashboard/food'}
                      onChange={(e) => onUpdateElement(selectedElement.id, { internalTarget: e.target.value })}
                      style={inputStyle}
                    >
                      {INTERNAL_APP_PAGES.map(pg => (
                        <option key={pg.id} value={pg.id}>{pg.label}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label style={labelStyle}>Display Label</label>
                  <input
                    type="text"
                    value={selectedElement.label || ''}
                    onChange={(e) => onUpdateElement(selectedElement.id, { label: e.target.value })}
                    style={inputStyle}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#14245C', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={selectedElement.openInNewTab !== false}
                    onChange={(e) => onUpdateElement(selectedElement.id, { openInNewTab: e.target.checked })}
                  />
                  <span>Open link in new browser tab</span>
                </label>

                <div>
                  <label style={labelStyle}>Text Color</label>
                  {renderSwatchRow(selectedElement.textColor || '#ffffff', (c) => onUpdateElement(selectedElement.id, { textColor: c }))}
                </div>
                {selectedElement.styleVariant !== 'text' && (
                  <div>
                    <label style={labelStyle}>Button / Card Fill</label>
                    {renderSwatchRow(selectedElement.bgColor || '#2F4BB8', (c) => onUpdateElement(selectedElement.id, { bgColor: c }))}
                  </div>
                )}
              </div>
            )}

            {/* TABLE ELEMENT CONTROLS */}
            {selectedElement.type === 'table' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600' }}>
                  Click directly inside any table cell on the canvas to type, or adjust rows/columns below.
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const rows = selectedElement.rows || [['Col 1', 'Col 2']];
                      const cols = rows[0]?.length || 2;
                      onUpdateElement(selectedElement.id, { rows: [...rows, Array(cols).fill('')] });
                    }}
                    style={{ padding: '6px', borderRadius: '7px', border: '1px solid #D5DCEE', fontSize: '11.5px', fontWeight: '700', color: '#14245C', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <Plus size={12} /> Row
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rows = selectedElement.rows || [];
                      if (rows.length <= 2) return;
                      onUpdateElement(selectedElement.id, { rows: rows.slice(0, -1) });
                    }}
                    style={{ padding: '6px', borderRadius: '7px', border: '1px solid #D5DCEE', fontSize: '11.5px', fontWeight: '700', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <Minus size={12} /> Row
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rows = selectedElement.rows || [['Header']];
                      onUpdateElement(selectedElement.id, {
                        rows: rows.map((r, i) => [...r, i === 0 ? `Col ${r.length + 1}` : ''])
                      });
                    }}
                    style={{ padding: '6px', borderRadius: '7px', border: '1px solid #D5DCEE', fontSize: '11.5px', fontWeight: '700', color: '#14245C', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <Plus size={12} /> Col
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rows = selectedElement.rows || [];
                      if ((rows[0]?.length || 0) <= 1) return;
                      onUpdateElement(selectedElement.id, { rows: rows.map(r => r.slice(0, -1)) });
                    }}
                    style={{ padding: '6px', borderRadius: '7px', border: '1px solid #D5DCEE', fontSize: '11.5px', fontWeight: '700', color: '#DC2626', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <Minus size={12} /> Col
                  </button>
                </div>

                <div>
                  <label style={labelStyle}>Header Row Color</label>
                  {renderSwatchRow(selectedElement.headerColor || '#14245C', (c) => onUpdateElement(selectedElement.id, { headerColor: c }))}
                </div>
              </div>
            )}

            {/* SHAPE ELEMENT CONTROLS */}
            {selectedElement.type === 'shape' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Shape Type</label>
                  <select
                    value={selectedElement.shapeKind || 'rounded'}
                    onChange={(e) => onUpdateElement(selectedElement.id, { shapeKind: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="rounded">Rounded Box</option>
                    <option value="rect">Rectangle</option>
                    <option value="circle">Circle / Oval</option>
                    <option value="pill">Pill Badge</option>
                    <option value="callout">Callout Card</option>
                    <option value="line">Horizontal Accent Line</option>
                  </select>
                </div>

                {selectedElement.shapeKind !== 'line' && (
                  <>
                    <div>
                      <label style={labelStyle}>Label Inside Shape</label>
                      <input
                        type="text"
                        value={selectedElement.text || ''}
                        onChange={(e) => onUpdateElement(selectedElement.id, { text: e.target.value })}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Text Color</label>
                      {renderSwatchRow(selectedElement.textColor || '#14245C', (c) => onUpdateElement(selectedElement.id, { textColor: c }))}
                    </div>
                  </>
                )}

                <div>
                  <label style={labelStyle}>Fill Color</label>
                  {renderSwatchRow(selectedElement.bgColor || '#EEF2FF', (c) => onUpdateElement(selectedElement.id, { bgColor: c }), true)}
                </div>

                <div>
                  <label style={labelStyle}>Border Color</label>
                  {renderSwatchRow(selectedElement.borderColor || '#2F4BB8', (c) => onUpdateElement(selectedElement.id, { borderColor: c }))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label style={labelStyle}>Border ({selectedElement.borderWidth ?? 0}px)</label>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={Number(selectedElement.borderWidth ?? 0)}
                      onChange={(e) => onUpdateElement(selectedElement.id, { borderWidth: Number(e.target.value) })}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Opacity ({Math.round((selectedElement.opacity ?? 1) * 100)}%)</label>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={Number(selectedElement.opacity ?? 1)}
                      onChange={(e) => onUpdateElement(selectedElement.id, { opacity: Number(e.target.value) })}
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ICON ELEMENT CONTROLS */}
            {selectedElement.type === 'icon' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Icon Label</label>
                  <input
                    type="text"
                    value={selectedElement.label || ''}
                    onChange={(e) => onUpdateElement(selectedElement.id, { label: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Choose Icon</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '5px' }}>
                    {ICON_LIST.map(ic => {
                      const Comp = ICON_PICKER_MAP[ic] || Utensils;
                      const act = selectedElement.iconName === ic;
                      return (
                        <button
                          key={ic}
                          type="button"
                          title={ic}
                          onClick={() => onUpdateElement(selectedElement.id, { iconName: ic })}
                          style={{
                            padding: '6px',
                            borderRadius: '7px',
                            border: act ? '2px solid #2F4BB8' : '1px solid #E1E6F2',
                            backgroundColor: act ? '#EEF2FF' : '#ffffff',
                            color: '#14245C',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <Comp size={15} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>Icon Color</label>
                  {renderSwatchRow(selectedElement.color || '#2F4BB8', (c) => onUpdateElement(selectedElement.id, { color: c }))}
                </div>
                <div>
                  <label style={labelStyle}>Badge Background</label>
                  {renderSwatchRow(selectedElement.bgColor || '#EEF2FF', (c) => onUpdateElement(selectedElement.id, { bgColor: c }), true)}
                </div>
              </div>
            )}

            {/* VIDEO ELEMENT CONTROLS */}
            {selectedElement.type === 'video' && (
              <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Video Title</label>
                  <input
                    type="text"
                    value={selectedElement.title || ''}
                    onChange={(e) => onUpdateElement(selectedElement.id, { title: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>YouTube / Vimeo / Video URL</label>
                  <input
                    type="text"
                    value={selectedElement.url || ''}
                    placeholder="https://youtube.com/watch?v=... or MP4 URL"
                    onChange={(e) => onUpdateElement(selectedElement.id, { url: e.target.value })}
                    style={inputStyle}
                  />
                </div>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#14245C',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}>
                  <Upload size={14} />
                  <span>Upload Video (.mp4 / .webm)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      if (files.length && onUploadMediaFiles) {
                        const uploaded = await onUploadMediaFiles(files);
                        if (uploaded?.[0]?.url) {
                          onUpdateElement(selectedElement.id, {
                            url: uploaded[0].url,
                            title: selectedElement.title || uploaded[0].file_name
                          });
                        }
                      }
                    }}
                  />
                </label>
              </div>
            )}
          </fieldset>
        ) : (
          /* SLIDE DESIGN & BACKGROUND TAB */
          <fieldset disabled={!canEdit} style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label style={labelStyle}>Slide Title</label>
                <input
                  type="text"
                  value={slide?.title || ''}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Background Solid Color</label>
                {renderSwatchRow(slide?.background?.color || '#ffffff', (c) =>
                  onUpdateSlide({ background: { ...(slide?.background || {}), type: 'color', color: c, gradient: '', imageUrl: slide?.background?.imageUrl || '' } })
                )}
              </div>

              <div>
                <label style={labelStyle}>Gradient Theme Presets</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {BG_GRADIENT_PRESETS.map(g => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => onUpdateSlide({ background: { type: 'gradient', color: g.color, gradient: g.gradient, imageUrl: '' } })}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '8px',
                        background: g.gradient,
                        color: g.color === '#F8FAFC' || g.color === '#FFFBEB' ? '#14245C' : '#ffffff',
                        fontSize: '10.5px',
                        fontWeight: '800',
                        border: '1px solid rgba(20, 36, 92, 0.14)'
                      }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={labelStyle}>Slide Background Image</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <label style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    padding: '7px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D5DCEE',
                    backgroundColor: '#EEF2FF',
                    color: '#2F4BB8',
                    fontSize: '11.5px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}>
                    <Upload size={13} />
                    <span>Upload BG Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = '';
                        if (files.length && onUploadMediaFiles) {
                          const uploaded = await onUploadMediaFiles(files);
                          if (uploaded?.[0]?.url) {
                            onUpdateSlide({ background: { ...(slide?.background || {}), type: 'image', imageUrl: uploaded[0].url } });
                          }
                        }
                      }}
                    />
                  </label>
                  {slide?.background?.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateSlide({ background: { ...(slide?.background || {}), type: 'color', imageUrl: '' } })}
                      style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #FECACA', color: '#DC2626', fontSize: '11.5px', fontWeight: '700' }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Transition & Duration */}
            <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={labelStyle}>Transition</label>
                <select
                  value={slide?.transition || 'inherit'}
                  onChange={(e) => onUpdateSlide({ transition: e.target.value })}
                  style={inputStyle}
                >
                  <option value="inherit">Deck Default</option>
                  <option value="fade">Fade</option>
                  <option value="slide">Slide Push</option>
                  <option value="zoom">Zoom</option>
                  <option value="none">None</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Autoplay (sec)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  placeholder="Default"
                  value={slide?.duration_sec ?? ''}
                  onChange={(e) => onUpdateSlide({ duration_sec: e.target.value ? Number(e.target.value) : null })}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* Ready-made Templates Switcher */}
            <div style={{ backgroundColor: '#ffffff', padding: '12px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={labelStyle}>Apply Ready-Made Slide Layout</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {SLIDE_TEMPLATES.map(tpl => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => {
                      if ((slide?.elements || []).length > 0 && !window.confirm(`Replace current slide elements with "${tpl.name}" template?`)) {
                        return;
                      }
                      onApplyTemplateToSlide && onApplyTemplateToSlide(tpl.key);
                    }}
                    style={{
                      padding: '8px 8px',
                      borderRadius: '8px',
                      border: slide?.template_key === tpl.key ? '1.5px solid #2F4BB8' : '1px solid #E1E6F2',
                      backgroundColor: slide?.template_key === tpl.key ? '#EEF2FF' : '#F8FAFC',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: '800', color: '#14245C' }}>{tpl.name}</div>
                    <div style={{ fontSize: '9.5px', color: '#64748b', lineHeight: 1.25 }}>{tpl.category}</div>
                  </button>
                ))}
              </div>
            </div>
          </fieldset>
        )}
      </div>
    </aside>
  );
}
