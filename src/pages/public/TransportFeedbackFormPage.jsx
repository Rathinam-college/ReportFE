import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Bus, Star, CheckCircle2, Send, AlertCircle, RotateCcw,
  MapPin, Calendar, User, Mail, Hash, Repeat, ClipboardList, ArrowRight, ArrowLeft,
  Camera, Upload, Trash2, AlertTriangle, Search, ChevronDown, Check, X
} from 'lucide-react';
import { getAssetUrl } from '../../utils/api';
import './transportFeedbackForm.css';

const SAFE_DRIVING_ISSUES = [
  'Driver Complaint',
  'Rough Driver',
  'Rash Driving',
  'Misbehaviour',
  'Over Speeding'
];

const ON_TIME_ISSUES = [
  'Breakdown',
  'Accident / Incident',
  'Vehicle Delay',
  'Not Pickup / Drop'
];

const DAMAGE_TYPES = [
  { id: 'No', label: 'No Damage' },
  { id: 'Inside', label: 'Inside' },
  { id: 'Outside', label: 'Outside' },
  { id: 'Both', label: 'Both' }
];

const isLowAnswer = (val) => {
  if (val === undefined || val === null || val === '') return false;
  const s = String(val).trim().toLowerCase();
  if (s === 'no') return true;
  const num = Number(s);
  return Number.isFinite(num) && num > 0 && num <= 2;
};

const isNonYesAnswer = (val) => {
  if (val === undefined || val === null || val === '') return false;
  return String(val).trim().toLowerCase() !== 'yes';
};

const isOverallLowStar = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n >= 1 && n <= 3;
};

const STAR_LABELS = {
  1: 'Very Dissatisfied',
  2: 'Dissatisfied',
  3: 'Neutral',
  4: 'Satisfied',
  5: 'Very Satisfied'
};

const CHOICE_STYLE = {
  Yes: { bg: '#E4F6EC', border: '#18A058', color: '#0F6B3A' },
  Sometimes: { bg: '#FEF3C7', border: '#D97706', color: '#92400E' },
  No: { bg: '#FDE8E8', border: '#DC2626', color: '#991B1B' },
  'No Changes': { bg: '#EAF0FF', border: '#2F4BB8', color: '#1E3A8A' }
};

const DEFAULT_FLEET_ITEMS = [
  { name: 'University', label: 'University Fleet' }
];

const labelStyle = {
  display: 'block',
  fontSize: '12.5px',
  fontWeight: '700',
  color: '#1E293B',
  marginBottom: '6px'
};

