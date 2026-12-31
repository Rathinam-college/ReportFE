import React, { useState, useEffect, useCallback } from 'react';
import {
  Mail, Save, Send, Lock, Eye, EyeOff, CheckCircle2, AlertCircle,
  ShieldCheck, Server, RefreshCw, Sparkles
} from 'lucide-react';

const PLACEHOLDER_TOKENS = [
  '{ticket_ref}',
  '{name}',
  '{roll_no}',
  '{bus}',
  '{fleet}',
  '{route}',
  '{type}'
];

const inputStyle = {
  width: '100%',
  minHeight: '40px',
  padding: '8px 12px',
  borderRadius: '10px',
  border: '1.5px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#0f172a',
  fontSize: '13px',
  fontWeight: '500',
  boxSizing: 'border-box',
  outline: 'none',
  fontFamily: "'Plus Jakarta Sans', sans-serif"
};

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: '800',
  color: '#334155',
  marginBottom: '5px'
};

export default function EmailSettingsPanel({ currentUser }) {
  const isAdmin = String(currentUser?.role || '').trim().toLowerCase() === 'admin';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [toast, setToast] = useState(null);

  const [meta, setMeta] = useState({
    configured: false,
    has_password: false,
    source: 'none',
    updated_by: '',
    updated_at: ''
  });

  const [form, setForm] = useState({
    is_enabled: true,
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    encryption: 'tls',
    smtp_username: '',
    smtp_password: '',
    from_name: 'Rathinam Transport Team',
    from_email: '',
    reply_to: '',
    cc_emails: '',
    subject_template: 'Feedback Received ({ticket_ref}) - Rathinam Campus Transport',
    intro_message:
      'Thank you for sharing your feedback with Rathinam Group of Institutions. We have received your submission and our transport operations team will review it shortly.',
    include_form_details: true,
    low_score_alerts_enabled: true,
    low_score_alert_email_1: '',
    low_score_alert_email_2: ''
  });

  const [testEmail, setTestEmail] = useState(currentUser?.email || '');

  const flash = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const applyServerSettings = (data) => {
    setMeta({
      configured: Boolean(data.configured),
      has_password: Boolean(data.has_password),
      source: data.source || 'none',
      updated_by: data.updated_by || '',
      updated_at: data.updated_at || ''
    });
    setForm({
      is_enabled: Boolean(data.is_enabled),
      smtp_host: data.smtp_host || 'smtp.gmail.com',
      smtp_port: Number(data.smtp_port || 587),
      encryption: data.encryption || 'tls',
      smtp_username: data.smtp_username || '',
      smtp_password: '',
      from_name: data.from_name || 'Rathinam Transport Team',
      from_email: data.from_email || data.smtp_username || '',
      reply_to: data.reply_to || '',
      cc_emails: data.cc_emails || '',
      subject_template:
        data.subject_template || 'Feedback Received ({ticket_ref}) - Rathinam Campus Transport',
      intro_message:
        data.intro_message ||
        'Thank you for sharing your feedback with Rathinam Group of Institutions. We have received your submission and our transport operations team will review it shortly.',
      include_form_details: data.include_form_details !== false,
      low_score_alerts_enabled: data.low_score_alerts_enabled !== false,
      low_score_alert_email_1: data.low_score_alert_email_1 || '',
      low_score_alert_email_2: data.low_score_alert_email_2 || ''
    });
  };

  const loadSettings = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetch('/api/transport/feedback/email-settings');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not load email settings');
      applyServerSettings(data);
    } catch (err) {
      flash('error', err.message || 'Failed to load email settings');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/transport/feedback/email-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          smtp_port: Number(form.smtp_port || 587)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not save email settings');
      if (data.settings) applyServerSettings(data.settings);
      flash('success', data.message || 'Email settings saved! Active immediately.');
    } catch (err) {
      flash('error', err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (!testEmail.trim()) {
      flash('error', 'Enter a recipient email address to test.');
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/transport/feedback/email-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to_email: testEmail.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Test email failed');
      flash('success', data.message || `Test confirmation email sent to ${testEmail.trim()}!`);
    } catch (err) {
      flash('error', err.message || 'Failed to send test email');
    } finally {
      setTesting(false);
    }
  };

  if (!isAdmin) {
    return (
      <div style={{
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: '16px',
        padding: '28px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        color: '#991b1b',
        fontWeight: '700'
      }}>
        <Lock size={20} />
        <span>Administrator privileges are required to view or modify SMTP email settings.</span>
      </div>
    );
  }

  const fmtUpdated = meta.updated_at
    ? new Date(meta.updated_at).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  const sourceLabel =
    meta.source === 'db'
      ? 'Database (One-Time Admin Setup)'
      : meta.source === 'env'
      ? 'Server .env Fallback'
      : 'Not Configured';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%' }}>
      {toast && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '12px',
          backgroundColor: toast.type === 'error' ? '#fef2f2' : '#ecfdf5',
          border: `1px solid ${toast.type === 'error' ? '#fecaca' : '#a7f3d0'}`,
          color: toast.type === 'error' ? '#991b1b' : '#065f46',
          fontSize: '13px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Status Card */}
      <div style={{
        background: 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)',
        color: '#ffffff',
        borderRadius: '18px',
        padding: '20px 24px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '14px',
        border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            backgroundColor: 'rgba(108, 86, 219, 0.35)',
            border: '1px solid rgba(165, 180, 252, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Mail size={21} color="#e0e7ff" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '900', letterSpacing: '-0.01em' }}>
              Student Feedback Confirmation Email Settings
            </h2>
            <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: '#cbd5e1' }}>
              One-time setup saved in PostgreSQL — only Administrators can view or change. Applies immediately on live without server restart.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span style={{
            padding: '5px 12px',
            borderRadius: '9999px',
            fontSize: '11.5px',
            fontWeight: '800',
            backgroundColor: loading
              ? 'rgba(148,163,184,0.2)'
              : meta.configured && form.is_enabled
              ? 'rgba(16,185,129,0.2)'
              : 'rgba(245,158,11,0.2)',
            border: `1px solid ${
              loading
                ? 'rgba(203,213,225,0.4)'
                : meta.configured && form.is_enabled
                ? 'rgba(52,211,153,0.45)'
                : 'rgba(251,191,36,0.45)'
            }`,
            color: loading
              ? '#e2e8f0'
              : meta.configured && form.is_enabled
              ? '#6ee7b7'
              : '#fde68a',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <ShieldCheck size={13} />
            {loading ? 'Checking...' : meta.configured && form.is_enabled ? 'Ready & Active' : meta.configured ? 'Paused' : 'Needs Setup'}
          </span>

          {!loading && (
            <span style={{
              padding: '5px 12px',
              borderRadius: '9999px',
              fontSize: '11.5px',
              fontWeight: '700',
              backgroundColor: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#e2e8f0',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}>
              <Server size={12} /> {sourceLabel}
            </span>
          )}

          <button
            type="button"
            onClick={loadSettings}
            style={{
              minHeight: '34px',
              padding: '6px 12px',
              borderRadius: '9px',
              border: '1px solid rgba(255,255,255,0.25)',
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{
          padding: '44px',
          textAlign: 'center',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          color: '#64748b',
          fontWeight: '600'
        }}>
          Loading administrator email settings...
        </div>
      ) : (
        <>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Card 1: SMTP Server */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '900', color: '#0f172a' }}>
                    1. SMTP Server &amp; Sender Account
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    For Gmail, use <strong>smtp.gmail.com</strong>, Port <strong>587 (TLS)</strong> or <strong>465 (SSL)</strong>, and a 16-character Google App Password.
                  </p>
                </div>

                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  backgroundColor: form.is_enabled ? '#ecfdf5' : '#f1f5f9',
                  border: `1.5px solid ${form.is_enabled ? '#10b981' : '#cbd5e1'}`,
                  color: form.is_enabled ? '#065f46' : '#475569',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}>
                  <input
                    type="checkbox"
                    checked={form.is_enabled}
                    onChange={(e) => setForm((p) => ({ ...p, is_enabled: e.target.checked }))}
                  />
                  <span>{form.is_enabled ? 'Auto-Send Enabled' : 'Auto-Send Paused'}</span>
                </label>
              </div>

              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle} htmlFor="es-host">SMTP Host *</label>
                  <input
                    id="es-host"
                    type="text"
                    required
                    value={form.smtp_host}
                    onChange={(e) => setForm((p) => ({ ...p, smtp_host: e.target.value }))}
                    placeholder="smtp.gmail.com"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-port">Port *</label>
                  <input
                    id="es-port"
                    type="number"
                    min={1}
                    max={65535}
                    required
                    value={form.smtp_port}
                    onChange={(e) => setForm((p) => ({ ...p, smtp_port: e.target.value }))}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-enc">Encryption *</label>
                  <select
                    id="es-enc"
                    value={form.encryption}
                    onChange={(e) => {
                      const nextEnc = e.target.value;
                      setForm((p) => ({
                        ...p,
                        encryption: nextEnc,
                        smtp_port: nextEnc === 'ssl' ? 465 : (nextEnc === 'tls' ? 587 : p.smtp_port)
                      }));
                    }}
                    style={inputStyle}
                  >
                    <option value="tls">TLS (STARTTLS - 587)</option>
                    <option value="ssl">SSL (465)</option>
                    <option value="none">None (25)</option>
                  </select>
                </div>
              </div>

              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle} htmlFor="es-user">SMTP Username / Gmail *</label>
                  <input
                    id="es-user"
                    type="email"
                    autoComplete="off"
                    value={form.smtp_username}
                    onChange={(e) => setForm((p) => ({
                      ...p,
                      smtp_username: e.target.value,
                      from_email: p.from_email || e.target.value
                    }))}
                    placeholder="rathinam.notification@gmail.com"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-pass">
                    App Password {meta.has_password ? '(Saved — leave blank to keep)' : '*'}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="es-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.smtp_password}
                      onChange={(e) => setForm((p) => ({ ...p, smtp_password: e.target.value }))}
                      placeholder={meta.has_password ? '•••••••••••••••• (unchanged)' : 'Enter 16-char Gmail App Password'}
                      style={{ ...inputStyle, paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: '4px',
                        display: 'inline-flex'
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{
                padding: '9px 12px',
                borderRadius: '10px',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '7px'
              }}>
                <Lock size={14} color="#6c56db" style={{ flexShrink: 0 }} />
                <span>
                  Admin-only: saved once in PostgreSQL and never displayed back in plaintext. Spaces in pasted Gmail App Passwords are stripped automatically.
                  {meta.source === 'db' && (meta.updated_by || fmtUpdated)
                    ? ` Last updated${meta.updated_by ? ` by ${meta.updated_by}` : ''}${fmtUpdated ? ` on ${fmtUpdated}` : ''}.`
                    : ''}
                </span>
              </div>
            </div>

            {/* Card 2: Sender & Template */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '900', color: '#0f172a' }}>
                2. Sender Details &amp; Confirmation Message
              </h3>

              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle} htmlFor="es-from-name">From Name</label>
                  <input
                    id="es-from-name"
                    type="text"
                    value={form.from_name}
                    onChange={(e) => setForm((p) => ({ ...p, from_name: e.target.value }))}
                    placeholder="Rathinam Transport Team"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-from-email">From Email</label>
                  <input
                    id="es-from-email"
                    type="email"
                    value={form.from_email}
                    onChange={(e) => setForm((p) => ({ ...p, from_email: e.target.value }))}
                    placeholder="rathinam.notification@gmail.com"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-reply-to">Reply-To Email (optional)</label>
                  <input
                    id="es-reply-to"
                    type="email"
                    value={form.reply_to}
                    onChange={(e) => setForm((p) => ({ ...p, reply_to: e.target.value }))}
                    placeholder="transport@rathinam.in"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-cc">CC Copy Emails (optional, comma-separated)</label>
                  <input
                    id="es-cc"
                    type="text"
                    value={form.cc_emails}
                    onChange={(e) => setForm((p) => ({ ...p, cc_emails: e.target.value }))}
                    placeholder="manager@rathinam.in, ops@rathinam.in"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle} htmlFor="es-subject">Subject Template</label>
                <input
                  id="es-subject"
                  type="text"
                  value={form.subject_template}
                  onChange={(e) => setForm((p) => ({ ...p, subject_template: e.target.value }))}
                  style={inputStyle}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
                  {PLACEHOLDER_TOKENS.map((tok) => (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, subject_template: `${p.subject_template} ${tok}`.trim() }))}
                      style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#f8fafc',
                        color: '#4f46e5',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      + {tok}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={labelStyle} htmlFor="es-intro">Message Body Intro</label>
                <textarea
                  id="es-intro"
                  rows={3}
                  value={form.intro_message}
                  onChange={(e) => setForm((p) => ({ ...p, intro_message: e.target.value }))}
                  style={{ ...inputStyle, minHeight: '82px', resize: 'vertical' }}
                />
              </div>

              <label style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12.5px',
                fontWeight: '700',
                color: '#1e293b',
                cursor: 'pointer'
              }}>
                <input
                  type="checkbox"
                  checked={form.include_form_details}
                  onChange={(e) => setForm((p) => ({ ...p, include_form_details: e.target.checked }))}
                />
                <span>Include full submitted bus, student &amp; feedback answers in confirmation email</span>
              </label>
            </div>

            {/* Card 3: Low-Score Alert Emails (Score <= 2) */}
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #fecaca',
              borderLeft: '4px solid #dc2626',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '900', color: '#991b1b' }}>
                    3. Low-Score Alert Emails (Score 1–2 Stars Only)
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    Emails are sent <strong>only when a student rates 1 or 2 stars</strong> on any feedback score — sent to <strong>both the Student (reporter)</strong> and the <strong>Operations Team</strong> below. Normal 3–5 star reviews do not send emails.
                  </p>
                </div>

                <label style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 14px',
                  borderRadius: '9999px',
                  backgroundColor: form.low_score_alerts_enabled ? '#fef2f2' : '#f1f5f9',
                  border: `1.5px solid ${form.low_score_alerts_enabled ? '#dc2626' : '#cbd5e1'}`,
                  color: form.low_score_alerts_enabled ? '#991b1b' : '#475569',
                  fontSize: '12.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}>
                  <input
                    type="checkbox"
                    checked={form.low_score_alerts_enabled}
                    onChange={(e) => setForm((p) => ({ ...p, low_score_alerts_enabled: e.target.checked }))}
                  />
                  <span>{form.low_score_alerts_enabled ? 'Low-Score Alerts On' : 'Alerts Paused'}</span>
                </label>
              </div>

              <div className="responsive-form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelStyle} htmlFor="es-alert-1">Alert Email 1</label>
                  <input
                    id="es-alert-1"
                    type="email"
                    value={form.low_score_alert_email_1}
                    onChange={(e) => setForm((p) => ({ ...p, low_score_alert_email_1: e.target.value }))}
                    placeholder="transport.head@rathinam.in"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle} htmlFor="es-alert-2">Alert Email 2</label>
                  <input
                    id="es-alert-2"
                    type="email"
                    value={form.low_score_alert_email_2}
                    onChange={(e) => setForm((p) => ({ ...p, low_score_alert_email_2: e.target.value }))}
                    placeholder="admin.escalation@rathinam.in"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    minHeight: '42px',
                    padding: '9px 24px',
                    borderRadius: '11px',
                    border: 'none',
                    backgroundColor: '#6c56db',
                    color: '#ffffff',
                    fontSize: '13.5px',
                    fontWeight: '800',
                    cursor: saving ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    boxShadow: '0 4px 14px rgba(108, 86, 219, 0.28)'
                  }}
                >
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Email Settings'}
                </button>
              </div>
            </div>
          </form>

          {/* Card 3: Test Delivery */}
          <form
            onSubmit={handleSendTest}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              borderLeft: '4px solid #10b981',
              padding: '18px 22px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: '12px'
            }}
          >
            <div style={{ flex: '1 1 260px' }}>
              <label style={labelStyle} htmlFor="es-test-email">
                <Sparkles size={12} style={{ verticalAlign: '-1px', marginRight: '4px', color: '#10b981' }} />
                Send Test Confirmation Email (verifies live SMTP &amp; SSL fallback)
              </label>
              <input
                id="es-test-email"
                type="email"
                required
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="your.email@gmail.com"
                style={inputStyle}
              />
            </div>
            <button
              type="submit"
              disabled={testing}
              style={{
                minHeight: '40px',
                padding: '8px 20px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '800',
                cursor: testing ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Send size={14} /> {testing ? 'Sending Test...' : 'Send Test Email'}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
