import React, { useState } from 'react';
import {
  Utensils, CheckCircle2, TrendingUp, Award, Users, Zap, Droplets, Calendar,
  ShieldCheck, Star, AlertTriangle, Info, Flame, Clock, ExternalLink, Sparkles,
  Building2, FileText, Target, Lightbulb, PieChart, BarChart3, Link2, ThumbsUp,
  Image as ImageIcon, Film, Upload
} from 'lucide-react';
import {
  resolveMediaUrl,
  normalizeExternalUrl,
  getVideoEmbedInfo,
  INTERNAL_APP_PAGES
} from './presentationTemplates';

const ICON_COMPONENTS = {
  Utensils,
  CheckCircle2,
  TrendingUp,
  Award,
  Users,
  Zap,
  Droplets,
  Calendar,
  ShieldCheck,
  Star,
  AlertTriangle,
  Info,
  Flame,
  Clock,
  ExternalLink,
  Sparkles,
  Building2,
  FileText,
  Target,
  Lightbulb,
  PieChart,
  BarChart3,
  Link2,
  ThumbsUp
};

const RESIZE_HANDLES = [
  { id: 'nw', top: -5, left: -5, cursor: 'nwse-resize' },
  { id: 'n', top: -5, left: 'calc(50% - 5px)', cursor: 'ns-resize' },
  { id: 'ne', top: -5, right: -5, cursor: 'nesw-resize' },
  { id: 'e', top: 'calc(50% - 5px)', right: -5, cursor: 'ew-resize' },
  { id: 'se', bottom: -5, right: -5, cursor: 'nwse-resize' },
  { id: 's', bottom: -5, left: 'calc(50% - 5px)', cursor: 'ns-resize' },
  { id: 'sw', bottom: -5, left: -5, cursor: 'nesw-resize' },
  { id: 'w', top: 'calc(50% - 5px)', left: -5, cursor: 'ew-resize' }
];

