import { APP_BASE } from '../../utils/api';

export const SLIDE_WIDTH = 960;
export const SLIDE_HEIGHT = 540;

export const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'Inter',
  'Georgia',
  'JetBrains Mono',
  'Trebuchet MS',
  'Arial'
];

export const COLOR_SWATCHES = [
  '#14245C',
  '#2F4BB8',
  '#F5A524',
  '#18A058',
  '#D6455D',
  '#7C3AED',
  '#0284C7',
  '#0F172A',
  '#475569',
  '#FFFFFF',
  '#F3F6FB',
  '#FFF8E1',
  '#E4F6EC',
  '#EEF2FF',
  '#FEF2F2'
];

export const BG_GRADIENT_PRESETS = [
  { label: 'Navy Royal', color: '#14245C', gradient: 'linear-gradient(135deg, #14245C 0%, #2F4BB8 100%)' },
  { label: 'Midnight', color: '#0F172A', gradient: 'linear-gradient(135deg, #0F172A 0%, #312E81 100%)' },
  { label: 'Fresh Mint', color: '#064E3B', gradient: 'linear-gradient(135deg, #064E3B 0%, #10B981 100%)' },
  { label: 'Gold Sunset', color: '#7C2D12', gradient: 'linear-gradient(135deg, #7C2D12 0%, #F59E0B 100%)' },
  { label: 'Soft Cloud', color: '#F8FAFC', gradient: 'linear-gradient(135deg, #FFFFFF 0%, #E0E7FF 100%)' },
  { label: 'Warm Cream', color: '#FFFBEB', gradient: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)' }
];

export const INTERNAL_APP_PAGES = [
  { id: 'dashboard/food', label: 'Food Operations Dashboard' },
  { id: 'data_entry/food', label: 'Food Operations Data Entry' },
  { id: 'master_data/food', label: 'Food Master Data' },
  { id: 'dashboard/hostel', label: 'Hostel Operations Dashboard' },
  { id: 'dashboard/transport', label: 'Transport Operations Dashboard' },
  { id: 'dashboard/audit', label: 'Non-academic Audit Dashboard' },
  { id: 'dashboard/purchase', label: 'Purchase Operations Dashboard' },
  { id: 'dashboard/store', label: 'Store Operations Dashboard' },
  { id: 'dashboard/asset_audit', label: 'Asset Audit Dashboard' },
  { id: 'dashboard/cctv', label: 'CCTV Operations Dashboard' }
];

export const ICON_LIST = [
  'Utensils',
  'CheckCircle2',
  'TrendingUp',
  'Award',
  'Users',
  'Zap',
  'Droplets',
  'Calendar',
  'ShieldCheck',
  'Star',
  'AlertTriangle',
  'Info',
  'Flame',
  'Clock',
  'ExternalLink',
  'Sparkles',
  'Building2',
  'FileText',
  'Target',
  'Lightbulb',
  'PieChart',
  'BarChart3',
  'Link2',
  'ThumbsUp'
];

export function uid(prefix = 'el') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function resolveMediaUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
    return rawUrl;
  }
  if (rawUrl.startsWith('/api/') || rawUrl.startsWith('/uploads/')) {
    return `${APP_BASE}${rawUrl}`;
  }
  return rawUrl;
}

export function normalizeExternalUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '#';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  return `https://${s}`;
}

