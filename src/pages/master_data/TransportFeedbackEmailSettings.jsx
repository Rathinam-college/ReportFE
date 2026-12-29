import React, { useState, useEffect } from 'react';
import {
  Mail, Save, Send, ShieldCheck, CheckCircle2, AlertCircle, Lock,
  Server, Eye, EyeOff, FileText, Trash2, Sparkles
} from 'lucide-react';

const SMTP_PRESETS = [
  { id: 'gmail', label: 'Gmail / Google Workspace', host: 'smtp.gmail.com', port: 587, encryption: 'tls' },
  { id: 'outlook', label: 'Outlook / Office 365', host: 'smtp.office365.com', port: 587, encryption: 'tls' },
  { id: 'zoho', label: 'Zoho Mail', host: 'smtp.zoho.in', port: 465, encryption: 'ssl' },
  { id: 'custom', label: 'Custom SMTP', host: '', port: 587, encryption: 'tls' }
];

const TEMPLATE_VARS = [
  '{ticket_ref}', '{name}', '{roll_no}', '{bus}', '{fleet}', '{route}', '{type}'
];

const DEFAULT_SETTINGS = {
  is_enabled: false,
  smtp_host: 'smtp.gmail.com',
  smtp_port: 587,
  encryption: 'tls',
  smtp_username: '',
  smtp_password: '',
  has_password: false,
  clear_password: false,
  from_name: 'Rathinam Transport Team',
  from_email: '',
  reply_to: '',
  cc_emails: '',
  subject_template: 'Feedback Received ({ticket_ref}) - Rathinam Campus Transport',
  intro_message:
    'Thank you for sharing your feedback with Rathinam Group of Institutions. We have received your submission and our transport operations team will review it shortly.',
  include_form_details: true,
  updated_by: '',
  updated_at: ''
};

const inputStyle = {
  width: '100%',
  minHeight: '40px',
  padding: '8px 12px',
  borderRadius: '10px',
  border: '1.5px solid #CBD5E1',
  backgroundColor: '#ffffff',
  color: '#0F172A',
  fontSize: '13px',
  fontWeight: '500',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: "'Plus Jakarta Sans', sans-serif"
};

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: '800',
  color: '#14245C',
  marginBottom: '5px'
};