function RouteSearchDropdown({ id, routes = [], vehicles, selectedRoute, useCustomRoute, onSelectRoute }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  // Unique uppercase route list: prefer official clean routes list (no Cab numbers / bus numbers shown)
  const uniqueRoutes = useMemo(() => {
    if (Array.isArray(routes) && routes.length > 0) {
      const seen = new Set();
      return routes
        .map((r) => String(r || '').trim().toUpperCase())
        .filter((rn) => {
          if (!rn || seen.has(rn)) return false;
          seen.add(rn);
          return true;
        })
        .map((rn) => ({ route: rn, buses: [] }));
    }
    const map = new Map();
    (vehicles || []).forEach((v) => {
      const routeUpper = String(v.route || '').trim().toUpperCase();
      if (!routeUpper) return;
      if (!map.has(routeUpper)) {
        map.set(routeUpper, { route: routeUpper, buses: [] });
      }
      map.get(routeUpper).buses.push(String(v.vehicle_no || '').trim());
    });
    return Array.from(map.values());
  }, [routes, vehicles]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return uniqueRoutes;
    return uniqueRoutes.filter(
      (item) =>
        item.route.toLowerCase().includes(q) ||
        item.buses.some((bn) => bn.toLowerCase().includes(q))
    );
  }, [uniqueRoutes, query]);

  const selectedLabel = useCustomRoute
    ? 'OTHER / NOT LISTED'
    : String(selectedRoute || '').trim().toUpperCase();

  const handlePick = (routeVal) => {
    onSelectRoute(routeVal);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%', zIndex: open ? 120 : 'auto' }}>
      <button
        id={id}
        type="button"
        className="tfb-input"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          textAlign: 'left',
          cursor: 'pointer',
          backgroundColor: '#FFFFFF',
          borderColor: open ? '#74236C' : undefined,
          boxShadow: open ? '0 0 0 3px rgba(116, 35, 108, 0.14)' : undefined,
          fontWeight: selectedLabel ? '700' : '500',
          color: selectedLabel ? '#0F172A' : '#64748B'
        }}
      >
        <span style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          flex: 1,
          minWidth: 0
        }}>
          {selectedLabel || '-- SELECT ROUTE --'}
        </span>
        <ChevronDown
          size={17}
          color="#64748B"
          style={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease'
          }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 200,
            backgroundColor: '#FFFFFF',
            borderRadius: '13px',
            border: '1.5px solid #D8B4D4',
            boxShadow: '0 14px 36px rgba(45, 26, 43, 0.22)',
            overflow: 'hidden'
          }}
        >
          <div style={{
            padding: '9px 10px',
            backgroundColor: '#FAF5FA',
            borderBottom: '1px solid #EDE1EC',
            position: 'relative',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Search size={15} color="#74236C" style={{ position: 'absolute', left: '20px', pointerEvents: 'none' }} />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search route name..."
              aria-label="Search route name"
              style={{
                width: '100%',
                minHeight: '38px',
                padding: '6px 32px 6px 34px',
                borderRadius: '9px',
                border: '1.5px solid #D8B4D4',
                backgroundColor: '#FFFFFF',
                color: '#0F172A',
                fontSize: '14px',
                fontWeight: '600',
                outline: 'none',
                boxSizing: 'border-box',
                textTransform: 'uppercase'
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                style={{
                  position: 'absolute',
                  right: '16px',
                  background: 'none',
                  border: 'none',
                  color: '#64748B',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'inline-flex'
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div style={{ maxHeight: '220px', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {filteredItems.map((item) => {
              const isSelected = !useCustomRoute && selectedLabel === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handlePick(item.route)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '10px 14px',
                    border: 'none',
                    borderBottom: '1px solid #F1F5F9',
                    backgroundColor: isSelected ? '#F5EAF4' : '#FFFFFF',
                    color: isSelected ? '#74236C' : '#1E293B',
                    fontSize: '13px',
                    fontWeight: isSelected ? '800' : '600',
                    textAlign: 'left',
                    cursor: 'pointer',
                    textTransform: 'uppercase',
                    lineHeight: 1.35
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>{item.route}</span>
                  {item.buses.length > 1 && (
                    <span style={{
                      fontSize: '10.5px', fontWeight: '700', color: '#64748B',
                      backgroundColor: '#F1F5F9', padding: '1px 7px', borderRadius: '9999px', flexShrink: 0
                    }}>
                      {item.buses.length} BUSES
                    </span>
                  )}
                  {isSelected && <Check size={15} color="#74236C" style={{ flexShrink: 0 }} />}
                </button>
              );
            })}

            {filteredItems.length === 0 && (
              <div style={{ padding: '14px', textAlign: 'center', fontSize: '12.5px', color: '#64748B', fontWeight: '600' }}>
                No route matches &ldquo;{query.toUpperCase()}&rdquo;
              </div>
            )}

            <button
              type="button"
              role="option"
              aria-selected={useCustomRoute}
              onClick={() => handlePick('__OTHER__')}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 14px',
                border: 'none',
                borderTop: '1px solid #E2E8F0',
                backgroundColor: useCustomRoute ? '#F5EAF4' : '#F8FAFC',
                color: '#74236C',
                fontSize: '12.5px',
                fontWeight: '800',
                textAlign: 'left',
                cursor: 'pointer',
                textTransform: 'uppercase'
              }}
            >
              <span>OTHER / NOT LISTED</span>
              {useCustomRoute && <Check size={15} color="#74236C" style={{ flexShrink: 0 }} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DynamicQuestionField({ q, number, value, onChange, extraBeforeInput = null, extraAfterInput = null, delayMs = 0, compact = false }) {
  const [hoveredStar, setHoveredStar] = useState(0);
  const qType = q.question_type;
  const opts = Array.isArray(q.options) ? q.options : [];
  const starDisplay = hoveredStar || Number(value || 0);
  const hasValue = Boolean(value && (!Array.isArray(value) || value.length > 0));

  return (
    <div
      className={compact ? undefined : 'tfb-q-card'}
      style={compact ? {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px'
      } : {
        animationDelay: `${delayMs}ms`,
        padding: '16px',
        borderRadius: '15px',
        backgroundColor: qType === 'star_rating' && Number(value || 0) ? '#FFFBEB' : (hasValue ? '#FFFFFF' : '#F8FAFC'),
        border: qType === 'star_rating' && Number(value || 0) ? '1.5px solid #F59E0B' : '1px solid #E2E8F0',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}
    >
      <div style={compact ? { ...labelStyle, marginBottom: 0 } : { fontSize: '13.5px', fontWeight: '700', color: '#2D1A2B', lineHeight: 1.4 }}>
        {!compact && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '23px', height: '23px', borderRadius: '7px',
            backgroundColor: '#74236C',
            color: '#FFFFFF', fontSize: '11.5px', fontWeight: '800',
            marginRight: '8px', verticalAlign: '1px'
          }}>
            {number}
          </span>
        )}
        {q.question_text} {q.is_required && <span style={{ color: '#DC2626' }}>*</span>}
      </div>

      {extraBeforeInput}

      {/* 1. Multiple Choice */}
      {qType === 'multiple_choice' && (
        <div className={`tfb-choice-grid ${opts.length === 3 ? 'cols-3' : (opts.length === 2 || opts.length === 4 ? 'cols-2' : 'cols-flex')}`}>
          {opts.map((opt) => {
            const active = value === opt;
            const st = CHOICE_STYLE[opt] || { bg: '#F3E8FF', border: '#7B2082', color: '#5B1861' };
            return (
              <button
                key={opt}
                type="button"
                className="tfb-choice-btn"
                aria-pressed={active}
                onClick={() => onChange(opt)}
                style={{
                  minHeight: '42px',
                  minWidth: 0,
                  padding: '8px 12px',
                  borderRadius: '11px',
                  border: active ? `2px solid ${st.border}` : '1.5px solid #CBD5E1',
                  backgroundColor: active ? st.bg : '#FFFFFF',
                  color: active ? st.color : '#475569',
                  fontSize: '13px',
                  fontWeight: active ? '800' : '600',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {active ? '✓ ' : ''}{opt}
              </button>
            );
          })}
        </div>
      )}

      {/* 2. Dropdown */}
      {qType === 'dropdown' && (
        <select
          className="tfb-input"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">-- Select an option --</option>
          {opts.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )}

      {/* 3. Checkboxes (Multi-select) */}
      {qType === 'checkboxes' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {opts.map((opt) => {
            const arr = Array.isArray(value) ? value : [];
            const active = arr.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                className="tfb-choice-btn"
                aria-pressed={active}
                onClick={() => {
                  const next = active ? arr.filter((x) => x !== opt) : [...arr, opt];
                  onChange(next);
                }}
                style={{
                  minHeight: '40px',
                  padding: '6px 13px',
                  borderRadius: '10px',
                  border: active ? '2px solid #7B2082' : '1.5px solid #CBD5E1',
                  backgroundColor: active ? '#F3E8FF' : '#FFFFFF',
                  color: active ? '#5B1861' : '#334155',
                  fontSize: '12.5px',
                  fontWeight: active ? '800' : '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span style={{
                  width: '15px', height: '15px', borderRadius: '4px',
                  border: active ? 'none' : '1.5px solid #94A3B8',
                  backgroundColor: active ? '#7B2082' : '#FFFFFF',
                  color: '#FFFFFF', fontSize: '10.5px', fontWeight: '900',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {active ? '✓' : ''}
                </span>
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. Star Rating */}
      {qType === 'star_rating' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div className="tfb-star-row">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= starDisplay;
              const selected = Number(value || 0) === star;
              return (
                <button
                  key={star}
                  type="button"
                  className={`tfb-star-btn${selected ? ' is-selected' : ''}`}
                  aria-label={`Rate ${star} out of 5`}
                  onClick={() => onChange(star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(0)}
                  style={{
                    width: '48px', height: '48px', borderRadius: '13px',
                    border: filled ? '2px solid #F59E0B' : '1.5px solid #CBD5E1',
                    backgroundColor: filled ? '#FFFBEB' : '#ffffff',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', padding: 0
                  }}
                >
                  <Star size={25} color={filled ? '#F59E0B' : '#CBD5E1'} fill={filled ? '#F59E0B' : 'none'} strokeWidth={2} />
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: '12px', fontWeight: '700', color: starDisplay ? '#B45309' : '#64748B' }}>
            {starDisplay ? `${starDisplay} / 5 — ${STAR_LABELS[starDisplay]}` : 'Tap a star to rate (1 = Lowest, 5 = Highest)'}
          </span>
        </div>
      )}

      {/* 5. Short Answer */}
      {qType === 'short_answer' && (
        <input
          type="text"
          className="tfb-input"
          maxLength={400}
          placeholder={q.placeholder || 'Type your answer...'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {/* 6. Paragraph */}
      {qType === 'paragraph' && (
        <textarea
          rows={4}
          className="tfb-input"
          maxLength={1500}
          placeholder={q.placeholder || 'Write your answer here...'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          style={{ minHeight: '104px', resize: 'vertical', lineHeight: 1.5 }}
        />
      )}

      {/* 7. Email */}
      {qType === 'email' && (
        <input
          type="email"
          className="tfb-input"
          maxLength={160}
          placeholder={q.placeholder || 'name@example.com'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {/* 8. Date */}
      {qType === 'date' && (
        <input
          type="date"
          className="tfb-input"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {extraAfterInput}
    </div>
  );
}

const initialBaseForm = (defaultFleet = 'University') => ({
  submission_type: 'New Feedback',
  fleet: defaultFleet,
  vehicle_no: '',
  custom_vehicle_no: '',
  route: '',
  boarding_point: '',
  custom_boarding_point: '',
  travel_date: new Date().toISOString().slice(0, 10),
  email: '',
  student_name: '',
  roll_no: ''
});

export default function TransportFeedbackFormPage() {
  const [options, setOptions] = useState({
    fleet_items: DEFAULT_FLEET_ITEMS,
    fleets: DEFAULT_FLEET_ITEMS.map((f) => f.name),
    routes: [],
    submission_types: ['New Feedback', 'Repeated'],
    vehicles_by_fleet: {},
    bus_fields: [],
    student_fields: [],
    questions: []
  });
  const [loadingOpts, setLoadingOpts] = useState(true);
  const [form, setForm] = useState(() => initialBaseForm('University'));
  const [answers, setAnswers] = useState({});
  const [useCustomBus, setUseCustomBus] = useState(false);
  const [useCustomStop, setUseCustomStop] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedInfo, setSubmittedInfo] = useState(null);
  const [scannedHint, setScannedHint] = useState(null);
  const [currentStep, setCurrentStep] = useState(1); // 1 = Bus Details, 2 = Student Details, 3 = Your Feedback
  const [safeDrivingIssue, setSafeDrivingIssue] = useState('');
  const [safeDrivingRemark, setSafeDrivingRemark] = useState('');
  const [onTimeIssue, setOnTimeIssue] = useState('');
  const [onTimeRemark, setOnTimeRemark] = useState('');
  const [seatsRemark, setSeatsRemark] = useState('');
  const [changesRemark, setChangesRemark] = useState('');
  const [overallRatingRemark, setOverallRatingRemark] = useState('');
  const [damageType, setDamageType] = useState('No');
  const [damageRemark, setDamageRemark] = useState('');
  const [damageImageUrl, setDamageImageUrl] = useState('');
  const [damagePreviewUrl, setDamagePreviewUrl] = useState('');
  const [damageFileName, setDamageFileName] = useState('');
  const [uploadingDamage, setUploadingDamage] = useState(false);
  const [damageUploadErr, setDamageUploadErr] = useState('');
  const scrollWrapRef = useRef(null);
  const damagePreviewRef = useRef('');

  useEffect(() => {
    damagePreviewRef.current = damagePreviewUrl;
  }, [damagePreviewUrl]);

  useEffect(() => () => {
    if (damagePreviewRef.current) {
      URL.revokeObjectURL(damagePreviewRef.current);
    }
  }, []);

  const clearDamageImage = () => {
    if (damagePreviewUrl) URL.revokeObjectURL(damagePreviewUrl);
    setDamagePreviewUrl('');
    setDamageImageUrl('');
    setDamageFileName('');
    setDamageUploadErr('');
  };

  const handleDamageImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDamageUploadErr('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setDamageUploadErr('Please upload a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setDamageUploadErr('Image size must be 5 MB or less.');
      return;
    }
    const localObjUrl = URL.createObjectURL(file);
    if (damagePreviewUrl) URL.revokeObjectURL(damagePreviewUrl);
    setDamagePreviewUrl(localObjUrl);
    setDamageFileName(file.name);
    setUploadingDamage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/transport/feedback/upload-damage-image', {
        method: 'POST',
        body: fd
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not upload image.');
      setDamageImageUrl(data.image_url || '');
    } catch (err) {
      URL.revokeObjectURL(localObjUrl);
      setDamagePreviewUrl('');
      setDamageFileName('');
      setDamageImageUrl('');
      setDamageUploadErr(err.message || 'Image upload failed. Please try again.');
    } finally {
      setUploadingDamage(false);
    }
  };

  useEffect(() => {
    document.title = 'Transport Student Feedback • Rathinam Global University';
    let qrFleet = '';
    let qrBus = '';
    try {
      const hashStr = window.location.hash || '';
      const qIdx = hashStr.indexOf('?');
      if (qIdx >= 0) {
        const sp = new URLSearchParams(hashStr.slice(qIdx + 1));
        qrFleet = (sp.get('fleet') || '').trim();
        qrBus = (sp.get('bus') || '').trim();
      }
    } catch {
      qrFleet = '';
      qrBus = '';
    }

    let mounted = true;
    fetch('/api/transport/feedback/form-options')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        const rawFleetItems = Array.isArray(data.fleet_items) && data.fleet_items.length
          ? data.fleet_items
          : (Array.isArray(data.fleets) && data.fleets.length
              ? data.fleets.map((n) => ({ name: n, label: n }))
              : DEFAULT_FLEET_ITEMS);
        const uniOnlyFleets = rawFleetItems.filter(
          (fl) => String(fl.name || '').trim().toLowerCase() === 'university'
        );
        const fleetItems = uniOnlyFleets.length ? uniOnlyFleets : DEFAULT_FLEET_ITEMS;
        const vbf = data.vehicles_by_fleet || {};
        setOptions({
          fleet_items: fleetItems,
          fleets: fleetItems.map((f) => f.name),
          routes: Array.isArray(data.routes) ? data.routes : [],
          submission_types: Array.isArray(data.submission_types) && data.submission_types.length ? data.submission_types : ['New Feedback', 'Repeated'],
          vehicles_by_fleet: vbf,
          bus_fields: Array.isArray(data.bus_fields) ? data.bus_fields : [],
          student_fields: Array.isArray(data.student_fields) ? data.student_fields : [],
          questions: Array.isArray(data.questions) ? data.questions : []
        });

        const matchedFleet = qrFleet
          ? fleetItems.find((f) => f.name.toLowerCase() === qrFleet.toLowerCase())
          : null;
        const chosenFleet = matchedFleet
          ? matchedFleet.name
          : (fleetItems[0]?.name || 'University');

        let matchedBus = null;
        if (qrBus) {
          const list = vbf[chosenFleet] || [];
          matchedBus = list.find((v) => String(v.vehicle_no || '').trim().toLowerCase() === qrBus.toLowerCase()) || null;
          if (!matchedBus) {
            for (const fItem of fleetItems) {
              const found = (vbf[fItem.name] || []).find(
                (v) => String(v.vehicle_no || '').trim().toLowerCase() === qrBus.toLowerCase()
              );
              if (found) {
                matchedBus = { ...found, _fleet: fItem.name, _fleetLabel: fItem.label };
                break;
              }
            }
          }
        }

        if (matchedBus) {
          const finalFleet = matchedBus._fleet || chosenFleet;
          const fObj = fleetItems.find((f) => f.name === finalFleet);
          setUseCustomBus(false);
          setForm((prev) => ({
            ...prev,
            fleet: finalFleet,
            vehicle_no: matchedBus.vehicle_no,
            custom_vehicle_no: '',
            route: matchedBus.route || ''
          }));
          setScannedHint({
            bus: matchedBus.vehicle_no,
            fleetLabel: fObj?.label || finalFleet,
            route: matchedBus.route || ''
          });
        } else {
          setForm((prev) => ({
            ...prev,
            fleet: matchedFleet ? matchedFleet.name : (fleetItems.some((f) => f.name === prev.fleet) ? prev.fleet : fleetItems[0].name)
          }));
          if (qrBus) {
            setUseCustomBus(true);
            setUseCustomStop(true);
            setForm((prev) => ({ ...prev, custom_vehicle_no: qrBus }));
            setScannedHint({ bus: qrBus, fleetLabel: matchedFleet?.label || chosenFleet, route: '' });
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingOpts(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const fleetVehicles = useMemo(() => {
    return options.vehicles_by_fleet?.[form.fleet] || [];
  }, [options.vehicles_by_fleet, form.fleet]);

  const selectedBusObj = useMemo(() => {
    if (useCustomBus || !form.vehicle_no) return null;
    return fleetVehicles.find((v) => v.vehicle_no === form.vehicle_no) || null;
  }, [fleetVehicles, form.vehicle_no, useCustomBus]);

  const busStops = selectedBusObj?.boarding_points || [];

  const handleFleetChange = (nextFleet) => {
    setForm((prev) => ({
      ...prev,
      fleet: nextFleet,
      vehicle_no: '',
      custom_vehicle_no: '',
      route: '',
      boarding_point: '',
      custom_boarding_point: ''
    }));
    setUseCustomBus(false);
    setUseCustomStop(false);
  };

  const handleBusSelect = (val) => {
    if (val === '__OTHER__') {
      setUseCustomBus(true);
      setUseCustomStop(true);
      setForm((prev) => ({ ...prev, vehicle_no: '', route: '', boarding_point: '', custom_boarding_point: '' }));
      return;
    }
    setUseCustomBus(false);
    setUseCustomStop(false);
    const matched = fleetVehicles.find((v) => v.vehicle_no === val);
    setForm((prev) => ({
      ...prev,
      vehicle_no: val,
      custom_vehicle_no: '',
      route: (matched?.route || '').toUpperCase(),
      boarding_point: '',
      custom_boarding_point: ''
    }));
  };

  const handleRouteSelect = (routeVal) => {
    if (errorMsg) setErrorMsg('');
    if (routeVal === '__OTHER__') {
      setUseCustomBus(true);
      setUseCustomStop(true);
      setForm((prev) => ({
        ...prev,
        vehicle_no: '',
        custom_vehicle_no: '',
        route: '',
        boarding_point: '',
        custom_boarding_point: ''
      }));
      return;
    }
    const targetUpper = String(routeVal || '').trim().toUpperCase();
    const useCleanRoutes = Array.isArray(options.routes) && options.routes.length > 0;
    const matching = useCleanRoutes
      ? []
      : fleetVehicles.filter(
          (v) => String(v.route || '').trim().toUpperCase() === targetUpper
        );
    setUseCustomBus(false);
    setUseCustomStop(false);
    setForm((prev) => ({
      ...prev,
      route: targetUpper,
      vehicle_no: matching.length === 1 ? matching[0].vehicle_no : '',
      custom_vehicle_no: '',
      boarding_point: '',
      custom_boarding_point: ''
    }));
  };

  const handleStopSelect = (val) => {
    if (val === '__OTHER__') {
      setUseCustomStop(true);
      setForm((prev) => ({ ...prev, boarding_point: '' }));
      return;
    }
    setUseCustomStop(false);
    setForm((prev) => ({ ...prev, boarding_point: val, custom_boarding_point: '' }));
  };

  const goToStep = (nextStep) => {
    setErrorMsg('');
    setCurrentStep(nextStep);
    if (scrollWrapRef.current) {
      scrollWrapRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const validateSectionFields = (fields) => {
    for (const f of fields) {
      if (!f.is_required) continue;
      const qk = f.question_key;
      if (qk === 'sys_fleet') {
        if (!form.fleet) return `Please select ${f.question_text}.`;
      } else if (qk === 'sys_vehicle_no') {
        const v = useCustomBus ? form.custom_vehicle_no.trim() : form.vehicle_no.trim();
        if (!v) return `Please select or enter ${f.question_text}.`;
      } else if (qk === 'sys_route') {
        if (!form.route.trim()) return `Please enter ${f.question_text}.`;
      } else if (qk === 'sys_boarding_point') {
        const s = useCustomStop ? form.custom_boarding_point.trim() : form.boarding_point.trim();
        if (!s) return `Please select or enter ${f.question_text}.`;
      } else if (qk === 'sys_travel_date') {
        if (!form.travel_date) return `Please choose ${f.question_text}.`;
      } else if (qk === 'sys_email') {
        const ev = form.email.trim();
        if (!ev || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ev)) return `Please enter a valid ${f.question_text} address.`;
      } else if (qk === 'sys_student_name') {
        if (!form.student_name.trim()) return `Please enter your ${f.question_text}.`;
      } else if (qk === 'sys_roll_no') {
        if (!form.roll_no.trim()) return `Please enter your ${f.question_text}.`;
      } else {
        const val = answers[qk];
        const empty =
          val === undefined ||
          val === null ||
          val === '' ||
          (Array.isArray(val) && val.length === 0) ||
          (f.question_type === 'star_rating' && Number(val) < 1);
        if (empty) return `Please complete: "${f.question_text}"`;
        if (f.question_type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(val).trim())) {
          return `Please enter a valid email for: "${f.question_text}"`;
        }
      }
    }
    return '';
  };

  const activeBusFields = options.bus_fields.length > 0
    ? options.bus_fields.filter((f) => f.question_key !== 'sys_vehicle_no')
    : [
        { question_key: 'sys_fleet', question_text: 'BUS Fleet / Institution', question_type: 'dropdown', is_required: true },
        { question_key: 'sys_route', question_text: 'Route Name', question_type: 'short_answer', placeholder: 'Select your route name', is_required: true },
        { question_key: 'sys_boarding_point', question_text: 'Boarding Point / Stop', question_type: 'dropdown', placeholder: 'e.g. Gandhipuram, Singanallur', is_required: false },
        { question_key: 'sys_travel_date', question_text: 'Travel Date', question_type: 'date', is_required: false }
      ];

  const activeStudentFields = options.student_fields.length > 0 ? options.student_fields : [
    { question_key: 'sys_email', question_text: 'Email', question_type: 'email', placeholder: 'student@rathinam.in', is_required: true },
    { question_key: 'sys_student_name', question_text: 'Name', question_type: 'short_answer', placeholder: 'Enter your full name', is_required: true },
    { question_key: 'sys_roll_no', question_text: 'Roll No', question_type: 'short_answer', placeholder: 'Enter your roll number', is_required: true }
  ];

  const handleNextFromStep1 = () => {
    if (!form.route.trim()) {
      setErrorMsg('Please select or enter a Route Name before continuing.');
      return;
    }
    const err = validateSectionFields(activeBusFields);
    if (err) {
      setErrorMsg(err);
      return;
    }
    goToStep(2);
  };

  const handleNextFromStep2 = () => {
    const err = validateSectionFields(activeStudentFields);
    if (err) {
      setErrorMsg(err);
      return;
    }
    goToStep(3);
  };

  const handleSubmit = async () => {
    setErrorMsg('');
    if (!form.route.trim()) {
      goToStep(1);
      setErrorMsg('Please select or enter a Route Name before submitting.');
      return;
    }
    const busErr = validateSectionFields(activeBusFields);
    if (busErr) {
      goToStep(1);
      setErrorMsg(busErr);
      return;
    }
    const stuErr = validateSectionFields(activeStudentFields);
    if (stuErr) {
      goToStep(2);
      setErrorMsg(stuErr);
      return;
    }
    const fbErr = validateSectionFields(options.questions);
    if (fbErr) {
      setErrorMsg(fbErr);
      return;
    }

    if (isLowAnswer(answers.q_safe_driving) && !safeDrivingIssue) {
      setErrorMsg('Please select the safety / driving issue type (under "Do you feel safe during travel...").');
      return;
    }
    if (isLowAnswer(answers.q_on_time) && !onTimeIssue) {
      setErrorMsg('Please select the delay / punctuality issue type (under "Does the bus arrive and leave on time...").');
      return;
    }
    if (isNonYesAnswer(answers.q_sufficient_seats) && !seatsRemark.trim()) {
      setErrorMsg('Please enter the reason for your seating space answer (Question 4).');
      return;
    }
    if (isNonYesAnswer(answers.q_changes_communicated) && !changesRemark.trim()) {
      setErrorMsg('Please enter the reason for your route / schedule change communication answer (Question 5).');
      return;
    }
    if (isOverallLowStar(answers.rating_overall) && !overallRatingRemark.trim()) {
      setErrorMsg(`Please enter the reason for your ${answers.rating_overall}-star overall satisfaction rating (Question 6).`);
      return;
    }
    if (damageType !== 'No' && !damageRemark.trim()) {
      setErrorMsg('Please enter a remark describing the vehicle damage.');
      return;
    }
    if (uploadingDamage) {
      setErrorMsg('Please wait for the vehicle damage image upload to finish.');
      return;
    }

    const finalVehicleNo = useCustomBus ? form.custom_vehicle_no.trim() : form.vehicle_no.trim();
    const finalStop = useCustomStop ? form.custom_boarding_point.trim() : form.boarding_point.trim();

    setSubmitting(true);
    try {
      const asLegacyStr = (v) => {
        if (v === undefined || v === null) return '';
        if (Array.isArray(v)) return v.join(', ');
        return String(v);
      };
      const parsedOverall = Number(answers.rating_overall);
      const safeOverall =
        Number.isFinite(parsedOverall) && parsedOverall >= 1 && parsedOverall <= 5
          ? Math.round(parsedOverall)
          : null;

      const mergedAnswers = { ...answers };
      if (isNonYesAnswer(answers.q_sufficient_seats)) {
        mergedAnswers.seats_remark = seatsRemark.trim();
      } else {
        delete mergedAnswers.seats_remark;
      }
      if (isNonYesAnswer(answers.q_changes_communicated)) {
        mergedAnswers.changes_remark = changesRemark.trim();
      } else {
        delete mergedAnswers.changes_remark;
      }
      if (isOverallLowStar(answers.rating_overall)) {
        mergedAnswers.overall_rating_remark = overallRatingRemark.trim();
      } else {
        delete mergedAnswers.overall_rating_remark;
      }

      const payload = {
        submission_type: form.submission_type,
        fleet: form.fleet,
        vehicle_no: finalVehicleNo,
        route: form.route.trim(),
        boarding_point: finalStop,
        travel_date: form.travel_date,
        email: form.email.trim(),
        student_name: form.student_name.trim(),
        roll_no: form.roll_no.trim(),
        q_on_time: asLegacyStr(answers.q_on_time),
        q_safe_driving: asLegacyStr(answers.q_safe_driving),
        q_polite_staff: asLegacyStr(answers.q_polite_staff),
        q_sufficient_seats: asLegacyStr(answers.q_sufficient_seats),
        q_changes_communicated: asLegacyStr(answers.q_changes_communicated),
        rating_overall: safeOverall,
        comments: asLegacyStr(answers.comments),
        custom_answers: mergedAnswers,
        safe_driving_issue: isLowAnswer(answers.q_safe_driving) ? safeDrivingIssue : '',
        safe_driving_remark: isLowAnswer(answers.q_safe_driving) ? safeDrivingRemark.trim() : '',
        on_time_issue: isLowAnswer(answers.q_on_time) ? onTimeIssue : '',
        on_time_remark: isLowAnswer(answers.q_on_time) ? onTimeRemark.trim() : '',
        vehicle_damage_type: damageType,
        vehicle_damage_remark: damageType !== 'No' ? damageRemark.trim() : '',
        vehicle_damage_image: damageType !== 'No' ? damageImageUrl : ''
      };

      const res = await fetch('/api/transport/feedback/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.detail)
          ? data.detail.map((d) => d?.msg || String(d)).join('; ')
          : (typeof data.detail === 'string' && data.detail ? data.detail : 'Could not submit feedback. Please try again.');
        throw new Error(msg);
      }
      setSubmittedInfo({
        ticket_ref: data.ticket_ref || 'TFB-SUBMITTED',
        submission_type: form.submission_type,
        fleet: form.fleet,
        vehicle_no: finalVehicleNo || 'Not specified',
        student_name: form.student_name.trim(),
        roll_no: form.roll_no.trim(),
        email: form.email.trim(),
        rating_overall: answers.rating_overall || null
      });
      if (scrollWrapRef.current) {
        scrollWrapRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setErrorMsg(err.message || 'Submission failed. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (currentStep === 1) {
      handleNextFromStep1();
      return;
    }
    if (currentStep === 2) {
      handleNextFromStep2();
      return;
    }
    handleSubmit();
  };

  const resetForm = () => {
    setForm(initialBaseForm(options.fleet_items[0]?.name || 'University'));
    setAnswers({});
    setSafeDrivingIssue('');
    setSafeDrivingRemark('');
    setOnTimeIssue('');
    setOnTimeRemark('');
    setSeatsRemark('');
    setChangesRemark('');
    setOverallRatingRemark('');
    setDamageType('No');
    setDamageRemark('');
    clearDamageImage();
    setUseCustomBus(false);
    setUseCustomStop(false);
    setErrorMsg('');
    setSubmittedInfo(null);
    setCurrentStep(1);
    if (scrollWrapRef.current) {
      scrollWrapRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const activeFleetLabel = options.fleet_items.find((f) => f.name === form.fleet)?.label || form.fleet;
  const activeBusDisplay = useCustomBus ? form.custom_vehicle_no.trim() : form.vehicle_no;

  return (
    <div ref={scrollWrapRef} className="tfb-page">
      <div className="tfb-ambient" aria-hidden="true">
        <div className="tfb-orb tfb-orb-1" />
        <div className="tfb-orb tfb-orb-2" />
      </div>

      <div className="tfb-shell">
        {/* Brand Header Card: Full RGU Logo + 4-Color Segmented Bar + Solid Purple Hero */}
        <header className="tfb-brand-card">
          <div className="tfb-logo-wrap">
            <img
              src={getAssetUrl('rgu_logo_white_bg.png')}
              alt="Rathinam Global University — NAAC A++"
              className="tfb-logo-img"
            />
          </div>
          <div className="tfb-spectrum-bar">
            <span className="tfb-spec-orange" />
            <span className="tfb-spec-blue" />
            <span className="tfb-spec-green" />
            <span className="tfb-spec-purple" />
          </div>
          <div className="tfb-hero-band">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{
                fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.06em', textTransform: 'uppercase',
                backgroundColor: '#F9BE7A', color: '#4A1544', padding: '3px 11px', borderRadius: '9999px'
              }}>
                Student Feedback
              </span>
              <span style={{
                fontSize: '11px', fontWeight: '600', color: '#F3E8F2',
                padding: '2.5px 10px', borderRadius: '9999px',
                border: '1px solid rgba(255,255,255,0.42)',
                backgroundColor: 'rgba(255,255,255,0.08)'
              }}>
                Takes about 30 sec
              </span>
            </div>
            <h1 style={{ margin: '2px 0 0 0', fontSize: 'clamp(21px, 4.5vw, 26px)', fontWeight: '900', letterSpacing: '-0.02em', lineHeight: 1.18 }}>
              Transport Service Feedback
            </h1>
            <p style={{ margin: 0, fontSize: '13px', color: '#F2DFEF', fontWeight: '500' }}>
              Campus Bus Operations · Your voice helps us improve every ride
            </p>
          </div>
        </header>

        {submittedInfo ? (
          <div className="tfb-success-card">
            <div className="tfb-success-ring">
              <CheckCircle2 size={42} color="#18A058" strokeWidth={2.2} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '23px', fontWeight: '900', color: '#14245C' }}>
                Thank You for Your Feedback!
              </h2>
              <p style={{ margin: '6px 0 0 0', fontSize: '13.5px', color: '#64748B', maxWidth: '460px', lineHeight: 1.5 }}>
                Your response has been saved securely and shared with the Campus Transport Operations team.
              </p>
            </div>
            <div style={{
              width: '100%', maxWidth: '460px', backgroundColor: '#F8FAFC', borderRadius: '16px',
              border: '1px solid #E2E8F0', padding: '16px 18px',
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', textAlign: 'left', fontSize: '13px'
            }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Reference ID</div>
                <div style={{ fontWeight: '900', color: '#7B2082', fontSize: '16px' }}>{submittedInfo.ticket_ref}</div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Remark Type</div>
                <div style={{ fontWeight: '800', color: submittedInfo.submission_type === 'Repeated' ? '#B45309' : '#1E3A8A' }}>
                  {submittedInfo.submission_type}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Student / Roll No</div>
                <div style={{ fontWeight: '700', color: '#0F172A' }}>{submittedInfo.student_name} ({submittedInfo.roll_no})</div>
              </div>
              {submittedInfo.rating_overall && (
                <div>
                  <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Overall Rating</div>
                  <div style={{ fontWeight: '800', color: '#B45309' }}>{submittedInfo.rating_overall} / 5 ★</div>
                </div>
              )}
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Fleet / Bus</div>
                <div style={{ fontWeight: '700', color: '#0F172A' }}>{submittedInfo.fleet} · {submittedInfo.vehicle_no}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="tfb-cta-btn"
              style={{
                marginTop: '6px', minHeight: '46px', padding: '10px 26px', borderRadius: '9999px',
                background: 'linear-gradient(135deg, #14245C 0%, #7B2082 100%)',
                color: '#ffffff', fontSize: '13.5px', fontWeight: '800',
                display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', border: 'none',
                boxShadow: '0 8px 20px rgba(20, 36, 92, 0.22)'
              }}
            >
              <RotateCcw size={15} /> <span>Submit Another Response</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {errorMsg && (
              <div
                className="tfb-error-banner"
                style={{
                  padding: '12px 16px', borderRadius: '13px', backgroundColor: '#FEF2F2',
                  border: '1.5px solid #FECACA', color: '#991B1B', fontSize: '13px', fontWeight: '700',
                  display: 'flex', alignItems: 'center', gap: '8px'
                }}
              >
                <AlertCircle size={17} style={{ flexShrink: 0 }} /> <span>{errorMsg}</span>
              </div>
            )}

            {/* SECTION 1: Bus Details */}
            {currentStep === 1 && (
              <section key="step-1" className="tfb-section-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '4px' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '11px',
                    backgroundColor: '#E8F4FC', color: '#1E5B7D',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <Bus size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#74236C' }}>Bus Details</h2>
                    <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 1 of 3 · Fleet, bus, route and travel date</p>
                  </div>
                </div>

                {scannedHint && (
                  <div
                    className="tfb-qr-banner"
                    style={{
                      display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap',
                      padding: '10px 14px', borderRadius: '12px',
                      backgroundColor: '#E4F6EC', border: '1px solid #86EFAC',
                      color: '#0F6B3A', fontSize: '12.5px', fontWeight: '700'
                    }}
                  >
                    <Bus size={15} />
                    <span>
                      QR Auto-Filled: <strong>{scannedHint.bus}</strong> ({scannedHint.fleetLabel})
                      {scannedHint.route ? ` · ${scannedHint.route}` : ''}
                    </span>
                  </div>
                )}

                {activeBusFields.map((f, idx) => {
                  const qk = f.question_key;
                  const reqStar = f.is_required ? <span style={{ color: '#DC2626' }}>*</span> : null;
                  if (qk === 'sys_fleet') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-fleet-select">{f.question_text} {reqStar}</label>
                        <select
                          id="tfb-fleet-select"
                          className="tfb-input"
                          required={f.is_required}
                          value={form.fleet}
                          onChange={(e) => handleFleetChange(e.target.value)}
                          style={{ fontWeight: '600' }}
                        >
                          {options.fleet_items.map((fl) => (
                            <option key={fl.name} value={fl.name}>{fl.label || fl.name}</option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  if (qk === 'sys_vehicle_no') {
                    return null;
                  }
                  if (qk === 'sys_route') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-route">
                          {f.question_text} <span style={{ color: '#DC2626' }}>*</span>
                        </label>
                        <RouteSearchDropdown
                          id="tfb-route"
                          routes={options.routes}
                          vehicles={fleetVehicles}
                          selectedRoute={form.route}
                          useCustomRoute={useCustomBus}
                          onSelectRoute={handleRouteSelect}
                        />
                        {useCustomBus && (
                          <input
                            type="text"
                            className="tfb-input"
                            required
                            placeholder="TYPE YOUR ROUTE NAME"
                            value={form.route}
                            onChange={(e) => {
                              if (errorMsg) setErrorMsg('');
                              setForm((p) => ({ ...p, route: e.target.value.toUpperCase() }));
                            }}
                            style={{ marginTop: '8px', fontWeight: '600', textTransform: 'uppercase' }}
                          />
                        )}
                      </div>
                    );
                  }
                  if (qk === 'sys_boarding_point') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-stop">
                          <MapPin size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                          {f.question_text} {reqStar}
                        </label>
                        {busStops.length > 0 ? (
                          <>
                            <select
                              id="tfb-stop"
                              className="tfb-input"
                              value={useCustomStop ? '__OTHER__' : form.boarding_point}
                              onChange={(e) => handleStopSelect(e.target.value)}
                            >
                              <option value="">-- Select Boarding Stop --</option>
                              {busStops.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                              <option value="__OTHER__">Other Stop (Type Manually)</option>
                            </select>
                            {useCustomStop && (
                              <input
                                type="text"
                                className="tfb-input"
                                placeholder="Enter your boarding stop"
                                value={form.custom_boarding_point}
                                onChange={(e) => setForm((p) => ({ ...p, custom_boarding_point: e.target.value }))}
                                style={{ marginTop: '8px' }}
                              />
                            )}
                          </>
                        ) : (
                          <input
                            id="tfb-stop"
                            type="text"
                            className="tfb-input"
                            placeholder={f.placeholder || 'e.g. Gandhipuram, Singanallur'}
                            value={form.boarding_point}
                            onChange={(e) => setForm((p) => ({ ...p, boarding_point: e.target.value }))}
                          />
                        )}
                      </div>
                    );
                  }
                  if (qk === 'sys_travel_date') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-date">
                          <Calendar size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                          {f.question_text} {reqStar}
                        </label>
                        <input
                          id="tfb-date"
                          type="date"
                          className="tfb-input"
                          value={form.travel_date}
                          onChange={(e) => setForm((p) => ({ ...p, travel_date: e.target.value }))}
                        />
                      </div>
                    );
                  }
                  return (
                    <DynamicQuestionField
                      key={qk}
                      q={f}
                      number={idx + 1}
                      value={answers[qk]}
                      onChange={(val) => setAnswers((prev) => ({ ...prev, [qk]: val }))}
                      compact
                    />
                  );
                })}

                <div style={{ paddingTop: '6px' }}>
                  <button
                    type="button"
                    className="tfb-cta-btn"
                    onClick={handleNextFromStep1}
                    style={{
                      width: '100%', minHeight: '48px', padding: '12px 24px', borderRadius: '12px',
                      backgroundColor: '#74236C',
                      color: '#FFFFFF', fontSize: '14.5px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      cursor: 'pointer', border: 'none',
                      boxShadow: '0 6px 18px rgba(116, 35, 108, 0.24)'
                    }}
                  >
                    <span>Next: Student Details</span>
                    <ArrowRight size={17} color="#F9BE7A" />
                  </button>
                </div>
              </section>
            )}

            {/* SECTION 2: Student Details */}
            {currentStep === 2 && (
              <section key="step-2" className="tfb-section-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '4px' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '11px',
                    backgroundColor: '#FEF1E4', color: '#C2590A',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <User size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#74236C' }}>Student Details</h2>
                    <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 2 of 3 · All starred (*) fields are required</p>
                  </div>
                </div>

                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px',
                  padding: '10px 14px', borderRadius: '11px', backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE',
                  fontSize: '12px', color: '#14245C', fontWeight: '700'
                }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Bus size={14} color="#1E9AD6" />
                    <span>{activeFleetLabel}{activeBusDisplay ? ` · ${activeBusDisplay}` : ''}{form.route ? ` · ${form.route}` : ''}</span>
                  </span>
                  <button type="button" onClick={() => goToStep(1)} style={{ background: 'none', border: 'none', color: '#7B2082', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>
                    Change Bus
                  </button>
                </div>

                {activeStudentFields.map((f, idx) => {
                  const qk = f.question_key;
                  const reqStar = f.is_required ? <span style={{ color: '#DC2626' }}>*</span> : null;
                  if (qk === 'sys_email') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-email">
                          <Mail size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                          {f.question_text} {reqStar}
                        </label>
                        <input
                          id="tfb-email"
                          type="email"
                          className="tfb-input"
                          required={f.is_required}
                          maxLength={160}
                          placeholder={f.placeholder || 'student@rathinam.in'}
                          value={form.email}
                          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        />
                      </div>
                    );
                  }
                  if (qk === 'sys_student_name') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-name">
                          <User size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                          {f.question_text} {reqStar}
                        </label>
                        <input
                          id="tfb-name"
                          type="text"
                          className="tfb-input"
                          required={f.is_required}
                          maxLength={120}
                          placeholder={f.placeholder || 'Enter your full name'}
                          value={form.student_name}
                          onChange={(e) => setForm((p) => ({ ...p, student_name: e.target.value }))}
                        />
                      </div>
                    );
                  }
                  if (qk === 'sys_roll_no') {
                    return (
                      <div key={qk}>
                        <label style={labelStyle} htmlFor="tfb-roll">
                          <Hash size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                          {f.question_text} {reqStar}
                        </label>
                        <input
                          id="tfb-roll"
                          type="text"
                          className="tfb-input"
                          required={f.is_required}
                          maxLength={80}
                          placeholder={f.placeholder || 'Enter your roll number'}
                          value={form.roll_no}
                          onChange={(e) => setForm((p) => ({ ...p, roll_no: e.target.value }))}
                        />
                      </div>
                    );
                  }
                  return (
                    <DynamicQuestionField
                      key={qk}
                      q={f}
                      number={idx + 1}
                      value={answers[qk]}
                      onChange={(val) => setAnswers((prev) => ({ ...prev, [qk]: val }))}
                      compact
                    />
                  );
                })}

                <div className="tfb-nav-row" style={{ paddingTop: '8px' }}>
                  <button
                    type="button"
                    className="tfb-choice-btn tfb-back-btn"
                    onClick={() => goToStep(1)}
                    style={{
                      minHeight: '48px', padding: '12px 18px', borderRadius: '12px',
                      backgroundColor: '#FFFFFF', color: '#74236C', border: '1.5px solid #D9DCE3',
                      fontSize: '14px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={16} /> <span>Back</span>
                  </button>
                  <button
                    type="button"
                    className="tfb-cta-btn"
                    onClick={handleNextFromStep2}
                    style={{
                      minHeight: '48px', padding: '12px 24px', borderRadius: '12px',
                      backgroundColor: '#74236C',
                      color: '#FFFFFF', fontSize: '14.5px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      cursor: 'pointer', border: 'none',
                      boxShadow: '0 6px 18px rgba(116, 35, 108, 0.24)'
                    }}
                  >
                    <span>Next: Your Feedback</span>
                    <ArrowRight size={17} color="#F9BE7A" />
                  </button>
                </div>
              </section>
            )}

            {/* FINAL SECTION: Your Feedback */}
            {currentStep === 3 && (
              <div key="step-3" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <section className="tfb-section-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '4px' }}>
                    <div style={{
                      width: '40px', height: '40px', borderRadius: '11px',
                      backgroundColor: '#EEF5DB', color: '#4E6B0E',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                      <ClipboardList size={20} />
                    </div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#74236C' }}>Your Feedback</h2>
                      <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 3 of 3 · Answer the questions below about your ride</p>
                    </div>
                  </div>

                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px',
                    padding: '10px 14px', borderRadius: '11px', backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE',
                    fontSize: '12px', color: '#14245C', fontWeight: '700'
                  }}>
                    <span>
                      {activeFleetLabel}{activeBusDisplay ? ` · ${activeBusDisplay}` : ''} · {form.student_name.trim()} ({form.roll_no.trim()})
                    </span>
                    <button type="button" onClick={() => goToStep(2)} style={{ background: 'none', border: 'none', color: '#7B2082', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>
                      Edit Details
                    </button>
                  </div>

                  {loadingOpts ? (
                    <div style={{ padding: '20px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>Loading questions...</div>
                  ) : options.questions.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>No active feedback questions configured yet.</div>
                  ) : (
                    <>
                      {options.questions.map((q, idx) => {
                        const isSuggestionsBlock = q.question_key === 'comments';
                        const subTypeSelector = isSuggestionsBlock ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <label
                              htmlFor="tfb-submission-type-select"
                              style={{ fontSize: '11.5px', fontWeight: '700', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                              <Repeat size={12} color="#7B2082" />
                              <span>Feedback Type (New / Repeated)</span>
                            </label>
                            <select
                              id="tfb-submission-type-select"
                              className="tfb-input"
                              value={form.submission_type}
                              onChange={(e) => setForm((p) => ({ ...p, submission_type: e.target.value }))}
                              style={{ fontWeight: '600' }}
                            >
                              {options.submission_types.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </div>
                        ) : null;
                        const isSafeLow = q.question_key === 'q_safe_driving' && isLowAnswer(answers.q_safe_driving);
                        const isOnTimeLow = q.question_key === 'q_on_time' && isLowAnswer(answers.q_on_time);
                        const isSeatsReason = q.question_key === 'q_sufficient_seats' && isNonYesAnswer(answers.q_sufficient_seats);
                        const isChangesReason = q.question_key === 'q_changes_communicated' && isNonYesAnswer(answers.q_changes_communicated);
                        const isOverallReason = q.question_key === 'rating_overall' && isOverallLowStar(answers.rating_overall);

                        const reasonTone = (val, isStar = false) => {
                          if (isStar) {
                            return Number(val) <= 2
                              ? { bg: '#FEF2F2', border: '#FCA5A5', color: '#991B1B' }
                              : { bg: '#FFFBEB', border: '#FCD34D', color: '#92400E' };
                          }
                          const low = String(val || '').trim().toLowerCase();
                          if (low === 'no') return { bg: '#FEF2F2', border: '#FCA5A5', color: '#991B1B' };
                          if (low === 'no changes') return { bg: '#EAF0FF', border: '#93C5FD', color: '#1E3A8A' };
                          return { bg: '#FFFBEB', border: '#FCD34D', color: '#92400E' };
                        };

                        const conditionalFollowUp = isSafeLow ? (
                          <div style={{
                            marginTop: '4px', padding: '12px 13px', borderRadius: '11px',
                            backgroundColor: '#FEF2F2', border: '1.5px solid #FCA5A5',
                            display: 'flex', flexDirection: 'column', gap: '9px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: '#991B1B' }}>
                              <AlertTriangle size={14} />
                              <span>Please tell us the safety / driving issue *</span>
                            </div>
                            <select
                              id="tfb-safe-issue"
                              className="tfb-input"
                              required
                              value={safeDrivingIssue}
                              onChange={(e) => {
                                if (errorMsg) setErrorMsg('');
                                setSafeDrivingIssue(e.target.value);
                              }}
                              style={{ fontWeight: '600', borderColor: '#FCA5A5', backgroundColor: '#FFFFFF' }}
                            >
                              <option value="">-- Select Safety / Driving Issue --</option>
                              {SAFE_DRIVING_ISSUES.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                            <textarea
                              id="tfb-safe-remark"
                              rows={2}
                              maxLength={1000}
                              className="tfb-input"
                              placeholder="Write your remark about the driver / safety concern..."
                              value={safeDrivingRemark}
                              onChange={(e) => setSafeDrivingRemark(e.target.value)}
                              style={{ minHeight: '68px', resize: 'vertical', borderColor: '#FCA5A5', backgroundColor: '#FFFFFF' }}
                            />
                          </div>
                        ) : isOnTimeLow ? (
                          <div style={{
                            marginTop: '4px', padding: '12px 13px', borderRadius: '11px',
                            backgroundColor: '#FFFBEB', border: '1.5px solid #FCD34D',
                            display: 'flex', flexDirection: 'column', gap: '9px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: '#92400E' }}>
                              <AlertTriangle size={14} />
                              <span>Please select the delay / punctuality issue *</span>
                            </div>
                            <select
                              id="tfb-ontime-issue"
                              className="tfb-input"
                              required
                              value={onTimeIssue}
                              onChange={(e) => {
                                if (errorMsg) setErrorMsg('');
                                setOnTimeIssue(e.target.value);
                              }}
                              style={{ fontWeight: '600', borderColor: '#FCD34D', backgroundColor: '#FFFFFF' }}
                            >
                              <option value="">-- Select Delay / Punctuality Issue --</option>
                              {ON_TIME_ISSUES.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                            <textarea
                              id="tfb-ontime-remark"
                              rows={2}
                              maxLength={1000}
                              className="tfb-input"
                              placeholder="Write your remark (time delayed, breakdown spot, missed stop, etc.)..."
                              value={onTimeRemark}
                              onChange={(e) => setOnTimeRemark(e.target.value)}
                              style={{ minHeight: '68px', resize: 'vertical', borderColor: '#FCD34D', backgroundColor: '#FFFFFF' }}
                            />
                          </div>
                        ) : isSeatsReason ? (() => {
                          const rt = reasonTone(answers.q_sufficient_seats);
                          return (
                            <div style={{
                              marginTop: '4px', padding: '12px 13px', borderRadius: '11px',
                              backgroundColor: rt.bg, border: `1.5px solid ${rt.border}`,
                              display: 'flex', flexDirection: 'column', gap: '8px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: rt.color }}>
                                <AlertTriangle size={14} />
                                <span>Please type the reason (selected: {answers.q_sufficient_seats}) *</span>
                              </div>
                              <textarea
                                id="tfb-seats-remark"
                                rows={2}
                                required
                                autoFocus
                                maxLength={1000}
                                className="tfb-input"
                                placeholder="Tell us why seating space was not sufficient (e.g. overcrowded route, standing passengers, timing)..."
                                value={seatsRemark}
                                onChange={(e) => {
                                  if (errorMsg) setErrorMsg('');
                                  setSeatsRemark(e.target.value);
                                }}
                                style={{ minHeight: '68px', resize: 'vertical', borderColor: rt.border, backgroundColor: '#FFFFFF' }}
                              />
                            </div>
                          );
                        })() : isChangesReason ? (() => {
                          const rt = reasonTone(answers.q_changes_communicated);
                          return (
                            <div style={{
                              marginTop: '4px', padding: '12px 13px', borderRadius: '11px',
                              backgroundColor: rt.bg, border: `1.5px solid ${rt.border}`,
                              display: 'flex', flexDirection: 'column', gap: '8px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: rt.color }}>
                                <AlertTriangle size={14} />
                                <span>Please type the reason (selected: {answers.q_changes_communicated}) *</span>
                              </div>
                              <textarea
                                id="tfb-changes-remark"
                                rows={2}
                                required
                                autoFocus
                                maxLength={1000}
                                className="tfb-input"
                                placeholder="Tell us what route / schedule change was not communicated clearly or in advance..."
                                value={changesRemark}
                                onChange={(e) => {
                                  if (errorMsg) setErrorMsg('');
                                  setChangesRemark(e.target.value);
                                }}
                                style={{ minHeight: '68px', resize: 'vertical', borderColor: rt.border, backgroundColor: '#FFFFFF' }}
                              />
                            </div>
                          );
                        })() : isOverallReason ? (() => {
                          const rt = reasonTone(answers.rating_overall, true);
                          return (
                            <div style={{
                              marginTop: '4px', padding: '12px 13px', borderRadius: '11px',
                              backgroundColor: rt.bg, border: `1.5px solid ${rt.border}`,
                              display: 'flex', flexDirection: 'column', gap: '8px'
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '800', color: rt.color }}>
                                <AlertTriangle size={14} />
                                <span>Please tell us the reason for your {answers.rating_overall}-star rating *</span>
                              </div>
                              <textarea
                                id="tfb-overall-rating-remark"
                                rows={2}
                                required
                                autoFocus
                                maxLength={1000}
                                className="tfb-input"
                                placeholder="Share why you gave this rating so we can improve your transport experience..."
                                value={overallRatingRemark}
                                onChange={(e) => {
                                  if (errorMsg) setErrorMsg('');
                                  setOverallRatingRemark(e.target.value);
                                }}
                                style={{ minHeight: '68px', resize: 'vertical', borderColor: rt.border, backgroundColor: '#FFFFFF' }}
                              />
                            </div>
                          );
                        })() : null;
                        return (
                          <DynamicQuestionField
                            key={q.question_key}
                            q={q}
                            number={idx + 1}
                            value={answers[q.question_key]}
                            onChange={(val) => {
                              if (errorMsg) setErrorMsg('');
                              setAnswers((prev) => ({ ...prev, [q.question_key]: val }));
                              if (q.question_key === 'q_safe_driving' && !isLowAnswer(val)) {
                                setSafeDrivingIssue('');
                                setSafeDrivingRemark('');
                              }
                              if (q.question_key === 'q_on_time' && !isLowAnswer(val)) {
                                setOnTimeIssue('');
                                setOnTimeRemark('');
                              }
                              if (q.question_key === 'q_sufficient_seats' && !isNonYesAnswer(val)) {
                                setSeatsRemark('');
                              }
                              if (q.question_key === 'q_changes_communicated' && !isNonYesAnswer(val)) {
                                setChangesRemark('');
                              }
                              if (q.question_key === 'rating_overall' && !isOverallLowStar(val)) {
                                setOverallRatingRemark('');
                              }
                            }}
                            extraBeforeInput={subTypeSelector}
                            extraAfterInput={conditionalFollowUp}
                            delayMs={Math.min(idx * 45, 320)}
                          />
                        );
                      })}

                      {/* Vehicle Damage Inside / Outside (with Photo Upload & Remark) */}
                      <div
                        className="tfb-q-card"
                        style={{
                          padding: '16px',
                          borderRadius: '15px',
                          backgroundColor: damageType !== 'No' ? '#FFF7ED' : '#F8FAFC',
                          border: damageType !== 'No' ? '1.5px solid #FB923C' : '1px solid #E2E8F0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px'
                        }}
                      >
                        <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#2D1A2B', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: '23px', height: '23px', borderRadius: '7px',
                            backgroundColor: '#E85E1A', color: '#FFFFFF', flexShrink: 0
                          }}>
                            <Camera size={13} />
                          </span>
                          <span>Vehicle Damage Inside / Outside</span>
                        </div>

                        <div className="tfb-choice-grid cols-2">
                          {DAMAGE_TYPES.map((dt) => {
                            const active = damageType === dt.id;
                            return (
                              <button
                                key={dt.id}
                                type="button"
                                className="tfb-choice-btn"
                                aria-pressed={active}
                                onClick={() => {
                                  if (errorMsg) setErrorMsg('');
                                  setDamageType(dt.id);
                                  if (dt.id === 'No') {
                                    setDamageRemark('');
                                    clearDamageImage();
                                  }
                                }}
                                style={{
                                  minHeight: '42px', padding: '8px 12px', borderRadius: '10px',
                                  border: active ? `1.5px solid ${dt.id === 'No' ? '#18A058' : '#EA580C'}` : '1px solid #CBD5E1',
                                  backgroundColor: active ? (dt.id === 'No' ? '#E4F6EC' : '#FFEDD5') : '#FFFFFF',
                                  color: active ? (dt.id === 'No' ? '#0F6B3A' : '#9A3412') : '#334155',
                                  fontSize: '13px', fontWeight: active ? '800' : '600', cursor: 'pointer'
                                }}
                              >
                                {dt.label}
                              </button>
                            );
                          })}
                        </div>

                        {damageType !== 'No' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '2px' }}>
                            <div>
                              <label htmlFor="tfb-damage-remark" style={{ ...labelStyle, color: '#9A3412', marginBottom: '4px' }}>
                                Damage Remark ({damageType}) <span style={{ color: '#DC2626' }}>*</span>
                              </label>
                              <textarea
                                id="tfb-damage-remark"
                                rows={2}
                                required
                                maxLength={1000}
                                className="tfb-input"
                                placeholder="Describe the damage (e.g. broken seat, cracked window, rear bumper dent)..."
                                value={damageRemark}
                                onChange={(e) => {
                                  if (errorMsg) setErrorMsg('');
                                  setDamageRemark(e.target.value);
                                }}
                                style={{ minHeight: '72px', resize: 'vertical', borderColor: '#FDBA74', backgroundColor: '#FFFFFF' }}
                              />
                            </div>

                            <div>
                              <div style={{ ...labelStyle, color: '#9A3412', marginBottom: '5px' }}>
                                Upload Damage Photo (JPG / PNG / WebP, max 5 MB)
                              </div>
                              {!damagePreviewUrl ? (
                                <label
                                  htmlFor="tfb-damage-photo"
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '8px',
                                    minHeight: '42px', padding: '8px 16px', borderRadius: '10px',
                                    border: '1.5px dashed #EA580C', backgroundColor: '#FFFFFF',
                                    color: '#9A3412', fontSize: '13px', fontWeight: '700',
                                    cursor: uploadingDamage ? 'wait' : 'pointer'
                                  }}
                                >
                                  <Upload size={15} />
                                  <span>{uploadingDamage ? 'Uploading...' : 'Choose / Capture Photo'}</span>
                                  <input
                                    id="tfb-damage-photo"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    capture="environment"
                                    onChange={handleDamageImageChange}
                                    style={{ display: 'none' }}
                                  />
                                </label>
                              ) : (
                                <div style={{
                                  display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
                                  padding: '10px', borderRadius: '11px',
                                  backgroundColor: '#FFFFFF', border: '1px solid #FDBA74'
                                }}>
                                  <img
                                    src={damagePreviewUrl}
                                    alt="Vehicle damage preview"
                                    style={{ width: '84px', height: '64px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                                  />
                                  <div style={{ flex: '1 1 140px', minWidth: 0 }}>
                                    <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {damageFileName || 'Damage photo'}
                                    </div>
                                    <div style={{ fontSize: '11.5px', fontWeight: '700', color: uploadingDamage ? '#D97706' : (damageImageUrl ? '#0F6B3A' : '#64748B') }}>
                                      {uploadingDamage ? 'Uploading to media storage...' : (damageImageUrl ? 'Uploaded & ready to submit' : '')}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={clearDamageImage}
                                    style={{
                                      minHeight: '34px', padding: '5px 10px', borderRadius: '8px',
                                      border: '1px solid #FECACA', backgroundColor: '#FEF2F2',
                                      color: '#DC2626', fontSize: '12px', fontWeight: '700',
                                      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
                                    }}
                                  >
                                    <Trash2 size={13} /> Remove
                                  </button>
                                </div>
                              )}
                              {damageUploadErr && (
                                <div style={{ marginTop: '5px', fontSize: '12px', fontWeight: '700', color: '#B91C1C' }}>
                                  {damageUploadErr}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      {!options.questions.some((q) => q.question_key === 'comments') && (
                        <div className="tfb-q-card" style={{ padding: '16px', borderRadius: '15px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <label htmlFor="tfb-submission-type-fallback" style={{ ...labelStyle, marginBottom: 0 }}>
                            <Repeat size={12} style={{ verticalAlign: '-1px', marginRight: '5px' }} />
                            Remark Type <span style={{ color: '#DC2626' }}>*</span>
                          </label>
                          <select
                            id="tfb-submission-type-fallback"
                            className="tfb-input"
                            value={form.submission_type}
                            onChange={(e) => setForm((p) => ({ ...p, submission_type: e.target.value }))}
                            style={{ fontWeight: '600' }}
                          >
                            {options.submission_types.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </>
                  )}
                </section>

                <div className="tfb-nav-row">
                  <button
                    type="button"
                    className="tfb-choice-btn tfb-back-btn"
                    onClick={() => goToStep(2)}
                    style={{
                      minHeight: '50px', padding: '12px 20px', borderRadius: '12px',
                      backgroundColor: '#FFFFFF', color: '#74236C', border: '1.5px solid #D9DCE3',
                      fontSize: '14px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={16} /> <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="tfb-cta-btn"
                    style={{
                      minHeight: '50px', padding: '12px 24px', borderRadius: '12px',
                      backgroundColor: submitting ? '#64748B' : '#74236C',
                      color: '#FFFFFF', fontSize: '15px', fontWeight: '800',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px',
                      cursor: submitting ? 'not-allowed' : 'pointer', border: 'none',
                      boxShadow: '0 8px 22px rgba(116, 35, 108, 0.28)'
                    }}
                  >
                    <Send size={17} color="#F9BE7A" />
                    <span>{submitting ? 'Submitting Feedback...' : 'Submit Transport Feedback'}</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        <footer style={{ textAlign: 'center', fontSize: '11.5px', color: '#64748B', fontWeight: '500', marginTop: '4px' }}>
          Official Rathinam Global University Campus Transport Portal
        </footer>
      </div>
    </div>
  );
}
