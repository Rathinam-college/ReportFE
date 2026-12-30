import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Building2, CheckCircle2, Send, AlertCircle, RotateCcw,
  User, Mail, Hash, Phone, ArrowRight, ArrowLeft, ClipboardList,
  AlertTriangle, Repeat, Home
} from 'lucide-react';
import { getAssetUrl } from '../../utils/api';
import './transportFeedbackForm.css';

const DEFAULT_BLOCKS = {
  Boys: ['Kings 1', 'Kings 2', 'Kings 3', 'Kings 4', 'Westend'],
  Girls: ['Divas 1', 'Divas 2', 'Divas 2 Extension']
};

const DEFAULT_QUESTIONS = [
  { key: 'q_cleaning', short: 'Cleaning', text: 'Are the rooms, bathrooms/toilets cleaned regularly and properly? How much are you satisfied with our cleaning services?' },
  { key: 'q_assets', short: 'Room Assets', text: 'Have all the assets (like cot, cupboard, laundry bag, dry stand, etc.) available and in good condition?' },
  { key: 'q_electrical', short: 'Electrical', text: 'Are fans, lights, and electrical points working properly?' },
  { key: 'q_water_supply', short: 'Water Supply', text: 'Are water supply and taps/showers functioning properly?' },
  { key: 'q_drinking_water', short: 'Drinking Water', text: 'Are you satisfied with the drinking water taste, quality, and availability of drinking water 24/7?' },
  { key: 'q_safety', short: 'Safety', text: 'How safe do you feel inside the hostel premises? Is the security helpful?' },
  { key: 'q_staff_behaviour', short: 'Staff & Warden', text: 'Are Warden, Housekeeping staff, security, and maintenance persons responsive and polite in manner?' },
  { key: 'q_space_basics', short: 'Space Basics', text: 'Is the Space Basics app helpful and are the Space Basics complaints addressed properly?' },
  { key: 'q_maintenance', short: 'Maintenance', text: 'Are maintenance issues (plumbing, electrical, etc.) resolved on time?' },
  { key: 'rating_overall', short: 'Overall', text: 'How satisfied are you with your overall hostel experience?' }
];

const scoreTone = (n) => {
  if (!n) return { bg: '#FFFFFF', border: '#CBD5E1', color: '#334155', label: 'Tap 1 (Poor) to 10 (Excellent)' };
  if (n <= 4) return { bg: '#FDE8E8', border: '#DC2626', color: '#991B1B', label: `${n} / 10 — Needs Urgent Attention` };
  if (n <= 7) return { bg: '#FEF3C7', border: '#D97706', color: '#92400E', label: `${n} / 10 — Average / Can Improve` };
  return { bg: '#E4F6EC', border: '#16A34A', color: '#0F6B3A', label: `${n} / 10 — Satisfied` };
};

const labelStyle = {
  display: 'block',
  fontSize: '12.5px',
  fontWeight: '700',
  color: '#1E293B',
  marginBottom: '6px'
};

