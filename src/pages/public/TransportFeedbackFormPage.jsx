import React, { useState, useEffect, useMemo } from 'react';
import {
  Bus, Star, CheckCircle2, Send, ShieldCheck, AlertCircle, RotateCcw,
  MapPin, Calendar, User, Mail, Hash, Repeat, ClipboardList
} from 'lucide-react';
import { getAssetUrl } from '../../utils/api';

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
  { name: 'University', label: 'University Fleet' },
  { name: 'RPS', label: 'RPS Branch' },
  { name: 'KPM', label: 'KPM Branch' }
];

const inputStyle = {
  width: '100%',
  minHeight: '42px',
  padding: '9px 12px',
  borderRadius: '10px',
  border: '1.5px solid #CBD5E1',
  backgroundColor: '#ffffff',
  color: '#0F172A',
  fontSize: '14px',
  fontWeight: '500',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif"
};

const labelStyle = {
  display: 'block',
  fontSize: '12.5px',
  fontWeight: '700',
  color: '#1E293B',
  marginBottom: '6px'
};

function DynamicQuestionField({ q, number, value, onChange }) {
  const [hoveredStar, setHoveredStar] = useState(0);
  const qType = q.question_type;
  const opts = Array.isArray(q.options) ? q.options : [];
  const starDisplay = hoveredStar || Number(value || 0);

  return (
    <div style={{
      padding: '15px 16px',
      borderRadius: '14px',
      backgroundColor: qType === 'star_rating' && Number(value || 0) ? '#FFFBEB' : (value && (!Array.isArray(value) || value.length > 0) ? '#FFFFFF' : '#F8FAFC'),
      border: qType === 'star_rating' && Number(value || 0) ? '1.5px solid #F59E0B' : '1px solid #E2E8F0',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px'
    }}>
      <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#14245C', lineHeight: 1.4 }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: '22px', height: '22px', borderRadius: '6px',
          backgroundColor: '#14245C', color: '#F5A524', fontSize: '11.5px', fontWeight: '800',
          marginRight: '8px', verticalAlign: '1px'
        }}>
          {number}
        </span>
        {q.question_text} {q.is_required && <span style={{ color: '#DC2626' }}>*</span>}
      </div>

      {/* 1. Multiple Choice (pill/radio buttons) */}
      {qType === 'multiple_choice' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {opts.map((opt) => {
            const active = value === opt;
            const st = CHOICE_STYLE[opt] || { bg: '#EAF0FF', border: '#14245C', color: '#14245C' };
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(opt)}
                style={{
                  flex: '1 1 92px',
                  minHeight: '40px',
                  padding: '7px 14px',
                  borderRadius: '10px',
                  border: active ? `2px solid ${st.border}` : '1.5px solid #CBD5E1',
                  backgroundColor: active ? st.bg : '#FFFFFF',
                  color: active ? st.color : '#475569',
                  fontSize: '13px',
                  fontWeight: active ? '800' : '600',
                  cursor: 'pointer'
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
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          style={inputStyle}
        >
          <option value="">-- Select an option --</option>
          {opts.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )}

      {/* 3. Checkboxes (multi-select) */}
      {qType === 'checkboxes' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {opts.map((opt) => {
            const arr = Array.isArray(value) ? value : [];
            const active = arr.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const next = active ? arr.filter((x) => x !== opt) : [...arr, opt];
                  onChange(next);
                }}
                style={{
                  minHeight: '38px',
                  padding: '7px 13px',
                  borderRadius: '9px',
                  border: active ? '2px solid #14245C' : '1.5px solid #CBD5E1',
                  backgroundColor: active ? '#14245C' : '#FFFFFF',
                  color: active ? '#F5A524' : '#334155',
                  fontSize: '13px',
                  fontWeight: active ? '800' : '600',
                  cursor: 'pointer'
                }}
              >
                {active ? '☑ ' : '☐ '}{opt}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. Star Rating (1-5) */}
      {qType === 'star_rating' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }} onMouseLeave={() => setHoveredStar(0)}>
            {[1, 2, 3, 4, 5].map((n) => {
              const filled = n <= starDisplay;
              return (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${q.question_text} ${n} out of 5`}
                  onMouseEnter={() => setHoveredStar(n)}
                  onClick={() => onChange(value === n && !q.is_required ? 0 : n)}
                  style={{
                    width: '46px', height: '46px', borderRadius: '11px',
                    border: filled ? '2px solid #F59E0B' : '1.5px solid #CBD5E1',
                    backgroundColor: filled ? '#FFFBEB' : '#ffffff',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', padding: 0
                  }}
                >
                  <Star size={24} color={filled ? '#F59E0B' : '#CBD5E1'} fill={filled ? '#F59E0B' : 'none'} strokeWidth={2} />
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
          maxLength={400}
          placeholder={q.placeholder || 'Type your answer...'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          style={inputStyle}
        />
      )}

      {/* 6. Paragraph */}
      {qType === 'paragraph' && (
        <textarea
          rows={4}
          maxLength={1500}
          placeholder={q.placeholder || 'Write your answer here...'}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          style={{ ...inputStyle, minHeight: '104px', resize: 'vertical', lineHeight: 1.5 }}
        />
      )}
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
    submission_types: ['New Feedback', 'Repeated'],
    vehicles_by_fleet: {},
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

  useEffect(() => {
    document.title = 'Transport Student Feedback • Rathinam Group';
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
        const fleetItems = Array.isArray(data.fleet_items) && data.fleet_items.length
          ? data.fleet_items
          : (Array.isArray(data.fleets) && data.fleets.length
              ? data.fleets.map((n) => ({ name: n, label: n }))
              : DEFAULT_FLEET_ITEMS);
        const vbf = data.vehicles_by_fleet || {};
        setOptions({
          fleet_items: fleetItems,
          fleets: fleetItems.map((f) => f.name),
          submission_types: Array.isArray(data.submission_types) && data.submission_types.length ? data.submission_types : ['New Feedback', 'Repeated'],
          vehicles_by_fleet: vbf,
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
      route: matched?.route || '',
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!form.student_name.trim()) {
      setErrorMsg('Please enter your Name.');
      return;
    }
    if (!form.roll_no.trim()) {
      setErrorMsg('Please enter your Roll No.');
      return;
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      setErrorMsg('Please enter a valid Email address.');
      return;
    }

    for (const q of options.questions) {
      if (!q.is_required) continue;
      const v = answers[q.question_key];
      const empty =
        v === undefined ||
        v === null ||
        v === '' ||
        v === 0 ||
        (Array.isArray(v) && v.length === 0);
      if (empty) {
        setErrorMsg(`Please answer required question: "${q.question_text}"`);
        return;
      }
    }

    const finalVehicleNo = useCustomBus ? form.custom_vehicle_no.trim() : form.vehicle_no.trim();
    const finalBoarding = (busStops.length > 0 && !useCustomStop)
      ? form.boarding_point.trim()
      : (useCustomStop ? form.custom_boarding_point.trim() : form.boarding_point.trim());

    setSubmitting(true);
    try {
      const payload = {
        submission_type: form.submission_type,
        fleet: form.fleet,
        vehicle_no: finalVehicleNo,
        route: form.route.trim(),
        boarding_point: finalBoarding,
        travel_date: form.travel_date || null,
        email: form.email.trim(),
        student_name: form.student_name.trim(),
        roll_no: form.roll_no.trim(),
        custom_answers: answers,
        rating_overall: Number(answers.rating_overall || 0) || null,
        comments: String(answers.comments || '').trim()
      };

      const res = await fetch('/api/transport/feedback/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Could not submit feedback. Please try again.');
      }

      setSubmittedInfo({
        ticket_ref: data.ticket_ref || 'TFB-SUBMITTED',
        submission_type: form.submission_type,
        fleet: form.fleet,
        vehicle_no: finalVehicleNo || 'Not specified',
        student_name: form.student_name.trim(),
        roll_no: form.roll_no.trim(),
        rating_overall: answers.rating_overall || null
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message || 'Submission failed. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm(initialBaseForm(options.fleet_items[0]?.name || 'University'));
    setAnswers({});
    setUseCustomBus(false);
    setUseCustomStop(false);
    setErrorMsg('');
    setSubmittedInfo(null);
  };

  return (
    <div style={{
      height: '100dvh',
      width: '100%',
      background: 'linear-gradient(180deg, #14245C 0px, #1B327A 230px, #F3F6FB 230px, #F3F6FB 100%)',
      padding: '20px 14px 48px 14px',
      boxSizing: 'border-box',
      fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch'
    }}>
      <div style={{ maxWidth: '720px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {/* Header Banner */}
        <header style={{ display: 'flex', alignItems: 'center', gap: '14px', color: '#ffffff', padding: '8px 4px' }}>
          <img
            src={getAssetUrl('rathinam_logo.png')}
            alt="Rathinam Group of Institutions"
            style={{
              width: '50px', height: '50px', objectFit: 'contain',
              borderRadius: '12px', backgroundColor: '#ffffff', padding: '4px',
              flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{
                fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.06em', textTransform: 'uppercase',
                backgroundColor: '#F5A524', color: '#14245C', padding: '2px 9px', borderRadius: '9999px'
              }}>
                Student Feedback
              </span>
              <span style={{ fontSize: '11px', fontWeight: '600', color: '#CBD5E1', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={13} color="#86EFAC" /> Public Form
              </span>
            </div>
            <h1 style={{ margin: '4px 0 0 0', fontSize: 'clamp(19px, 4.5vw, 25px)', fontWeight: '900', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              Transport Service Feedback Form
            </h1>
            <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#E2E8F0', fontWeight: '500' }}>
              Rathinam Group of Institutions · Campus Bus Operations
            </p>
          </div>
        </header>

        {submittedInfo ? (
          <div style={{
            backgroundColor: '#ffffff', borderRadius: '20px', border: '1px solid #BBF7D0',
            padding: '32px 24px', boxShadow: '0 14px 36px rgba(20, 36, 92, 0.1)',
            textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px'
          }}>
            <div style={{ width: '68px', height: '68px', borderRadius: '50%', backgroundColor: '#E4F6EC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={38} color="#18A058" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '900', color: '#14245C' }}>Thank You for Your Feedback!</h2>
              <p style={{ margin: '6px 0 0 0', fontSize: '13.5px', color: '#64748B', maxWidth: '460px' }}>
                Your response has been saved and shared with the Campus Transport Operations team.
              </p>
            </div>
            <div style={{
              width: '100%', maxWidth: '440px', backgroundColor: '#F8FAFC', borderRadius: '14px',
              border: '1px solid #E2E8F0', padding: '14px 18px',
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', textAlign: 'left', fontSize: '13px'
            }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Reference ID</div>
                <div style={{ fontWeight: '900', color: '#14245C', fontSize: '15px' }}>{submittedInfo.ticket_ref}</div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Submission Type</div>
                <div style={{ fontWeight: '800', color: submittedInfo.submission_type === 'Repeated' ? '#B45309' : '#1E3A8A' }}>{submittedInfo.submission_type}</div>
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
            <button type="button" onClick={resetForm} style={{
              marginTop: '6px', minHeight: '44px', padding: '10px 24px', borderRadius: '9999px',
              backgroundColor: '#14245C', color: '#ffffff', fontSize: '13.5px', fontWeight: '800',
              display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', border: 'none'
            }}>
              <RotateCcw size={15} /> <span>Submit Another Response</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {errorMsg && (
              <div style={{
                padding: '12px 16px', borderRadius: '12px', backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA', color: '#991B1B', fontSize: '13px', fontWeight: '700',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <AlertCircle size={17} style={{ flexShrink: 0 }} /> <span>{errorMsg}</span>
              </div>
            )}

            {/* SECTION 1: Bus, Travel & Student Details (Driven live from Master DB!) */}
            <section style={{
              backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2',
              padding: '20px', boxShadow: '0 8px 24px rgba(20, 36, 92, 0.06)',
              display: 'flex', flexDirection: 'column', gap: '15px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#EAF0FF', color: '#14245C', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Bus size={18} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>1. Bus &amp; Student Details</h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748B' }}>All starred (*) fields are required</p>
                </div>
              </div>

              {/* New Feedback vs Repeated */}
              {scannedHint && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap',
                  padding: '10px 14px', borderRadius: '11px',
                  backgroundColor: '#E4F6EC', border: '1px solid #A7F3D0',
                  color: '#0F6B3A', fontSize: '12.5px', fontWeight: '700'
                }}>
                  <Bus size={15} />
                  <span>
                    QR Auto-Filled: <strong>{scannedHint.bus}</strong> ({scannedHint.fleetLabel})
                    {scannedHint.route ? ` · ${scannedHint.route}` : ''}
                  </span>
                </div>
              )}

              <div>
                <label style={labelStyle}>
                  <Repeat size={12} style={{ verticalAlign: '-1px', marginRight: '5px' }} />
                  Feedback Type <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  {options.submission_types.map((st) => {
                    const active = form.submission_type === st;
                    const isRepeated = st === 'Repeated';
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, submission_type: st }))}
                        aria-pressed={active}
                        style={{
                          minHeight: '44px', padding: '9px 14px', borderRadius: '11px',
                          border: active ? `2px solid ${isRepeated ? '#D97706' : '#14245C'}` : '1.5px solid #CBD5E1',
                          backgroundColor: active ? (isRepeated ? '#FEF3C7' : '#EAF0FF') : '#F8FAFC',
                          color: active ? (isRepeated ? '#92400E' : '#14245C') : '#475569',
                          fontSize: '13.5px', fontWeight: '800', cursor: 'pointer'
                        }}
                      >
                        {active ? '✓ ' : ''}{st}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic BUS Fleet / Institution from Master */}
              <div>
                <label style={labelStyle}>BUS Fleet / Institution <span style={{ color: '#DC2626' }}>*</span></label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {options.fleet_items.map((fl) => {
                    const active = form.fleet === fl.name;
                    return (
                      <button
                        key={fl.name}
                        type="button"
                        onClick={() => handleFleetChange(fl.name)}
                        style={{
                          flex: '1 1 110px', minHeight: '42px', padding: '8px 14px', borderRadius: '10px',
                          border: active ? '2px solid #14245C' : '1.5px solid #E2E8F0',
                          backgroundColor: active ? '#14245C' : '#F8FAFC',
                          color: active ? '#F5A524' : '#334155',
                          fontSize: '13.5px', fontWeight: '800', cursor: 'pointer'
                        }}
                      >
                        {fl.label || fl.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bus / Vehicle Number & Route Name */}
              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={labelStyle} htmlFor="tfb-bus-select">Bus / Vehicle Number</label>
                  <select
                    id="tfb-bus-select"
                    value={useCustomBus ? '__OTHER__' : form.vehicle_no}
                    onChange={(e) => handleBusSelect(e.target.value)}
                    disabled={loadingOpts}
                    style={inputStyle}
                  >
                    <option value="">{loadingOpts ? 'Loading buses...' : '-- Select Bus --'}</option>
                    {fleetVehicles.map((v) => (
                      <option key={v.vehicle_no} value={v.vehicle_no}>
                        {v.vehicle_no}{v.route ? ` — ${v.route}` : ''}
                      </option>
                    ))}
                    <option value="__OTHER__">Other / Not Listed (Type Manually)</option>
                  </select>
                  {useCustomBus && (
                    <input
                      type="text"
                      placeholder="Enter bus number (e.g. TN 99 X 1234)"
                      value={form.custom_vehicle_no}
                      onChange={(e) => setForm((p) => ({ ...p, custom_vehicle_no: e.target.value }))}
                      style={{ ...inputStyle, marginTop: '8px' }}
                    />
                  )}
                </div>

                <div>
                  <label style={labelStyle} htmlFor="tfb-route">Route Name</label>
                  <input
                    id="tfb-route"
                    type="text"
                    placeholder="Auto-filled or type route name"
                    value={form.route}
                    onChange={(e) => setForm((p) => ({ ...p, route: e.target.value }))}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Boarding Point / Stop (Dropdown from Master if stops exist!) & Travel Date */}
              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={labelStyle} htmlFor="tfb-stop">
                    <MapPin size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Boarding Point / Stop
                  </label>
                  {busStops.length > 0 ? (
                    <>
                      <select
                        id="tfb-stop"
                        value={useCustomStop ? '__OTHER__' : form.boarding_point}
                        onChange={(e) => handleStopSelect(e.target.value)}
                        style={inputStyle}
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
                          placeholder="Enter your boarding stop"
                          value={form.custom_boarding_point}
                          onChange={(e) => setForm((p) => ({ ...p, custom_boarding_point: e.target.value }))}
                          style={{ ...inputStyle, marginTop: '8px' }}
                        />
                      )}
                    </>
                  ) : (
                    <input
                      id="tfb-stop"
                      type="text"
                      placeholder="e.g. Gandhipuram, Singanallur"
                      value={form.boarding_point}
                      onChange={(e) => setForm((p) => ({ ...p, boarding_point: e.target.value }))}
                      style={inputStyle}
                    />
                  )}
                </div>

                <div>
                  <label style={labelStyle} htmlFor="tfb-date">
                    <Calendar size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Travel Date
                  </label>
                  <input
                    id="tfb-date"
                    type="date"
                    value={form.travel_date}
                    onChange={(e) => setForm((p) => ({ ...p, travel_date: e.target.value }))}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Email, Name, Roll No */}
              <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={labelStyle} htmlFor="tfb-email">
                    <Mail size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Email <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <input
                    id="tfb-email"
                    type="email"
                    required
                    maxLength={160}
                    placeholder="student@rathinam.in"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    style={inputStyle}
                  />
                </div>

                <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div>
                    <label style={labelStyle} htmlFor="tfb-name">
                      <User size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      Name <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <input
                      id="tfb-name"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Enter your full name"
                      value={form.student_name}
                      onChange={(e) => setForm((p) => ({ ...p, student_name: e.target.value }))}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle} htmlFor="tfb-roll">
                      <Hash size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      Roll No <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <input
                      id="tfb-roll"
                      type="text"
                      required
                      maxLength={80}
                      placeholder="Enter your roll number"
                      value={form.roll_no}
                      onChange={(e) => setForm((p) => ({ ...p, roll_no: e.target.value }))}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 2: Dynamic Google Forms-Style Questions from Master DB */}
            <section style={{
              backgroundColor: '#ffffff', borderRadius: '18px', border: '1px solid #E1E6F2',
              padding: '20px', boxShadow: '0 4px 16px rgba(20, 36, 92, 0.04)',
              display: 'flex', flexDirection: 'column', gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid #F1F5F9', paddingBottom: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#EAF0FF', color: '#2F4BB8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>2. Feedback Questions</h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748B' }}>Answer the questions below about your transport experience</p>
                </div>
              </div>

              {loadingOpts ? (
                <div style={{ padding: '20px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>Loading questions...</div>
              ) : options.questions.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>No active feedback questions configured yet.</div>
              ) : (
                options.questions.map((q, idx) => (
                  <DynamicQuestionField
                    key={q.question_key}
                    q={q}
                    number={idx + 1}
                    value={answers[q.question_key]}
                    onChange={(val) => setAnswers((prev) => ({ ...prev, [q.question_key]: val }))}
                  />
                ))
              )}
            </section>

            <button type="submit" disabled={submitting} style={{
              width: '100%', minHeight: '50px', padding: '12px 24px', borderRadius: '14px',
              background: submitting ? '#64748B' : 'linear-gradient(135deg, #F5A524 0%, #E08D0A 100%)',
              color: submitting ? '#ffffff' : '#14245C', fontSize: '15px', fontWeight: '900',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px',
              cursor: submitting ? 'not-allowed' : 'pointer', border: 'none',
              boxShadow: '0 8px 22px rgba(245, 165, 36, 0.35)'
            }}>
              <Send size={17} />
              <span>{submitting ? 'Submitting Feedback...' : 'Submit Transport Feedback'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