export function getVideoEmbedInfo(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return { kind: 'empty', src: '' };
  if (clean.startsWith('/api/presentations/media/') || clean.startsWith('/uploads/') || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(clean)) {
    return { kind: 'video', src: resolveMediaUrl(clean) };
  }
  try {
    const u = new URL(normalizeExternalUrl(clean));
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) return { kind: 'iframe', src: u.toString() };
      if (u.pathname.startsWith('/shorts/')) {
        const vid = u.pathname.split('/shorts/')[1]?.split('/')[0];
        if (vid) return { kind: 'iframe', src: `https://www.youtube.com/embed/${vid}` };
      }
      const v = u.searchParams.get('v');
      if (v) return { kind: 'iframe', src: `https://www.youtube.com/embed/${v}` };
    }
    if (u.hostname === 'youtu.be') {
      const vid = u.pathname.replace('/', '').split('/')[0];
      if (vid) return { kind: 'iframe', src: `https://www.youtube.com/embed/${vid}` };
    }
    if (u.hostname.includes('vimeo.com')) {
      const vid = u.pathname.split('/').filter(Boolean).pop();
      if (vid && /^\d+$/.test(vid)) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vid}` };
    }
  } catch {
    // ignore URL parse error
  }
  return { kind: 'link', src: normalizeExternalUrl(clean) };
}

export function createElementDefaults(type, extra = {}) {
  const baseZ = extra.zIndex || 5;
  switch (type) {
    case 'text': {
      const variant = extra.variant || 'paragraph';
      const presets = {
        heading: { w: 720, h: 86, fontSize: 36, bold: true, color: '#14245C', content: 'Click to edit heading' },
        subheading: { w: 640, h: 56, fontSize: 22, bold: true, color: '#2F4BB8', content: 'Section Subheading' },
        paragraph: { w: 540, h: 110, fontSize: 16, bold: false, color: '#334155', content: 'Add your Food Operations summary, highlights, or operational narrative here.' },
        bullets: { w: 520, h: 180, fontSize: 16, bold: false, color: '#1E293B', content: 'Key quality milestone achieved\nDaily meal production efficiency improved\nVendor & utility spend tracked on budget' },
        numbered: { w: 520, h: 180, fontSize: 16, bold: false, color: '#1E293B', content: 'Review monthly grocery & fuel consumption\nCompare occupancy against plate count\nApprove next cycle kitchen targets' },
        note: { w: 340, h: 180, fontSize: 14, bold: false, color: '#78350F', bgColor: '#FFFBEB', content: 'Executive Note:\nHighlight action items, kitchen audit points, or follow-up decisions here.' }
      };
      const p = presets[variant] || presets.paragraph;
      return {
        id: uid('txt'),
        type: 'text',
        variant,
        x: 90,
        y: 120,
        w: p.w,
        h: p.h,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: p.fontSize,
        bold: p.bold,
        italic: false,
        underline: false,
        align: 'left',
        color: p.color,
        bgColor: p.bgColor || 'transparent',
        content: p.content,
        zIndex: baseZ,
        ...extra
      };
    }
    case 'image':
      return {
        id: uid('img'),
        type: 'image',
        x: 120,
        y: 110,
        w: 380,
        h: 260,
        url: '',
        caption: 'Food Operations Photo Caption',
        fit: 'cover',
        borderRadius: 12,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        zIndex: baseZ,
        ...extra
      };
    case 'gallery':
      return {
        id: uid('gal'),
        type: 'gallery',
        x: 60,
        y: 120,
        w: 840,
        h: 350,
        columns: 2,
        images: [
          { id: uid('gi'), url: '', caption: 'Kitchen Setup' },
          { id: uid('gi'), url: '', caption: 'Dining Service' }
        ],
        zIndex: baseZ,
        ...extra
      };
    case 'link': {
      const styleVariant = extra.styleVariant || 'button';
      return {
        id: uid('lnk'),
        type: 'link',
        styleVariant,
        linkKind: extra.linkKind || 'external',
        url: extra.url || 'https://rathinamcollege.ac.in',
        internalTarget: extra.internalTarget || 'dashboard/food',
        label: extra.label || (styleVariant === 'text' ? 'View Full Reference Website →' : 'Open Food Resource'),
        openInNewTab: extra.openInNewTab !== undefined ? extra.openInNewTab : true,
        x: 100,
        y: 220,
        w: styleVariant === 'card' ? 360 : (styleVariant === 'text' ? 300 : 250),
        h: styleVariant === 'card' ? 88 : 48,
        fontSize: 15,
        bgColor: styleVariant === 'button' ? '#2F4BB8' : '#F8FAFC',
        textColor: styleVariant === 'button' ? '#ffffff' : '#2F4BB8',
        zIndex: baseZ,
        ...extra
      };
    }
    case 'table':
      return {
        id: uid('tbl'),
        type: 'table',
        x: 70,
        y: 130,
        w: 820,
        h: 320,
        headerColor: '#14245C',
        rows: [
          ['Category', 'Metric / Particulars', 'Target', 'Actual'],
          ['Food Material', 'Kitchen Raw Material & Fuel', '₹22,50,000', '₹21,84,200'],
          ['Diners Census', 'Students + Staff Count', '4,000', '4,088'],
          ['Cost Per Person', 'Monthly Avg Cost / Diner', '₹4,200', '₹4,050']
        ],
        zIndex: baseZ,
        ...extra
      };
    case 'shape':
      return {
        id: uid('shp'),
        type: 'shape',
        shapeKind: extra.shapeKind || 'rounded',
        x: 140,
        y: 140,
        w: 240,
        h: 120,
        bgColor: '#EEF2FF',
        borderColor: '#2F4BB8',
        borderWidth: 2,
        opacity: 1,
        text: 'Highlight Box',
        textColor: '#14245C',
        fontSize: 15,
        bold: true,
        zIndex: baseZ,
        ...extra
      };
    case 'icon':
      return {
        id: uid('ico'),
        type: 'icon',
        iconName: extra.iconName || 'Utensils',
        label: extra.label || 'Quality Certified',
        x: 160,
        y: 160,
        w: 140,
        h: 120,
        color: '#2F4BB8',
        bgColor: '#EEF2FF',
        zIndex: baseZ,
        ...extra
      };
    case 'video':
      return {
        id: uid('vid'),
        type: 'video',
        title: 'Food Operations Walkthrough',
        url: '',
        x: 140,
        y: 120,
        w: 560,
        h: 320,
        zIndex: baseZ,
        ...extra
      };
    default:
      return { id: uid('el'), type: 'text', x: 80, y: 80, w: 300, h: 80, content: '', zIndex: baseZ, ...extra };
  }
}

export const SLIDE_TEMPLATES = [
  { key: 'title', name: 'Title Slide', desc: 'Bold cover slide with title & subtitle', category: 'Cover' },
  { key: 'image_text', name: 'Image with Text', desc: 'Visual showcase beside bullet insights', category: 'Media' },
  { key: 'two_column', name: 'Two-Column Layout', desc: 'Side-by-side comparison cards', category: 'Structure' },
  { key: 'image_gallery', name: 'Image Gallery', desc: 'Multi-photo grid with captions', category: 'Media' },
  { key: 'notes', name: 'Notes Layout', desc: 'Action notes, callouts & speaker reminders', category: 'Notes' },
  { key: 'website_links', name: 'Website Links Layout', desc: 'External portals, buttons & app page shortcuts', category: 'Links' },
  { key: 'table', name: 'Table Layout', desc: 'Structured metrics table & executive note', category: 'Data' },
  { key: 'closing', name: 'Closing Slide', desc: 'Thank you cover with dashboard shortcuts', category: 'Cover' },
  { key: 'blank', name: 'Blank Canvas', desc: 'Clean slide to design from scratch', category: 'Blank' }
];

export function createSlideFromTemplate(templateKey = 'blank', titleHint = '', slideOrder = 0) {
  const slideTitle = titleHint || SLIDE_TEMPLATES.find(t => t.key === templateKey)?.name || `Slide ${slideOrder + 1}`;
  switch (templateKey) {
    case 'title':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'title',
        background: { type: 'gradient', color: '#14245C', gradient: 'linear-gradient(135deg, #14245C 0%, #2F4BB8 100%)' },
        elements: [
          createElementDefaults('shape', { shapeKind: 'pill', x: 70, y: 100, w: 230, h: 36, bgColor: '#F5A524', borderWidth: 0, text: 'FOOD OPERATIONS REPORT', textColor: '#14245C', fontSize: 12, bold: true, zIndex: 1 }),
          createElementDefaults('text', { variant: 'heading', x: 70, y: 165, w: 820, h: 130, fontSize: 44, color: '#ffffff', content: titleHint || 'Monthly Food Operations Review', zIndex: 2 }),
          createElementDefaults('text', { variant: 'subheading', x: 70, y: 315, w: 740, h: 64, fontSize: 20, bold: false, color: '#CBD5E1', content: 'Quality Compliance, Dining Census, Cost Efficiency & Utility Performance', zIndex: 3 }),
          createElementDefaults('shape', { shapeKind: 'line', x: 70, y: 405, w: 180, h: 6, bgColor: '#F5A524', borderWidth: 0, text: '', zIndex: 4 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'image_text':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'image_text',
        background: { type: 'color', color: '#ffffff', gradient: '' },
        elements: [
          createElementDefaults('shape', { shapeKind: 'rect', x: 0, y: 0, w: 960, h: 72, bgColor: '#14245C', borderWidth: 0, text: '', zIndex: 1 }),
          createElementDefaults('text', { variant: 'heading', x: 40, y: 15, w: 880, h: 46, fontSize: 24, color: '#ffffff', content: 'Kitchen Operations & Quality Highlights', zIndex: 2 }),
          createElementDefaults('image', { x: 42, y: 105, w: 420, h: 380, caption: 'Upload or select photo from right panel / toolbar', zIndex: 3 }),
          createElementDefaults('text', { variant: 'subheading', x: 495, y: 112, w: 420, h: 48, fontSize: 22, color: '#14245C', content: 'Key Operational Observations', zIndex: 4 }),
          createElementDefaults('text', { variant: 'bullets', x: 495, y: 170, w: 420, h: 250, fontSize: 16, color: '#334155', content: 'Hygiene & food safety inspection passed\nOn-time meal service across hostel dining halls\nWastage tracking & utility consumption optimized\nVendor SLA & inventory rotation verified', zIndex: 5 }),
          createElementDefaults('text', { variant: 'note', x: 495, y: 425, w: 420, h: 68, fontSize: 13, bgColor: '#FFF8E1', color: '#8A4A00', content: 'Note: Click the image box on the left to upload photos from your device.', zIndex: 6 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'two_column':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'two_column',
        background: { type: 'color', color: '#F3F6FB', gradient: '' },
        elements: [
          createElementDefaults('text', { variant: 'heading', x: 48, y: 34, w: 864, h: 52, fontSize: 28, color: '#14245C', content: 'Comparative Analysis & Action Plan', zIndex: 1 }),
          createElementDefaults('shape', { shapeKind: 'rounded', x: 48, y: 106, w: 420, h: 386, bgColor: '#ffffff', borderColor: '#E1E6F2', borderWidth: 1, text: '', zIndex: 2 }),
          createElementDefaults('shape', { shapeKind: 'rounded', x: 492, y: 106, w: 420, h: 386, bgColor: '#ffffff', borderColor: '#E1E6F2', borderWidth: 1, text: '', zIndex: 3 }),
          createElementDefaults('text', { variant: 'subheading', x: 72, y: 126, w: 372, h: 42, fontSize: 20, color: '#2F4BB8', content: 'Achievements This Month', zIndex: 4 }),
          createElementDefaults('text', { variant: 'bullets', x: 72, y: 178, w: 372, h: 290, fontSize: 15, color: '#334155', content: 'Smooth festival & event catering delivery\nMaintained per-person meal cost within target\nWater & EB energy monitoring updated daily', zIndex: 5 }),
          createElementDefaults('text', { variant: 'subheading', x: 516, y: 126, w: 372, h: 42, fontSize: 20, color: '#18A058', content: 'Next Month Priorities', zIndex: 6 }),
          createElementDefaults('text', { variant: 'numbered', x: 516, y: 178, w: 372, h: 290, fontSize: 15, color: '#334155', content: 'Finalize seasonal menu revision with committee\nPreventive maintenance for steam boilers\nAudit vendor bills before monthly closing', zIndex: 7 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'image_gallery':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'image_gallery',
        background: { type: 'color', color: '#ffffff', gradient: '' },
        elements: [
          createElementDefaults('text', { variant: 'heading', x: 48, y: 30, w: 864, h: 50, fontSize: 26, color: '#14245C', content: 'Food Operations Visual Gallery', zIndex: 1 }),
          createElementDefaults('gallery', {
            x: 48,
            y: 96,
            w: 864,
            h: 400,
            columns: 2,
            images: [
              { id: uid('gi'), url: '', caption: 'Kitchen Preparation Area' },
              { id: uid('gi'), url: '', caption: 'Dining Hall Service' },
              { id: uid('gi'), url: '', caption: 'Storage & Cold Room' },
              { id: uid('gi'), url: '', caption: 'Hygiene Compliance Check' }
            ],
            zIndex: 2
          })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'notes':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'notes',
        background: { type: 'gradient', color: '#FFFBEB', gradient: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)' },
        elements: [
          createElementDefaults('text', { variant: 'heading', x: 48, y: 36, w: 864, h: 52, fontSize: 28, color: '#14245C', content: 'Key Notes, Decisions & Follow-ups', zIndex: 1 }),
          createElementDefaults('text', { variant: 'note', x: 48, y: 112, w: 420, h: 175, fontSize: 15, bgColor: '#ffffff', color: '#1E293B', content: 'Observation 1:\nMonitor LPG cylinder consumption spike during special event days.', zIndex: 2 }),
          createElementDefaults('text', { variant: 'note', x: 492, y: 112, w: 420, h: 175, fontSize: 15, bgColor: '#ffffff', color: '#1E293B', content: 'Observation 2:\nReview drinking water per-student benchmark across all blocks.', zIndex: 3 }),
          createElementDefaults('text', { variant: 'note', x: 48, y: 310, w: 864, h: 175, fontSize: 16, bgColor: '#14245C', color: '#ffffff', content: 'Action Owner & Timeline:\nFood Operations Supervisor to update variance notes before the 5th of every month.', zIndex: 4 })
        ],
        speaker_notes: 'Presenter reminder: Mention the recent kitchen inspection remarks during management Q&A.',
        transition: 'inherit',
        duration_sec: null
      };

    case 'website_links':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'website_links',
        background: { type: 'color', color: '#F3F6FB', gradient: '' },
        elements: [
          createElementDefaults('shape', { shapeKind: 'rect', x: 0, y: 0, w: 960, h: 78, bgColor: '#14245C', borderWidth: 0, text: '', zIndex: 1 }),
          createElementDefaults('text', { variant: 'heading', x: 48, y: 18, w: 864, h: 46, fontSize: 25, color: '#ffffff', content: 'Connected Portals, Application Pages & Links', zIndex: 2 }),
          createElementDefaults('link', { styleVariant: 'card', linkKind: 'internal', internalTarget: 'dashboard/food', url: '', label: 'Open Food Operations Dashboard', openInNewTab: false, x: 56, y: 118, w: 405, h: 96, bgColor: '#ffffff', textColor: '#14245C', zIndex: 3 }),
          createElementDefaults('link', { styleVariant: 'card', linkKind: 'internal', internalTarget: 'data_entry/food', url: '', label: 'Open Food Monthly Data Entry Sheet', openInNewTab: false, x: 499, y: 118, w: 405, h: 96, bgColor: '#ffffff', textColor: '#14245C', zIndex: 4 }),
          createElementDefaults('link', { styleVariant: 'button', linkKind: 'external', url: 'https://fssai.gov.in', label: 'FSSAI Food Safety Guidelines Portal ↗', openInNewTab: true, x: 56, y: 248, w: 405, h: 56, bgColor: '#2F4BB8', textColor: '#ffffff', zIndex: 5 }),
          createElementDefaults('link', { styleVariant: 'button', linkKind: 'external', url: 'https://rathinamcollege.ac.in', label: 'Rathinam Institution Portal ↗', openInNewTab: true, x: 499, y: 248, w: 405, h: 56, bgColor: '#18A058', textColor: '#ffffff', zIndex: 6 }),
          createElementDefaults('link', { styleVariant: 'text', linkKind: 'external', url: 'https://rathinamcollege.ac.in', label: 'Clickable Reference Text Link — Double check monthly compliance schedule', openInNewTab: true, x: 56, y: 342, w: 840, h: 44, textColor: '#2F4BB8', zIndex: 7 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'table':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'table',
        background: { type: 'color', color: '#ffffff', gradient: '' },
        elements: [
          createElementDefaults('text', { variant: 'heading', x: 48, y: 30, w: 864, h: 48, fontSize: 26, color: '#14245C', content: 'Food Cost & Utility Summary Matrix', zIndex: 1 }),
          createElementDefaults('table', { x: 48, y: 98, w: 864, h: 310, zIndex: 2 }),
          createElementDefaults('text', { variant: 'note', x: 48, y: 425, w: 864, h: 72, fontSize: 13.5, bgColor: '#EEF2FF', color: '#14245C', content: 'Summary Note: Click any table cell on canvas or edit rows/columns in the right Properties panel.', zIndex: 3 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'closing':
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'closing',
        background: { type: 'gradient', color: '#0F172A', gradient: 'linear-gradient(135deg, #14245C 0%, #0F172A 100%)' },
        elements: [
          createElementDefaults('icon', { iconName: 'Award', label: 'Excellence', x: 410, y: 80, w: 140, h: 110, color: '#F5A524', bgColor: 'rgba(245, 165, 36, 0.16)', zIndex: 1 }),
          createElementDefaults('text', { variant: 'heading', x: 100, y: 210, w: 760, h: 86, fontSize: 44, align: 'center', color: '#ffffff', content: 'Thank You!', zIndex: 2 }),
          createElementDefaults('text', { variant: 'subheading', x: 120, y: 295, w: 720, h: 52, fontSize: 19, bold: false, align: 'center', color: '#CBD5E1', content: 'Questions & Operational Review Discussion — Rathinam Food Operations', zIndex: 3 }),
          createElementDefaults('link', { styleVariant: 'button', linkKind: 'internal', internalTarget: 'dashboard/food', label: 'Back to Food Dashboard', openInNewTab: false, x: 350, y: 382, w: 260, h: 48, bgColor: '#F5A524', textColor: '#14245C', zIndex: 4 })
        ],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };

    case 'blank':
    default:
      return {
        slide_order: slideOrder,
        title: slideTitle,
        template_key: 'blank',
        background: { type: 'color', color: '#ffffff', gradient: '' },
        elements: [],
        speaker_notes: '',
        transition: 'inherit',
        duration_sec: null
      };
  }
}