export default function HostelFeedbackFormPage() {
  const [options, setOptions] = useState({
    categories: ['Boys', 'Girls'],
    blocks_by_category: DEFAULT_BLOCKS,
    submission_types: ['New Feedback', 'Repeated'],
    questions: DEFAULT_QUESTIONS
  });
  const [step, setStep] = useState(1); // 1 = Hostel, 2 = Student, 3 = Ratings & Suggestions
  const [form, setForm] = useState({
    hostel_category: 'Boys',
    hostel_name: '',
    custom_hostel_name: '',
    room_no: '',
    email: '',
    student_name: '',
    roll_no: '',
    mobile_no: '',
    submission_type: 'New Feedback',
    comments: ''
  });
  const [useCustomBlock, setUseCustomBlock] = useState(false);
  const [scores, setScores] = useState({});
  const [lowRemarks, setLowRemarks] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState(null);
  const scrollWrapRef = useRef(null);

  useEffect(() => {
    document.title = 'Hostel Student Feedback • Rathinam Global University';
    let qCat = '';
    let qHostel = '';
    try {
      const h = window.location.hash || '';
      const qIdx = h.indexOf('?');
      if (qIdx >= 0) {
        const sp = new URLSearchParams(h.slice(qIdx + 1));
        qCat = (sp.get('category') || '').trim();
        qHostel = (sp.get('hostel') || '').trim();
      }
    } catch {
      qCat = '';
      qHostel = '';
    }

    let mounted = true;
    fetch('/api/hostel/feedback/form-options')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted) return;
        const blocks = data?.blocks_by_category || DEFAULT_BLOCKS;
        setOptions({
          categories: Array.isArray(data?.categories) && data.categories.length ? data.categories : ['Boys', 'Girls'],
          blocks_by_category: blocks,
          submission_types: Array.isArray(data?.submission_types) && data.submission_types.length ? data.submission_types : ['New Feedback', 'Repeated'],
          questions: Array.isArray(data?.questions) && data.questions.length ? data.questions : DEFAULT_QUESTIONS
        });

        const chosenCat = qCat.toLowerCase().startsWith('girl')
          ? 'Girls'
          : (qCat.toLowerCase().startsWith('boy') ? 'Boys' : 'Boys');
        const list = blocks[chosenCat] || [];
        const matched = qHostel
          ? list.find((b) => b.toLowerCase() === qHostel.toLowerCase())
          : '';
        setForm((prev) => ({
          ...prev,
          hostel_category: chosenCat,
          hostel_name: matched || '',
          custom_hostel_name: matched ? '' : qHostel
        }));
        if (qHostel && !matched) setUseCustomBlock(true);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const blockChoices = useMemo(() => {
    return options.blocks_by_category?.[form.hostel_category] || DEFAULT_BLOCKS[form.hostel_category] || [];
  }, [options.blocks_by_category, form.hostel_category]);

  const goToStep = (next) => {
    setErrorMsg('');
    setStep(next);
    if (scrollWrapRef.current) scrollWrapRef.current.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCategoryChange = (nextCat) => {
    setErrorMsg('');
    setUseCustomBlock(false);
    setForm((p) => ({ ...p, hostel_category: nextCat, hostel_name: '', custom_hostel_name: '' }));
  };

  const handleNextStep1 = () => {
    const finalHostel = useCustomBlock ? form.custom_hostel_name.trim() : form.hostel_name.trim();
    if (!finalHostel) {
      setErrorMsg('Please select or enter your Hostel Name / Block.');
      return;
    }
    goToStep(2);
  };

  const handleNextStep2 = () => {
    if (!form.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      setErrorMsg('Please enter a valid Email address.');
      return;
    }
    if (!form.student_name.trim()) {
      setErrorMsg('Please enter your Name.');
      return;
    }
    goToStep(3);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep1();
      return;
    }
    if (step === 2) {
      handleNextStep2();
      return;
    }
    setErrorMsg('');
    const finalHostel = useCustomBlock ? form.custom_hostel_name.trim() : form.hostel_name.trim();
    if (!finalHostel) {
      goToStep(1);
      setErrorMsg('Please select or enter your Hostel Name / Block.');
      return;
    }
    for (const q of options.questions) {
      const val = Number(scores[q.key] || 0);
      if (val < 1 || val > 10) {
        setErrorMsg(`Please rate (1–10): "${q.text}"`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        hostel_category: form.hostel_category,
        hostel_name: finalHostel,
        room_no: form.room_no.trim(),
        email: form.email.trim(),
        student_name: form.student_name.trim(),
        roll_no: form.roll_no.trim(),
        mobile_no: form.mobile_no.trim(),
        submission_type: form.submission_type,
        comments: form.comments.trim(),
        low_score_remarks: lowRemarks,
        ...scores
      };
      const res = await fetch('/api/hostel/feedback/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not submit feedback. Please try again.');
      }
      setSubmittedInfo({
        ticket_ref: data.ticket_ref || 'HFB-SUBMITTED',
        hostel_category: form.hostel_category,
        hostel_name: finalHostel,
        student_name: form.student_name.trim(),
        rating_overall: scores.rating_overall
      });
      if (scrollWrapRef.current) scrollWrapRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm({
      hostel_category: form.hostel_category,
      hostel_name: '',
      custom_hostel_name: '',
      room_no: '',
      email: '',
      student_name: '',
      roll_no: '',
      mobile_no: '',
      submission_type: 'New Feedback',
      comments: ''
    });
    setUseCustomBlock(false);
    setScores({});
    setLowRemarks({});
    setErrorMsg('');
    setSubmittedInfo(null);
    setStep(1);
  };

  const finalHostelDisplay = useCustomBlock ? form.custom_hostel_name.trim() : form.hostel_name;

  return (
    <div ref={scrollWrapRef} className="tfb-page">
      <div className="tfb-ambient" aria-hidden="true">
        <div className="tfb-orb tfb-orb-1" />
        <div className="tfb-orb tfb-orb-2" />
      </div>

      <div className="tfb-shell">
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
                {form.hostel_category} Hostel Feedback
              </span>
              <span style={{
                fontSize: '11px', fontWeight: '600', color: '#F3E8F2',
                padding: '2.5px 10px', borderRadius: '9999px',
                border: '1px solid rgba(255,255,255,0.42)',
                backgroundColor: 'rgba(255,255,255,0.08)'
              }}>
                Scale: 1 (Poor) – 10 (Excellent)
              </span>
            </div>
            <h1 style={{ margin: '2px 0 0 0', fontSize: 'clamp(21px, 4.5vw, 26px)', fontWeight: '900', letterSpacing: '-0.02em', lineHeight: 1.18 }}>
              Hostel Facilities Feedback
            </h1>
            <p style={{ margin: 0, fontSize: '13px', color: '#F2DFEF', fontWeight: '500' }}>
              Boys &amp; Girls Hostels · Help us improve rooms, water, safety &amp; maintenance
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
                Your hostel feedback has been recorded and shared with the Hostel Administration team.
              </p>
            </div>
            <div style={{
              width: '100%', maxWidth: '460px', backgroundColor: '#F8FAFC', borderRadius: '16px',
              border: '1px solid #E2E8F0', padding: '16px 18px',
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', textAlign: 'left', fontSize: '13px'
            }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Reference ID</div>
                <div style={{ fontWeight: '900', color: '#74236C', fontSize: '16px' }}>{submittedInfo.ticket_ref}</div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Overall Score</div>
                <div style={{ fontWeight: '800', color: submittedInfo.rating_overall >= 8 ? '#0F6B3A' : (submittedInfo.rating_overall <= 4 ? '#991B1B' : '#B45309') }}>
                  {submittedInfo.rating_overall} / 10
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Hostel</div>
                <div style={{ fontWeight: '700', color: '#0F172A' }}>{submittedInfo.hostel_category} · {submittedInfo.hostel_name}</div>
              </div>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: '700', color: '#64748B', textTransform: 'uppercase' }}>Student</div>
                <div style={{ fontWeight: '700', color: '#0F172A' }}>{submittedInfo.student_name}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="tfb-cta-btn"
              style={{
                marginTop: '6px', minHeight: '46px', padding: '10px 26px', borderRadius: '9999px',
                background: 'linear-gradient(135deg, #14245C 0%, #74236C 100%)',
                color: '#ffffff', fontSize: '13.5px', fontWeight: '800',
                display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', border: 'none'
              }}
            >
              <RotateCcw size={15} /> <span>Submit Another Response</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Step Progress Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {[
                { n: 1, title: '1. Hostel', color: '#E85E1A' },
                { n: 2, title: '2. Student', color: '#1E9AD6' },
                { n: 3, title: '3. Feedback', color: '#78A22F' }
              ].map((s) => {
                const active = step === s.n;
                const done = step > s.n;
                return (
                  <div
                    key={s.n}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      padding: '10px 12px',
                      border: active ? `1.5px solid ${s.color}` : '1px solid #E2E8F0',
                      boxShadow: active ? '0 4px 12px rgba(45,26,43,0.08)' : 'none'
                    }}
                  >
                    <div style={{ height: '4px', borderRadius: '9999px', backgroundColor: (active || done) ? s.color : '#E2E8F0', marginBottom: '6px' }} />
                    <div style={{ fontSize: '12.5px', fontWeight: active ? '800' : '600', color: active ? '#0F172A' : '#64748B' }}>
                      {s.title}
                    </div>
                  </div>
                );
              })}
            </div>

            {errorMsg && (
              <div className="tfb-error-banner" style={{
                padding: '12px 16px', borderRadius: '13px', backgroundColor: '#FEF2F2',
                border: '1.5px solid #FECACA', color: '#991B1B', fontSize: '13px', fontWeight: '700',
                display: 'flex', alignItems: 'center', gap: '8px'
              }}>
                <AlertCircle size={17} style={{ flexShrink: 0 }} /> <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: Hostel Details */}
            {step === 1 && (
              <section className="tfb-section-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '4px' }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '11px',
                    backgroundColor: '#E8F4FC', color: '#1E5B7D',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#74236C' }}>Hostel Details</h2>
                    <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 1 of 3 · Select Boys/Girls Hostel, block &amp; room</p>
                  </div>
                </div>

                <div>
                  <span style={labelStyle}>Hostel Category <span style={{ color: '#DC2626' }}>*</span></span>
                  <div className="tfb-choice-grid cols-2">
                    {options.categories.map((cat) => {
                      const active = form.hostel_category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          className="tfb-choice-btn"
                          aria-pressed={active}
                          onClick={() => handleCategoryChange(cat)}
                          style={{
                            minHeight: '46px', padding: '10px 14px', borderRadius: '12px',
                            border: active ? `2px solid ${cat === 'Boys' ? '#1E40AF' : '#9D174D'}` : '1.5px solid #CBD5E1',
                            backgroundColor: active ? (cat === 'Boys' ? '#EFF6FF' : '#FDF2F8') : '#FFFFFF',
                            color: active ? (cat === 'Boys' ? '#1E3A8A' : '#831843') : '#475569',
                            fontSize: '13.5px', fontWeight: active ? '800' : '600', cursor: 'pointer'
                          }}
                        >
                          {active ? '✓ ' : ''}{cat} Hostel
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="hfb-block" style={labelStyle}>
                    <Home size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Hostel Name / Block <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <select
                    id="hfb-block"
                    className="tfb-input"
                    required
                    value={useCustomBlock ? '__OTHER__' : form.hostel_name}
                    onChange={(e) => {
                      setErrorMsg('');
                      if (e.target.value === '__OTHER__') {
                        setUseCustomBlock(true);
                        setForm((p) => ({ ...p, hostel_name: '' }));
                      } else {
                        setUseCustomBlock(false);
                        setForm((p) => ({ ...p, hostel_name: e.target.value, custom_hostel_name: '' }));
                      }
                    }}
                    style={{ fontWeight: '600' }}
                  >
                    <option value="">-- Select {form.hostel_category} Hostel Block --</option>
                    {blockChoices.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                    <option value="__OTHER__">Other / Type Hostel Name</option>
                  </select>
                  {useCustomBlock && (
                    <input
                      type="text"
                      className="tfb-input"
                      required
                      placeholder="Enter your hostel name / block"
                      value={form.custom_hostel_name}
                      onChange={(e) => setForm((p) => ({ ...p, custom_hostel_name: e.target.value }))}
                      style={{ marginTop: '8px' }}
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="hfb-room" style={labelStyle}>Room Number (Optional)</label>
                  <input
                    id="hfb-room"
                    type="text"
                    className="tfb-input"
                    maxLength={60}
                    placeholder="e.g. 204, B-12"
                    value={form.room_no}
                    onChange={(e) => setForm((p) => ({ ...p, room_no: e.target.value }))}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleNextStep1}
                  className="tfb-cta-btn"
                  style={{
                    width: '100%', minHeight: '48px', padding: '12px 24px', borderRadius: '12px',
                    backgroundColor: '#74236C', color: '#FFFFFF', fontSize: '14.5px', fontWeight: '800',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    cursor: 'pointer', border: 'none', boxShadow: '0 6px 18px rgba(116, 35, 108, 0.24)'
                  }}
                >
                  <span>Next: Student Details</span>
                  <ArrowRight size={17} color="#F9BE7A" />
                </button>
              </section>
            )}

            {/* STEP 2: Student Details */}
            {step === 2 && (
              <section className="tfb-section-card">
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
                    <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 2 of 3 · {form.hostel_category} · {finalHostelDisplay}</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="hfb-email" style={labelStyle}>
                    <Mail size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Email <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <input
                    id="hfb-email"
                    type="email"
                    required
                    className="tfb-input"
                    placeholder="student@rathinam.in"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>

                <div>
                  <label htmlFor="hfb-name" style={labelStyle}>
                    <User size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                    Name <span style={{ color: '#DC2626' }}>*</span>
                  </label>
                  <input
                    id="hfb-name"
                    type="text"
                    required
                    className="tfb-input"
                    placeholder="Enter your full name"
                    value={form.student_name}
                    onChange={(e) => setForm((p) => ({ ...p, student_name: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <div>
                    <label htmlFor="hfb-roll" style={labelStyle}>
                      <Hash size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      Roll No (Optional)
                    </label>
                    <input
                      id="hfb-roll"
                      type="text"
                      className="tfb-input"
                      placeholder="e.g. 24BCA001"
                      value={form.roll_no}
                      onChange={(e) => setForm((p) => ({ ...p, roll_no: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="hfb-mobile" style={labelStyle}>
                      <Phone size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                      Mobile Number (Optional)
                    </label>
                    <input
                      id="hfb-mobile"
                      type="tel"
                      className="tfb-input"
                      placeholder="10-digit mobile"
                      value={form.mobile_no}
                      onChange={(e) => setForm((p) => ({ ...p, mobile_no: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="tfb-nav-row" style={{ paddingTop: '6px' }}>
                  <button
                    type="button"
                    className="tfb-choice-btn tfb-back-btn"
                    onClick={() => goToStep(1)}
                    style={{
                      minHeight: '48px', padding: '12px 18px', borderRadius: '12px',
                      backgroundColor: '#FFFFFF', color: '#74236C', border: '1.5px solid #D9DCE3',
                      fontSize: '14px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer'
                    }}
                  >
                    <ArrowLeft size={16} /> <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNextStep2}
                    className="tfb-cta-btn"
                    style={{
                      minHeight: '48px', padding: '12px 24px', borderRadius: '12px',
                      backgroundColor: '#74236C', color: '#FFFFFF', fontSize: '14.5px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', border: 'none'
                    }}
                  >
                    <span>Next: Feedback Ratings</span>
                    <ArrowRight size={17} color="#F9BE7A" />
                  </button>
                </div>
              </section>
            )}

            {/* STEP 3: 10 Rating Questions (1–10 Scale) + Suggestions */}
            {step === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
                      <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: '800', color: '#74236C' }}>Rate Your Hostel Experience</h2>
                      <p style={{ margin: '1px 0 0 0', fontSize: '12px', color: '#64748B' }}>Step 3 of 3 · {form.hostel_category} · {finalHostelDisplay} · {form.student_name}</p>
                    </div>
                  </div>

                  {options.questions.map((q, idx) => {
                    const val = Number(scores[q.key] || 0);
                    const tone = scoreTone(val);
                    const showLowRemark = val >= 1 && val <= 4;
                    return (
                      <div
                        key={q.key}
                        className="tfb-q-card"
                        style={{
                          padding: '15px',
                          borderRadius: '14px',
                          backgroundColor: val ? (val <= 4 ? '#FFF5F5' : (val <= 7 ? '#FFFBEB' : '#F4FBF7')) : '#F8FAFC',
                          border: `1.5px solid ${val ? tone.border : '#E2E8F0'}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px'
                        }}
                      >
                        <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#2D1A2B', lineHeight: 1.4 }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: '23px', height: '23px', borderRadius: '7px',
                            backgroundColor: '#74236C', color: '#FFFFFF',
                            fontSize: '11.5px', fontWeight: '800', marginRight: '8px', verticalAlign: '1px'
                          }}>
                            {idx + 1}
                          </span>
                          {q.text} <span style={{ color: '#DC2626' }}>*</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: '5px' }}>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                            const active = val === n;
                            const nt = scoreTone(n);
                            return (
                              <button
                                key={n}
                                type="button"
                                aria-label={`Rate ${n} out of 10`}
                                aria-pressed={active}
                                onClick={() => {
                                  if (errorMsg) setErrorMsg('');
                                  setScores((p) => ({ ...p, [q.key]: n }));
                                  if (n > 4 && lowRemarks[q.key]) {
                                    setLowRemarks((p) => {
                                      const cp = { ...p };
                                      delete cp[q.key];
                                      return cp;
                                    });
                                  }
                                }}
                                style={{
                                  minHeight: '38px',
                                  padding: 0,
                                  borderRadius: '9px',
                                  border: active ? `2px solid ${nt.border}` : '1px solid #CBD5E1',
                                  backgroundColor: active ? nt.bg : '#FFFFFF',
                                  color: active ? nt.color : '#475569',
                                  fontSize: '12.5px',
                                  fontWeight: active ? '900' : '700',
                                  cursor: 'pointer'
                                }}
                              >
                                {n}
                              </button>
                            );
                          })}
                        </div>

                        <div style={{ fontSize: '11.5px', fontWeight: '700', color: val ? tone.color : '#64748B' }}>
                          {tone.label}
                        </div>

                        {showLowRemark && (
                          <div style={{
                            padding: '10px 12px', borderRadius: '10px',
                            backgroundColor: '#FFFFFF', border: '1px solid #FCA5A5',
                            display: 'flex', flexDirection: 'column', gap: '6px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: '800', color: '#991B1B' }}>
                              <AlertTriangle size={13} />
                              <span>Tell us what needs improvement (optional)</span>
                            </div>
                            <input
                              type="text"
                              maxLength={800}
                              className="tfb-input"
                              placeholder="Briefly describe the issue..."
                              value={lowRemarks[q.key] || ''}
                              onChange={(e) => setLowRemarks((p) => ({ ...p, [q.key]: e.target.value }))}
                              style={{ minHeight: '38px', borderColor: '#FCA5A5' }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Suggestions + Feedback Type */}
                  <div className="tfb-q-card" style={{
                    padding: '15px', borderRadius: '14px',
                    backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0',
                    display: 'flex', flexDirection: 'column', gap: '9px'
                  }}>
                    <div style={{ fontSize: '13.5px', fontWeight: '700', color: '#2D1A2B' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '23px', height: '23px', borderRadius: '7px',
                        backgroundColor: '#74236C', color: '#FFFFFF',
                        fontSize: '11.5px', fontWeight: '800', marginRight: '8px', verticalAlign: '1px'
                      }}>
                        11
                      </span>
                      Give any suggestions to improve Hostel services:
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label htmlFor="hfb-sub-type" style={{ fontSize: '11.5px', fontWeight: '700', color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Repeat size={12} color="#74236C" /> Feedback Type (New / Repeated)
                      </label>
                      <select
                        id="hfb-sub-type"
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

                    <textarea
                      id="hfb-comments"
                      rows={3}
                      maxLength={1500}
                      className="tfb-input"
                      placeholder="Write your suggestions or complaints here..."
                      value={form.comments}
                      onChange={(e) => setForm((p) => ({ ...p, comments: e.target.value }))}
                      style={{ minHeight: '92px', resize: 'vertical' }}
                    />
                  </div>
                </section>

                <div className="tfb-nav-row">
                  <button
                    type="button"
                    className="tfb-choice-btn tfb-back-btn"
                    onClick={() => goToStep(2)}
                    style={{
                      minHeight: '50px', padding: '12px 20px', borderRadius: '12px',
                      backgroundColor: '#FFFFFF', color: '#74236C', border: '1.5px solid #D9DCE3',
                      fontSize: '14px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer'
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
                      backgroundColor: submitting ? '#64748B' : '#74236C', color: '#FFFFFF',
                      fontSize: '15px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '9px',
                      cursor: submitting ? 'not-allowed' : 'pointer', border: 'none',
                      boxShadow: '0 8px 22px rgba(116, 35, 108, 0.28)'
                    }}
                  >
                    <Send size={17} color="#F9BE7A" />
                    <span>{submitting ? 'Submitting...' : 'Submit Hostel Feedback'}</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        <footer style={{ textAlign: 'center', fontSize: '11.5px', color: '#64748B', fontWeight: '500', marginTop: '4px' }}>
          Official Rathinam Global University Hostel Welfare Portal
        </footer>
      </div>
    </div>
  );
}