export default function TransportFeedbackEmailSettings({ onFlash }) {
  const [form, setForm] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState(null); // { type: 'success'|'error', text }

  const notify = (type, text) => {
    setFeedbackBanner({ type, text });
    if (onFlash) onFlash(type, text);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAccessDenied(false);
    fetch('/api/transport/feedback/email-settings', { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 403) {
          if (active) setAccessDenied(true);
          return null;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.detail || 'Could not load email settings');
        return data;
      })
      .then((data) => {
        if (!active || !data) return;
        setForm({
          ...DEFAULT_SETTINGS,
          ...data,
          smtp_password: '',
          clear_password: false
        });
      })
      .catch((err) => {
        if (active) notify('error', err.message || 'Failed to load email settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const applyPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      smtp_host: preset.host || prev.smtp_host,
      smtp_port: preset.port,
      encryption: preset.encryption
    }));
  };

  const insertVar = (token) => {
    setForm((prev) => ({
      ...prev,
      subject_template: `${prev.subject_template || ''}${prev.subject_template && !prev.subject_template.endsWith(' ') ? ' ' : ''}${token}`
    }));
  };

  const buildPayload = () => ({
    is_enabled: Boolean(form.is_enabled),
    smtp_host: form.smtp_host.trim(),
    smtp_port: Number(form.smtp_port) || 587,
    encryption: form.encryption,
    smtp_username: form.smtp_username.trim(),
    smtp_password: form.smtp_password,
    clear_password: Boolean(form.clear_password),
    from_name: form.from_name.trim(),
    from_email: form.from_email.trim(),
    reply_to: form.reply_to.trim(),
    cc_emails: form.cc_emails.trim(),
    subject_template: form.subject_template.trim(),
    intro_message: form.intro_message.trim(),
    include_form_details: Boolean(form.include_form_details)
  });

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSaving(true);
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/transport/feedback/email-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload())
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not save email settings.');
      if (data.settings) {
        setForm({
          ...DEFAULT_SETTINGS,
          ...data.settings,
          smtp_password: '',
          clear_password: false
        });
      }
      notify('success', data.message || 'Email settings saved successfully.');
    } catch (err) {
      notify('error', err.message || 'Failed to save email settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) {
      notify('error', 'Enter a recipient email address to send the test confirmation.');
      return;
    }
    setTesting(true);
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/transport/feedback/email-settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to_email: testEmail.trim(),
          override_settings: buildPayload()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Failed to send test email.');
      notify('success', data.message || `Test email sent to ${testEmail.trim()}!`);
    } catch (err) {
      notify('error', err.message || 'Test email failed.');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '48px', textAlign: 'center', color: '#64748B', fontWeight: '600', backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2' }}>
        Loading confirmation email settings...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div style={{ padding: '40px 24px', textAlign: 'center', backgroundColor: '#FEF2F2', borderRadius: '16px', border: '1px solid #FECACA', color: '#991B1B' }}>
        <Lock size={28} style={{ marginBottom: '8px' }} />
        <div style={{ fontSize: '15px', fontWeight: '800' }}>Administrator Access Required</div>
        <p style={{ margin: '6px 0 0 0', fontSize: '13px' }}>
          Only administrators can view or update SMTP confirmation email settings.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Status & Enable Toggle Card */}
      <div style={{
        backgroundColor: form.is_enabled ? '#E4F6EC' : '#F8FAFC',
        border: form.is_enabled ? '1.5px solid #86EFAC' : '1.5px solid #CBD5E1',
        borderRadius: '16px', padding: '16px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px', height: '42px', borderRadius: '12px',
            backgroundColor: form.is_enabled ? '#18A058' : '#94A3B8',
            color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
          }}>
            <Mail size={20} />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: '800', color: form.is_enabled ? '#0F6B3A' : '#334155' }}>
              {form.is_enabled ? 'Auto-Confirmation Email is ON' : 'Auto-Confirmation Email is OFF'}
            </div>
            <div style={{ fontSize: '12.5px', color: form.is_enabled ? '#166534' : '#64748B', fontWeight: '500' }}>
              Automatically emails students &ldquo;We received your feedback&rdquo; with all submitted form details right after submission.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setForm((p) => ({ ...p, is_enabled: !p.is_enabled }))}
          aria-pressed={form.is_enabled}
          style={{
            minHeight: '42px', padding: '8px 18px', borderRadius: '9999px',
            border: 'none',
            backgroundColor: form.is_enabled ? '#18A058' : '#14245C',
            color: '#ffffff', fontSize: '12.5px', fontWeight: '800',
            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px'
          }}
        >
          <span style={{
            width: '10px', height: '10px', borderRadius: '50%',
            backgroundColor: form.is_enabled ? '#BBF7D0' : '#F5A524'
          }} />
          {form.is_enabled ? 'Enabled — Click to Disable' : 'Disabled — Click to Enable'}
        </button>
      </div>

      {feedbackBanner && (
        <div style={{
          padding: '12px 16px', borderRadius: '12px',
          backgroundColor: feedbackBanner.type === 'success' ? '#E4F6EC' : '#FEF2F2',
          border: feedbackBanner.type === 'success' ? '1px solid #86EFAC' : '1px solid #FECACA',
          color: feedbackBanner.type === 'success' ? '#0F6B3A' : '#991B1B',
          fontSize: '13px', fontWeight: '700',
          display: 'flex', alignItems: 'center', gap: '8px'
        }}>
          {feedbackBanner.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {/* 1. SMTP Server Settings */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
            <Server size={17} color="#2F4BB8" />
            <span>1. Outgoing Mail Server (SMTP)</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {SMTP_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => applyPreset(pr)}
                style={{
                  padding: '5px 11px', borderRadius: '8px',
                  border: form.smtp_host === pr.host && pr.host ? '1.5px solid #14245C' : '1px solid #CBD5E1',
                  backgroundColor: form.smtp_host === pr.host && pr.host ? '#EAF0FF' : '#F8FAFC',
                  color: '#14245C', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer'
                }}
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          <div>
            <label style={labelStyle}>SMTP Host *</label>
            <input
              type="text"
              placeholder="smtp.gmail.com"
              value={form.smtp_host}
              onChange={(e) => setForm((p) => ({ ...p, smtp_host: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Port *</label>
            <input
              type="number"
              min={1}
              max={65535}
              value={form.smtp_port}
              onChange={(e) => setForm((p) => ({ ...p, smtp_port: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Security / Encryption</label>
            <select
              value={form.encryption}
              onChange={(e) => {
                const enc = e.target.value;
                setForm((p) => ({
                  ...p,
                  encryption: enc,
                  smtp_port: enc === 'ssl' ? 465 : (enc === 'tls' ? 587 : p.smtp_port)
                }));
              }}
              style={inputStyle}
            >
              <option value="tls">STARTTLS (Recommended · Port 587)</option>
              <option value="ssl">SSL / TLS (Port 465)</option>
              <option value="none">None (Plain)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
          <div>
            <label style={labelStyle}>SMTP Username (Email Address)</label>
            <input
              type="text"
              placeholder="transport@rathinam.in"
              value={form.smtp_username}
              onChange={(e) => setForm((p) => ({ ...p, smtp_username: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', gap: '8px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>SMTP Password / App Password</label>
              {form.has_password && !form.clear_password && (
                <span style={{ fontSize: '10.5px', fontWeight: '800', color: '#0F6B3A', backgroundColor: '#E4F6EC', padding: '2px 7px', borderRadius: '9999px' }}>
                  Saved securely
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder={form.has_password && !form.clear_password ? 'Leave blank to keep saved password' : 'Enter 16-char App Password'}
                  value={form.smtp_password}
                  onChange={(e) => setForm((p) => ({ ...p, smtp_password: e.target.value, clear_password: false }))}
                  style={{ ...inputStyle, paddingRight: '38px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: '#64748B',
                    display: 'inline-flex', alignItems: 'center'
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {form.has_password && !form.clear_password && (
                <button
                  type="button"
                  title="Clear saved SMTP password"
                  onClick={() => setForm((p) => ({ ...p, smtp_password: '', clear_password: true }))}
                  style={{
                    padding: '0 10px', borderRadius: '9px', border: '1px solid #FECACA',
                    backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center'
                  }}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
            {form.clear_password && (
              <div style={{ fontSize: '11px', color: '#DC2626', fontWeight: '700', marginTop: '4px' }}>
                Saved password will be cleared when you click Save.
              </div>
            )}
          </div>
        </div>

        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: '8px',
          padding: '10px 12px', borderRadius: '10px',
          backgroundColor: '#F3F6FB', border: '1px solid #D5DCEE',
          fontSize: '12px', color: '#334155', lineHeight: 1.45
        }}>
          <ShieldCheck size={16} color="#14245C" style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>
            <strong>Security note:</strong> For Gmail / Google Workspace, enable 2-Step Verification and create a 16-character <strong>App Password</strong>. Saved passwords are never sent back to the browser.
          </span>
        </div>
      </div>

      {/* 2. Sender & Copy Settings */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
          2. Sender &amp; Transport Copy Recipients
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div>
            <label style={labelStyle}>Sender Display Name</label>
            <input
              type="text"
              placeholder="Rathinam Transport Team"
              value={form.from_name}
              onChange={(e) => setForm((p) => ({ ...p, from_name: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>From Email Address</label>
            <input
              type="email"
              placeholder="transport@rathinam.in"
              value={form.from_email}
              onChange={(e) => setForm((p) => ({ ...p, from_email: e.target.value }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Reply-To Email (Optional)</label>
            <input
              type="email"
              placeholder="transport.helpdesk@rathinam.in"
              value={form.reply_to}
              onChange={(e) => setForm((p) => ({ ...p, reply_to: e.target.value }))}
              style={inputStyle}
            />
          </div>
        </div>
        <div>
          <label style={labelStyle}>CC Copy Emails (Optional — comma-separated)</label>
          <input
            type="text"
            placeholder="transport.manager@rathinam.in, ops@rathinam.in"
            value={form.cc_emails}
            onChange={(e) => setForm((p) => ({ ...p, cc_emails: e.target.value }))}
            style={inputStyle}
          />
          <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
            Every student confirmation email can also CC your transport office automatically.
          </div>
        </div>
      </div>

      {/* 3. Email Template */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>
          <FileText size={17} color="#2F4BB8" />
          <span>3. Student Confirmation Email Content</span>
        </div>

        <div>
          <label style={labelStyle}>Email Subject</label>
          <input
            type="text"
            value={form.subject_template}
            onChange={(e) => setForm((p) => ({ ...p, subject_template: e.target.value }))}
            style={inputStyle}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <Sparkles size={12} /> Insert tag:
            </span>
            {TEMPLATE_VARS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insertVar(v)}
                style={{
                  padding: '2px 8px', borderRadius: '6px', border: '1px solid #BFDBFE',
                  backgroundColor: '#EAF0FF', color: '#1E3A8A', fontSize: '11px', fontWeight: '700', cursor: 'pointer'
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={labelStyle}>Greeting / Confirmation Message</label>
          <textarea
            rows={4}
            value={form.intro_message}
            onChange={(e) => setForm((p) => ({ ...p, intro_message: e.target.value }))}
            style={{ ...inputStyle, minHeight: '92px', resize: 'vertical' }}
          />
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', fontSize: '13px', fontWeight: '700', color: '#14245C', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={form.include_form_details}
            onChange={(e) => setForm((p) => ({ ...p, include_form_details: e.target.checked }))}
          />
          Include full submitted form details (bus, route, stop, date, all answers &amp; suggestions) in the email
        </label>
      </div>

      {/* 4. Save & Send Test Email */}
      <div style={{
        backgroundColor: '#FFFBEB', borderRadius: '16px', border: '1.5px solid #F5A524',
        padding: '16px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '14px'
      }}>
        <div style={{ flex: '1 1 280px' }}>
          <label style={{ ...labelStyle, color: '#8A4A00' }}>Test Confirmation Email</label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="email"
              placeholder="Enter your email to test (e.g. admin@rathinam.in)"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              style={{ ...inputStyle, flex: '1 1 220px', borderColor: '#FCD34D' }}
            />
            <button
              type="button"
              disabled={testing}
              onClick={handleSendTest}
              style={{
                minHeight: '40px', padding: '8px 16px', borderRadius: '10px',
                border: '1.5px solid #14245C', backgroundColor: '#ffffff', color: '#14245C',
                fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: '6px'
              }}
            >
              <Send size={14} /> {testing ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
          <button
            type="submit"
            disabled={saving}
            style={{
              minHeight: '42px', padding: '9px 22px', borderRadius: '10px',
              border: 'none', backgroundColor: '#14245C', color: '#F5A524',
              fontSize: '13.5px', fontWeight: '900', cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: '7px',
              boxShadow: '0 4px 12px rgba(20, 36, 92, 0.22)'
            }}
          >
            <Save size={15} /> {saving ? 'Saving...' : 'Save Email Settings'}
          </button>
          {form.updated_by && (
            <span style={{ fontSize: '11px', color: '#78350F', fontWeight: '600' }}>
              Last updated by {form.updated_by}{form.updated_at ? ` · ${String(form.updated_at).slice(0, 16).replace('T', ' ')}` : ''}
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