export default function SlideCanvasElement({
  element,
  editable = false,
  isSelected = false,
  onSelect,
  onStartDrag,
  onStartResize,
  onChangeElement,
  onRequestUploadForElement,
  onNavigateInternal
}) {
  const [editingText, setEditingText] = useState(false);

  const el = element || {};
  const x = Number(el.x || 0);
  const y = Number(el.y || 0);
  const w = Math.max(24, Number(el.w || 200));
  const h = Math.max(12, Number(el.h || 60));

  const handleLinkAction = (e) => {
    if (editable) {
      e.preventDefault();
      return;
    }
    e.stopPropagation();
    const linkKind = el.linkKind || 'external';
    const openNew = el.openInNewTab !== false;

    if (linkKind === 'internal') {
      const target = el.internalTarget || 'dashboard/food';
      if (openNew) {
        const baseHref = window.location.href.split('#')[0];
        window.open(`${baseHref}#${target}`, '_blank', 'noopener,noreferrer');
      } else if (onNavigateInternal) {
        onNavigateInternal(target);
      } else {
        window.location.hash = target;
      }
      return;
    }

    const safeUrl = normalizeExternalUrl(el.url);
    if (safeUrl !== '#') {
      if (openNew) {
        window.open(safeUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = safeUrl;
      }
    }
  };

  const renderInner = () => {
    switch (el.type) {
      case 'text': {
        const variant = el.variant || 'paragraph';
        const isNote = variant === 'note';
        const fontStyleObj = {
          fontFamily: el.fontFamily || 'Plus Jakarta Sans, sans-serif',
          fontSize: `${Number(el.fontSize || 16)}px`,
          fontWeight: el.bold ? '800' : '500',
          fontStyle: el.italic ? 'italic' : 'normal',
          textDecoration: el.underline ? 'underline' : 'none',
          textAlign: el.align || 'left',
          color: el.color || '#0f172a',
          lineHeight: 1.35
        };

        const containerStyle = {
          width: '100%',
          height: '100%',
          backgroundColor: el.bgColor && el.bgColor !== 'transparent' ? el.bgColor : 'transparent',
          borderRadius: isNote ? '10px' : '6px',
          border: isNote ? '1px solid rgba(20, 36, 92, 0.12)' : 'none',
          boxShadow: isNote ? '0 4px 14px rgba(15, 23, 42, 0.08)' : 'none',
          padding: el.bgColor && el.bgColor !== 'transparent' ? '12px 14px' : '4px 6px',
          overflow: 'hidden',
          boxSizing: 'border-box',
          ...fontStyleObj
        };

        if (editable && editingText) {
          return (
            <textarea
              autoFocus
              value={el.content || ''}
              onChange={(e) => onChangeElement && onChangeElement(el.id, { content: e.target.value })}
              onBlur={() => setEditingText(false)}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                ...containerStyle,
                resize: 'none',
                outline: '2px solid #2F4BB8',
                border: 'none',
                width: '100%',
                height: '100%'
              }}
            />
          );
        }

        const lines = String(el.content || '').split('\n');
        return (
          <div
            onDoubleClick={(e) => {
              if (!editable) return;
              e.stopPropagation();
              setEditingText(true);
            }}
            style={{
              ...containerStyle,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}
          >
            {variant === 'bullets' ? (
              <ul style={{ margin: 0, paddingLeft: '20px', listStyleType: 'disc' }}>
                {lines.map((line, i) => (
                  <li key={i} style={{ marginBottom: '4px' }}>{line || '\u00A0'}</li>
                ))}
              </ul>
            ) : variant === 'numbered' ? (
              <ol style={{ margin: 0, paddingLeft: '22px' }}>
                {lines.map((line, i) => (
                  <li key={i} style={{ marginBottom: '4px' }}>{line || '\u00A0'}</li>
                ))}
              </ol>
            ) : (
              lines.map((line, i) => (
                <div key={i} style={{ minHeight: '1em' }}>{line || '\u00A0'}</div>
              ))
            )}
          </div>
        );
      }

      case 'image': {
        const mediaSrc = resolveMediaUrl(el.url);
        const crop = el.crop || {};
        const top = Math.max(0, Math.min(45, Number(crop.top || 0)));
        const right = Math.max(0, Math.min(45, Number(crop.right || 0)));
        const bottom = Math.max(0, Math.min(45, Number(crop.bottom || 0)));
        const left = Math.max(0, Math.min(45, Number(crop.left || 0)));
        const hasCrop = top > 0 || right > 0 || bottom > 0 || left > 0;
        const radius = Number(el.borderRadius ?? 12);

        return (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div
              style={{
                flex: 1,
                minHeight: 0,
                width: '100%',
                borderRadius: `${radius}px`,
                overflow: 'hidden',
                backgroundColor: mediaSrc ? '#0f172a08' : '#F1F5F9',
                border: mediaSrc ? 'none' : '2px dashed #CBD5E1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative'
              }}
            >
              {mediaSrc ? (
                <img
                  src={mediaSrc}
                  alt={el.caption || 'Slide visual'}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: el.fit || 'cover',
                    clipPath: hasCrop ? `inset(${top}% ${right}% ${bottom}% ${left}%)` : undefined,
                    display: 'block'
                  }}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '14px', color: '#64748b' }}>
                  <ImageIcon size={32} color="#94a3b8" style={{ margin: '0 auto 6px' }} />
                  <div style={{ fontSize: '12px', fontWeight: '700' }}>
                    {editable ? 'Select & Upload Image' : 'Image Placeholder'}
                  </div>
                  {editable && onRequestUploadForElement && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestUploadForElement(el.id);
                      }}
                      style={{
                        marginTop: '8px',
                        padding: '5px 12px',
                        borderRadius: '8px',
                        backgroundColor: '#2F4BB8',
                        color: '#ffffff',
                        fontSize: '11px',
                        fontWeight: '700',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <Upload size={12} />
                      <span>Upload Photo</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            {el.caption ? (
              <div style={{
                fontSize: '11.5px',
                fontWeight: '600',
                color: '#475569',
                textAlign: 'center',
                paddingTop: '5px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                flexShrink: 0
              }}>
                {el.caption}
              </div>
            ) : null}
          </div>
        );
      }

      case 'gallery': {
        const imgs = Array.isArray(el.images) ? el.images : [];
        const cols = Math.max(1, Math.min(3, Number(el.columns || 2)));
        return (
          <div style={{
            width: '100%',
            height: '100%',
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gap: '10px',
            boxSizing: 'border-box'
          }}>
            {imgs.map((imgItem, idx) => {
              const src = resolveMediaUrl(imgItem.url);
              return (
                <div
                  key={imgItem.id || idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: '#F8FAFC',
                    borderRadius: '10px',
                    border: '1px solid #E1E6F2',
                    overflow: 'hidden',
                    minHeight: 0
                  }}
                >
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF' }}>
                    {src ? (
                      <img src={src} alt={imgItem.caption || ''} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ textAlign: 'center', color: '#64748b', padding: '8px' }}>
                        <ImageIcon size={22} color="#94a3b8" style={{ margin: '0 auto 3px' }} />
                        <div style={{ fontSize: '10px', fontWeight: '700' }}>Slot {idx + 1}</div>
                      </div>
                    )}
                  </div>
                  {imgItem.caption && (
                    <div style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      fontWeight: '700',
                      color: '#14245C',
                      textAlign: 'center',
                      backgroundColor: '#ffffff',
                      borderTop: '1px solid #E1E6F2',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {imgItem.caption}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'link': {
        const variant = el.styleVariant || 'button';
        const isInternal = el.linkKind === 'internal';
        const targetLabel = isInternal
          ? (INTERNAL_APP_PAGES.find(p => p.id === el.internalTarget)?.label || el.internalTarget)
          : (el.url || 'https://example.com');

        if (variant === 'text') {
          return (
            <button
              type="button"
              onClick={handleLinkAction}
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: `${Number(el.fontSize || 15)}px`,
                fontWeight: '700',
                color: el.textColor || '#2F4BB8',
                textDecoration: 'underline',
                backgroundColor: 'transparent',
                border: 'none',
                textAlign: 'left',
                cursor: editable ? 'move' : 'pointer',
                padding: '4px 6px'
              }}
            >
              <Link2 size={15} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {el.label || targetLabel}
              </span>
            </button>
          );
        }

        if (variant === 'card') {
          return (
            <button
              type="button"
              onClick={handleLinkAction}
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '12px 16px',
                borderRadius: '12px',
                backgroundColor: el.bgColor || '#ffffff',
                border: '1.5px solid #D5DCEE',
                boxShadow: '0 4px 12px rgba(20, 36, 92, 0.08)',
                textAlign: 'left',
                cursor: editable ? 'move' : 'pointer'
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{
                  fontSize: `${Number(el.fontSize || 15)}px`,
                  fontWeight: '800',
                  color: el.textColor || '#14245C',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {el.label || 'Open Link'}
                </div>
                <div style={{
                  fontSize: '11.5px',
                  fontWeight: '600',
                  color: '#64748b',
                  marginTop: '3px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {isInternal ? `App Page • ${targetLabel}` : targetLabel}
                </div>
              </div>
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: '#EEF2FF',
                color: '#2F4BB8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}>
                <ExternalLink size={16} />
              </div>
            </button>
          );
        }

        return (
          <button
            type="button"
            onClick={handleLinkAction}
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '8px 16px',
              borderRadius: '10px',
              backgroundColor: el.bgColor || '#2F4BB8',
              color: el.textColor || '#ffffff',
              fontSize: `${Number(el.fontSize || 15)}px`,
              fontWeight: '800',
              border: 'none',
              boxShadow: '0 4px 14px rgba(20, 36, 92, 0.18)',
              cursor: editable ? 'move' : 'pointer'
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {el.label || 'Open Resource'}
            </span>
            <ExternalLink size={14} style={{ flexShrink: 0 }} />
          </button>
        );
      }

      case 'table': {
        const rowsData = Array.isArray(el.rows) && el.rows.length > 0 ? el.rows : [['Header 1', 'Header 2'], ['Row 1', 'Value']];
        const headerBg = el.headerColor || '#14245C';
        return (
          <div style={{
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            borderRadius: '10px',
            border: '1px solid #CBD5E1',
            backgroundColor: '#ffffff',
            boxSizing: 'border-box'
          }}>
            <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', fontSize: '12.5px', tableLayout: 'fixed' }}>
              <tbody>
                {rowsData.map((rowArr, ri) => (
                  <tr
                    key={ri}
                    style={{
                      backgroundColor: ri === 0 ? headerBg : (ri % 2 === 1 ? '#ffffff' : '#F8FAFC'),
                      color: ri === 0 ? '#ffffff' : '#1E293B',
                      fontWeight: ri === 0 ? '800' : '600'
                    }}
                  >
                    {rowArr.map((cell, ci) => (
                      <td
                        key={ci}
                        style={{
                          padding: '7px 10px',
                          borderRight: ci < rowArr.length - 1 ? `1px solid ${ri === 0 ? 'rgba(255,255,255,0.16)' : '#E1E6F2'}` : 'none',
                          borderBottom: ri < rowsData.length - 1 ? '1px solid #E1E6F2' : 'none',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {editable && isSelected ? (
                          <input
                            type="text"
                            value={cell}
                            onMouseDown={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              if (!onChangeElement) return;
                              const nextRows = rowsData.map((r, rIdx) =>
                                rIdx === ri ? r.map((c, cIdx) => (cIdx === ci ? e.target.value : c)) : r
                              );
                              onChangeElement(el.id, { rows: nextRows });
                            }}
                            style={{
                              width: '100%',
                              border: 'none',
                              background: 'transparent',
                              color: 'inherit',
                              fontWeight: 'inherit',
                              fontSize: 'inherit',
                              outline: 'none'
                            }}
                          />
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'shape': {
        const kind = el.shapeKind || 'rounded';
        const opacity = el.opacity !== undefined ? Number(el.opacity) : 1;
        if (kind === 'line') {
          return (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', opacity }}>
              <div style={{ width: '100%', height: Math.max(3, Math.min(10, h)), borderRadius: '9999px', backgroundColor: el.bgColor || '#F5A524' }} />
            </div>
          );
        }
        const radius = kind === 'circle' ? '9999px' : (kind === 'pill' ? '9999px' : (kind === 'rounded' || kind === 'callout' ? '14px' : '2px'));
        return (
          <div style={{
            width: '100%',
            height: '100%',
            borderRadius: radius,
            backgroundColor: el.bgColor || '#EEF2FF',
            border: Number(el.borderWidth || 0) > 0 ? `${el.borderWidth}px solid ${el.borderColor || '#2F4BB8'}` : 'none',
            opacity,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '8px 12px',
            textAlign: 'center',
            color: el.textColor || '#14245C',
            fontSize: `${Number(el.fontSize || 14)}px`,
            fontWeight: el.bold ? '800' : '600',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}>
            {el.text || ''}
          </div>
        );
      }

      case 'icon': {
        const IconComp = ICON_COMPONENTS[el.iconName] || Utensils;
        const iconSize = Math.max(20, Math.min(w, h) * 0.44);
        return (
          <div style={{
            width: '100%',
            height: '100%',
            borderRadius: '16px',
            backgroundColor: el.bgColor || '#EEF2FF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '10px',
            boxSizing: 'border-box'
          }}>
            <IconComp size={iconSize} color={el.color || '#2F4BB8'} strokeWidth={2.2} />
            {el.label && (
              <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C', textAlign: 'center', lineHeight: 1.2 }}>
                {el.label}
              </span>
            )}
          </div>
        );
      }

      case 'video': {
        const info = getVideoEmbedInfo(el.url);
        return (
          <div style={{
            width: '100%',
            height: '100%',
            borderRadius: '12px',
            backgroundColor: '#0F172A',
            color: '#ffffff',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid #1E293B',
            position: 'relative'
          }}>
            {info.kind === 'iframe' && !editable ? (
              <iframe
                src={info.src}
                title={el.title || 'Slide Video'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ width: '100%', flex: 1, border: 'none' }}
              />
            ) : info.kind === 'video' && !editable ? (
              <video src={info.src} controls style={{ width: '100%', flex: 1, objectFit: 'contain', backgroundColor: '#000000' }} />
            ) : (
              <div style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
                textAlign: 'center',
                gap: '8px'
              }}>
                <div style={{ width: '52px', height: '52px', borderRadius: '9999px', backgroundColor: 'rgba(245, 165, 36, 0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Film size={24} color="#F5A524" />
                </div>
                <div style={{ fontSize: '14px', fontWeight: '800' }}>{el.title || 'Embedded Video'}</div>
                <div style={{ fontSize: '11.5px', color: '#94a3b8', maxWidth: '85%', wordBreak: 'break-all' }}>
                  {el.url ? el.url : (editable ? 'Paste YouTube/Vimeo URL or upload MP4 in right panel' : 'No video URL attached')}
                </div>
                {!editable && info.kind === 'link' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(info.src, '_blank', 'noopener,noreferrer');
                    }}
                    style={{
                      marginTop: '4px',
                      padding: '6px 14px',
                      borderRadius: '8px',
                      backgroundColor: '#F5A524',
                      color: '#14245C',
                      fontWeight: '800',
                      fontSize: '12px'
                    }}
                  >
                    Watch Video ↗
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div
      onMouseDown={(e) => {
        if (!editable) return;
        if (editingText) return;
        e.stopPropagation();
        if (onSelect) onSelect(el.id);
        if (onStartDrag) onStartDrag(e, el);
      }}
      onClick={(e) => {
        if (!editable && el.type === 'link') {
          e.stopPropagation();
          return;
        }
        if (editable) e.stopPropagation();
      }}
      style={{
        position: 'absolute',
        left: `${x}px`,
        top: `${y}px`,
        width: `${w}px`,
        height: `${h}px`,
        zIndex: Number(el.zIndex || 1),
        outline: editable && isSelected ? '2px solid #2F4BB8' : 'none',
        outlineOffset: '1px',
        cursor: editable ? (editingText ? 'text' : 'move') : (el.type === 'link' ? 'pointer' : 'default'),
        userSelect: editingText ? 'text' : 'none',
        boxSizing: 'border-box'
      }}
    >
      {renderInner()}

      {/* 8 Resize Handles in Edit Mode */}
      {editable && isSelected && !editingText && RESIZE_HANDLES.map((hd) => (
        <div
          key={hd.id}
          onMouseDown={(e) => {
            e.stopPropagation();
            if (onStartResize) onStartResize(e, el, hd.id);
          }}
          style={{
            position: 'absolute',
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: '#ffffff',
            border: '2px solid #2F4BB8',
            boxShadow: '0 1px 4px rgba(15, 23, 42, 0.25)',
            top: hd.top,
            left: hd.left,
            right: hd.right,
            bottom: hd.bottom,
            cursor: hd.cursor,
            zIndex: 999
          }}
        />
      ))}
    </div>
  );
}
