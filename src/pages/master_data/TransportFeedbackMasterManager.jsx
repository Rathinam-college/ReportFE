import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Bus, Plus, Trash2, Edit3, Save, RefreshCw, ArrowUp, ArrowDown,
  ExternalLink, CheckCircle2, AlertCircle, X, Search, MapPin, Copy,
  ListChecks, ChevronDownSquare, CheckSquare, Star, AlignLeft, Type, Eye, EyeOff, QrCode, Mail
} from 'lucide-react';
import { APP_BASE } from '../../utils/api';
import TransportFeedbackQrModal from '../../components/transport/TransportFeedbackQrModal';
import TransportFeedbackEmailSettings from './TransportFeedbackEmailSettings';

const QUESTION_TYPE_META = [
  { id: 'multiple_choice', label: 'Multiple Choice', Icon: ListChecks, hasOptions: true },
  { id: 'dropdown', label: 'Dropdown', Icon: ChevronDownSquare, hasOptions: true },
  { id: 'checkboxes', label: 'Checkboxes', Icon: CheckSquare, hasOptions: true },
  { id: 'star_rating', label: 'Star Rating (1–5★)', Icon: Star, hasOptions: false },
  { id: 'short_answer', label: 'Short Answer', Icon: Type, hasOptions: false },
  { id: 'paragraph', label: 'Paragraph', Icon: AlignLeft, hasOptions: false }
];

const getTypeMeta = (t) => QUESTION_TYPE_META.find((m) => m.id === t) || QUESTION_TYPE_META[0];

const inputStyle = {
  width: '100%',
  minHeight: '38px',
  padding: '7px 11px',
  borderRadius: '9px',
  border: '1.5px solid #CBD5E1',
  backgroundColor: '#ffffff',
  color: '#0F172A',
  fontSize: '13px',
  fontWeight: '500',
  boxSizing: 'border-box',
  outline: 'none',
  fontFamily: "'Plus Jakarta Sans', sans-serif"
};

function TogglePill({ active, onLabel, offLabel, onClick, activeColor = '#14245C', activeText = '#F5A524' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={{
        minHeight: '34px',
        padding: '5px 12px',
        borderRadius: '9999px',
        border: active ? `1.5px solid ${activeColor}` : '1px solid #CBD5E1',
        backgroundColor: active ? activeColor : '#F8FAFC',
        color: active ? activeText : '#64748B',
        fontSize: '11.5px',
        fontWeight: '800',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        cursor: 'pointer'
      }}
    >
      <span style={{
        width: '8px',
        height: '8px',
        borderRadius: '50%',
        backgroundColor: active ? activeText : '#CBD5E1'
      }} />
      <span>{active ? onLabel : offLabel}</span>
    </button>
  );
}

export default function TransportFeedbackMasterManager() {
  const [activeTab, setActiveTab] = useState('questions'); // 'questions' | 'buses'
  const [fleets, setFleets] = useState([]);
  const [buses, setBuses] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Bus tab states
  const [busFleetFilter, setBusFleetFilter] = useState('all');
  const [busSearch, setBusSearch] = useState('');
  const [busModalOpen, setBusModalOpen] = useState(false);
  const [editingBus, setEditingBus] = useState(null);
  const [busForm, setBusForm] = useState({
    fleet: 'University',
    vehicle_no: '',
    route_name: '',
    boarding_points_text: '',
    is_active: true,
    display_order: 0
  });
  const [savingBus, setSavingBus] = useState(false);

  // Fleet inline add/edit
  const [fleetForm, setFleetForm] = useState({ fleet_name: '', display_label: '' });
  const [editingFleetId, setEditingFleetId] = useState(null);
  const [savingFleet, setSavingFleet] = useState(false);

  // Question builder states
  const [newQuestionDraft, setNewQuestionDraft] = useState(null);
  const [savingQId, setSavingQId] = useState(null);

  // QR Code & Bus Sticker Modal state
  const [qrModalCfg, setQrModalCfg] = useState({ open: false, mode: 'universal', fleet: '', bus: '', route: '' });

  const publicFormUrl = useMemo(() => {
    if (typeof window === 'undefined') return `${APP_BASE}/#transport-feedback`;
    return `${window.location.origin}${APP_BASE}/#transport-feedback`;
  }, []);

  const flash = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [flRes, busRes, qRes] = await Promise.all([
        fetch('/api/transport/feedback/master/fleets').then((r) => r.json()),
        fetch('/api/transport/feedback/master/buses').then((r) => r.json()),
        fetch('/api/transport/feedback/master/questions').then((r) => r.json())
      ]);
      setFleets(Array.isArray(flRes?.items) ? flRes.items : []);
      setBuses(Array.isArray(busRes?.items) ? busRes.items : []);
      setQuestions(
        Array.isArray(qRes?.items)
          ? qRes.items.map((q) => ({ ...q, options: Array.isArray(q.options) ? q.options : [], _dirty: false }))
          : []
      );
    } catch (err) {
      flash('error', err.message || 'Failed to load feedback master data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // ---------------- FLEETS CRUD ----------------
  const handleSaveFleet = async (e) => {
    e.preventDefault();
    if (!fleetForm.fleet_name.trim()) {
      flash('error', 'Enter a Fleet code/name');
      return;
    }
    setSavingFleet(true);
    try {
      const url = editingFleetId
        ? `/api/transport/feedback/master/fleets/${editingFleetId}`
        : '/api/transport/feedback/master/fleets';
      const method = editingFleetId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fleet_name: fleetForm.fleet_name.trim(),
          display_label: (fleetForm.display_label || fleetForm.fleet_name).trim(),
          is_active: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not save fleet');
      flash('success', editingFleetId ? 'Fleet updated!' : 'Fleet added!');
      setFleetForm({ fleet_name: '', display_label: '' });
      setEditingFleetId(null);
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    } finally {
      setSavingFleet(false);
    }
  };

  const handleToggleFleet = async (fl) => {
    try {
      const res = await fetch(`/api/transport/feedback/master/fleets/${fl.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fleet_name: fl.fleet_name,
          display_label: fl.display_label,
          is_active: !fl.is_active,
          display_order: fl.display_order || 0
        })
      });
      if (!res.ok) throw new Error('Failed to update fleet');
      await loadAll();
      flash('success', `${fl.display_label} ${fl.is_active ? 'hidden' : 'shown'} on student form`);
    } catch (err) {
      flash('error', err.message);
    }
  };

  const handleDeleteFleet = async (fl) => {
    if (!window.confirm(`Delete fleet "${fl.display_label}"?`)) return;
    try {
      const res = await fetch(`/api/transport/feedback/master/fleets/${fl.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete fleet');
      flash('success', 'Fleet deleted');
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    }
  };

  // ---------------- BUSES / ROUTES / STOPS CRUD ----------------
  const openAddBusModal = () => {
    setEditingBus(null);
    setBusForm({
      fleet: fleets[0]?.fleet_name || 'University',
      vehicle_no: '',
      route_name: '',
      boarding_points_text: '',
      is_active: true,
      display_order: 0
    });
    setBusModalOpen(true);
  };

  const openEditBusModal = (b) => {
    setEditingBus(b);
    setBusForm({
      fleet: b.fleet,
      vehicle_no: b.vehicle_no,
      route_name: b.route_name || '',
      boarding_points_text: (b.boarding_points || []).join('\n'),
      is_active: b.is_active !== false,
      display_order: b.display_order || 0
    });
    setBusModalOpen(true);
  };

  const handleSaveBus = async (e) => {
    e.preventDefault();
    if (!busForm.vehicle_no.trim()) {
      flash('error', 'Bus / Vehicle Number is required');
      return;
    }
    const stops = busForm.boarding_points_text
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    setSavingBus(true);
    try {
      const url = editingBus
        ? `/api/transport/feedback/master/buses/${editingBus.id}`
        : '/api/transport/feedback/master/buses';
      const method = editingBus ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fleet: busForm.fleet,
          vehicle_no: busForm.vehicle_no.trim(),
          route_name: busForm.route_name.trim(),
          boarding_points: stops,
          is_active: busForm.is_active,
          display_order: Number(busForm.display_order || 0)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not save bus');
      flash('success', editingBus ? 'Bus updated in DB!' : 'Bus added to student form!');
      setBusModalOpen(false);
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    } finally {
      setSavingBus(false);
    }
  };

  const handleDeleteBus = async (b) => {
    if (!window.confirm(`Delete bus "${b.vehicle_no}" (${b.fleet}) from the feedback form?`)) return;
    try {
      const res = await fetch(`/api/transport/feedback/master/buses/${b.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      flash('success', `Deleted ${b.vehicle_no}`);
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    }
  };

  const handleSyncBuses = async () => {
    try {
      const res = await fetch('/api/transport/feedback/master/buses/sync-from-fleet', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Sync failed');
      flash('success', data.message || 'Synced buses from fleet ledger!');
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    }
  };

  const filteredBuses = useMemo(() => {
    const q = busSearch.trim().toLowerCase();
    return buses.filter((b) => {
      if (busFleetFilter !== 'all' && b.fleet.toLowerCase() !== busFleetFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        b.vehicle_no.toLowerCase().includes(q) ||
        (b.route_name || '').toLowerCase().includes(q) ||
        b.fleet.toLowerCase().includes(q) ||
        (b.boarding_points || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [buses, busFleetFilter, busSearch]);

  // ---------------- QUESTIONS BUILDER (GOOGLE FORMS STYLE) ----------------
  const patchQuestionLocal = (id, patch) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch, _dirty: true } : q))
    );
  };

  const handleSaveQuestion = async (q) => {
    if (!q.question_text.trim()) {
      flash('error', 'Question text cannot be empty');
      return;
    }
    const meta = getTypeMeta(q.question_type);
    const cleanOpts = (q.options || []).map((o) => String(o || '').trim()).filter(Boolean);
    if (meta.hasOptions && cleanOpts.length === 0) {
      flash('error', 'Add at least one option for choice/dropdown questions');
      return;
    }
    setSavingQId(q.id);
    try {
      const res = await fetch(`/api/transport/feedback/master/questions/${q.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_text: q.question_text.trim(),
          question_type: q.question_type,
          options: meta.hasOptions ? cleanOpts : [],
          placeholder: q.placeholder || '',
          is_required: Boolean(q.is_required),
          is_active: q.is_active !== false,
          display_order: q.display_order
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Save failed');
      setQuestions((prev) => prev.map((x) => (x.id === q.id ? { ...q, options: meta.hasOptions ? cleanOpts : [], _dirty: false } : x)));
      flash('success', 'Question saved & live on student form!');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setSavingQId(null);
    }
  };

  const handleCreateNewQuestion = async (draft) => {
    if (!draft.question_text.trim()) {
      flash('error', 'Enter a question first');
      return;
    }
    const meta = getTypeMeta(draft.question_type);
    const cleanOpts = (draft.options || []).map((o) => String(o || '').trim()).filter(Boolean);
    if (meta.hasOptions && cleanOpts.length === 0) {
      flash('error', 'Add at least one option');
      return;
    }
    setSavingQId('__NEW__');
    try {
      const res = await fetch('/api/transport/feedback/master/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_text: draft.question_text.trim(),
          question_type: draft.question_type,
          options: meta.hasOptions ? cleanOpts : [],
          placeholder: draft.placeholder || '',
          is_required: Boolean(draft.is_required),
          is_active: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Could not create question');
      setNewQuestionDraft(null);
      await loadAll();
      flash('success', 'New question added & live on student form!');
    } catch (err) {
      flash('error', err.message);
    } finally {
      setSavingQId(null);
    }
  };

  const handleDuplicateQuestion = async (q) => {
    await handleCreateNewQuestion({
      question_text: `${q.question_text} (Copy)`,
      question_type: q.question_type,
      options: [...(q.options || [])],
      placeholder: q.placeholder || '',
      is_required: q.is_required
    });
  };

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm(`Delete question "${q.question_text}" from the form? Existing saved answers remain safe in database.`)) return;
    try {
      const res = await fetch(`/api/transport/feedback/master/questions/${q.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      flash('success', 'Question deleted');
      await loadAll();
    } catch (err) {
      flash('error', err.message);
    }
  };

  const handleMoveQuestion = async (idx, dir) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    const next = [...questions];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setQuestions(next);
    try {
      const res = await fetch('/api/transport/feedback/master/questions/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ordered_ids: next.map((x) => x.id) })
      });
      if (!res.ok) throw new Error('Reorder failed');
      flash('success', 'Question order updated!');
    } catch (err) {
      flash('error', err.message);
      loadAll();
    }
  };

  const renderOptionsEditor = (opts, onChangeOpts) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
      <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#475569' }}>Answer Options</div>
      {(opts || []).map((opt, oi) => (
        <div key={oi} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ fontSize: '12px', fontWeight: '800', color: '#94A3B8', width: '18px', textAlign: 'center' }}>{oi + 1}.</span>
          <input
            type="text"
            value={opt}
            placeholder={`Option ${oi + 1}`}
            onChange={(e) => {
              const copy = [...opts];
              copy[oi] = e.target.value;
              onChangeOpts(copy);
            }}
            style={inputStyle}
          />
          <button
            type="button"
            onClick={() => onChangeOpts(opts.filter((_, i) => i !== oi))}
            title="Remove option"
            style={{ width: '34px', height: '34px', borderRadius: '8px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChangeOpts([...(opts || []), `Option ${(opts || []).length + 1}`])}
        style={{
          alignSelf: 'flex-start', minHeight: '34px', padding: '5px 12px',
          borderRadius: '8px', border: '1.5px dashed #94A3B8', backgroundColor: '#F8FAFC',
          color: '#14245C', fontSize: '12px', fontWeight: '700', cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', gap: '5px'
        }}
      >
        <Plus size={13} /> Add Option
      </button>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', width: '100%', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {toast && (
        <div style={{
          position: 'fixed', bottom: '20px', right: '20px', zIndex: 1300,
          backgroundColor: toast.type === 'error' ? '#991B1B' : '#14245C',
          color: '#ffffff', padding: '11px 18px', borderRadius: '12px',
          fontSize: '13px', fontWeight: '700', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
          display: 'inline-flex', alignItems: 'center', gap: '8px'
        }}>
          {toast.type === 'error' ? <AlertCircle size={16} color="#FECACA" /> : <CheckCircle2 size={16} color="#86EFAC" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header Banner */}
      <div style={{
        backgroundColor: '#14245C', color: '#ffffff', borderRadius: '18px',
        padding: '18px 22px', borderBottom: '4px solid #F5A524',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: '#F5A524', color: '#14245C', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ListChecks size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '19px', fontWeight: '900', letterSpacing: '-0.02em' }}>
              Transport Feedback Form Master (Google Forms Builder)
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#CBD5E1' }}>
              All edits save directly to PostgreSQL and update the public student form instantly
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={loadAll} style={{
            minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
            border: '1px solid rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.1)',
            color: '#ffffff', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: '6px'
          }}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={() => setQrModalCfg({ open: true, mode: 'universal', fleet: '', bus: '', route: '' })} style={{
            minHeight: '38px', padding: '7px 14px', borderRadius: '10px',
            border: '1.5px solid #F5A524', backgroundColor: 'rgba(245, 165, 36, 0.16)',
            color: '#FCD34D', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: '6px'
          }}>
            <QrCode size={15} /> QR Stickers
          </button>
          <a href={publicFormUrl} target="_blank" rel="noopener noreferrer" style={{
            minHeight: '38px', padding: '7px 16px', borderRadius: '10px',
            backgroundColor: '#F5A524', color: '#14245C', textDecoration: 'none',
            fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px'
          }}>
            <ExternalLink size={14} /> Preview Student Form
          </a>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('questions')}
          style={{
            minHeight: '42px', padding: '8px 20px', borderRadius: '9999px',
            border: activeTab === 'questions' ? '1.5px solid #14245C' : '1px solid #CBD5E1',
            backgroundColor: activeTab === 'questions' ? '#14245C' : '#ffffff',
            color: activeTab === 'questions' ? '#F5A524' : '#475569',
            fontSize: '13px', fontWeight: '800', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: '7px'
          }}
        >
          <ListChecks size={15} /> Form Questions ({questions.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('buses')}
          style={{
            minHeight: '42px', padding: '8px 20px', borderRadius: '9999px',
            border: activeTab === 'buses' ? '1.5px solid #14245C' : '1px solid #CBD5E1',
            backgroundColor: activeTab === 'buses' ? '#14245C' : '#ffffff',
            color: activeTab === 'buses' ? '#F5A524' : '#475569',
            fontSize: '13px', fontWeight: '800', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: '7px'
          }}
        >
          <Bus size={15} /> Fleets, Buses, Routes &amp; Stops ({buses.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('email')}
          style={{
            minHeight: '42px', padding: '8px 20px', borderRadius: '9999px',
            border: activeTab === 'email' ? '1.5px solid #14245C' : '1px solid #CBD5E1',
            backgroundColor: activeTab === 'email' ? '#14245C' : '#ffffff',
            color: activeTab === 'email' ? '#F5A524' : '#475569',
            fontSize: '13px', fontWeight: '800', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: '7px'
          }}
        >
          <Mail size={15} /> Email Settings
        </button>
      </div>

      {activeTab === 'email' ? (
        <TransportFeedbackEmailSettings onFlash={flash} />
      ) : loading ? (
        <div style={{ padding: '48px', textAlign: 'center', color: '#64748B', fontWeight: '600', backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2' }}>
          Loading master configuration from database...
        </div>
      ) : activeTab === 'questions' ? (
        /* ==================== GOOGLE FORMS QUESTION BUILDER ==================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '880px' }}>
          {questions.map((q, idx) => {
            const meta = getTypeMeta(q.question_type);
            return (
              <div
                key={q.id}
                style={{
                  backgroundColor: '#ffffff',
                  borderRadius: '16px',
                  border: q._dirty ? '2px solid #F5A524' : '1px solid #E1E6F2',
                  borderLeft: `6px solid ${q.is_active ? '#14245C' : '#CBD5E1'}`,
                  padding: '18px 20px',
                  boxShadow: '0 3px 12px rgba(20, 36, 92, 0.04)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '13px',
                  opacity: q.is_active ? 1 : 0.72
                }}
              >
                {/* Row 1: Order, Question Input, Type Dropdown */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                    <span style={{
                      width: '26px', height: '26px', borderRadius: '8px',
                      backgroundColor: '#14245C', color: '#F5A524', fontSize: '12px', fontWeight: '800',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      {idx + 1}
                    </span>
                    <button type="button" disabled={idx === 0} onClick={() => handleMoveQuestion(idx, -1)} title="Move up" style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', color: idx === 0 ? '#CBD5E1' : '#14245C', cursor: idx === 0 ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" disabled={idx === questions.length - 1} onClick={() => handleMoveQuestion(idx, 1)} title="Move down" style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', color: idx === questions.length - 1 ? '#CBD5E1' : '#14245C', cursor: idx === questions.length - 1 ? 'not-allowed' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={q.question_text}
                    onChange={(e) => patchQuestionLocal(q.id, { question_text: e.target.value })}
                    placeholder="Enter your question..."
                    style={{ ...inputStyle, flex: '1 1 260px', fontWeight: '700', color: '#14245C', fontSize: '14px' }}
                  />

                  <select
                    value={q.question_type}
                    onChange={(e) => {
                      const nt = e.target.value;
                      const nm = getTypeMeta(nt);
                      const nextOpts = nm.hasOptions
                        ? (q.options?.length ? q.options : (nt === 'multiple_choice' ? ['Yes', 'Sometimes', 'No'] : ['Option 1', 'Option 2']))
                        : [];
                      patchQuestionLocal(q.id, { question_type: nt, options: nextOpts });
                    }}
                    style={{ ...inputStyle, width: 'auto', minWidth: '180px', fontWeight: '700', color: '#14245C', backgroundColor: '#F3F6FB' }}
                  >
                    {QUESTION_TYPE_META.map((tm) => (
                      <option key={tm.id} value={tm.id}>{tm.label}</option>
                    ))}
                  </select>
                </div>

                {/* Row 2: Type-specific body */}
                {meta.hasOptions && renderOptionsEditor(q.options, (nextOpts) => patchQuestionLocal(q.id, { options: nextOpts }))}

                {q.question_type === 'star_rating' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 12px', borderRadius: '10px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', fontSize: '12.5px', fontWeight: '700', color: '#92400E' }}>
                    {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} color="#F59E0B" fill="#F59E0B" />)}
                    <span style={{ marginLeft: '6px' }}>Students will see interactive 1 to 5 star buttons</span>
                  </div>
                )}

                {(q.question_type === 'short_answer' || q.question_type === 'paragraph') && (
                  <div>
                    <label style={{ display: 'block', fontSize: '11.5px', fontWeight: '700', color: '#64748B', marginBottom: '4px' }}>
                      Placeholder Hint ({q.question_type === 'short_answer' ? 'Single-line text' : 'Multi-line textarea'})
                    </label>
                    <input
                      type="text"
                      value={q.placeholder || ''}
                      placeholder="e.g. Type your answer here..."
                      onChange={(e) => patchQuestionLocal(q.id, { placeholder: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                )}

                {/* Row 3: Required / Visible / Actions */}
                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '11px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <TogglePill
                      active={Boolean(q.is_required)}
                      onLabel="Required"
                      offLabel="Optional"
                      activeColor="#DC2626"
                      activeText="#ffffff"
                      onClick={() => patchQuestionLocal(q.id, { is_required: !q.is_required })}
                    />
                    <TogglePill
                      active={q.is_active !== false}
                      onLabel="Visible"
                      offLabel="Hidden"
                      activeColor="#18A058"
                      activeText="#ffffff"
                      onClick={() => patchQuestionLocal(q.id, { is_active: q.is_active === false })}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => handleDuplicateQuestion(q)} title="Duplicate question" style={{ minHeight: '34px', padding: '5px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#334155', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Copy size={13} /> Duplicate
                    </button>
                    <button type="button" onClick={() => handleDeleteQuestion(q)} title="Delete question" style={{ minHeight: '34px', padding: '5px 10px', borderRadius: '8px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Trash2 size={13} /> Delete
                    </button>
                    <button
                      type="button"
                      disabled={savingQId === q.id}
                      onClick={() => handleSaveQuestion(q)}
                      style={{
                        minHeight: '34px', padding: '5px 15px', borderRadius: '8px',
                        border: 'none', backgroundColor: q._dirty ? '#F5A524' : '#14245C',
                        color: q._dirty ? '#14245C' : '#ffffff', fontSize: '12px', fontWeight: '800',
                        cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px'
                      }}
                    >
                      <Save size={13} /> {savingQId === q.id ? 'Saving...' : (q._dirty ? 'Save Changes *' : 'Saved')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* New Question Draft Card */}
          {newQuestionDraft ? (
            <div style={{
              backgroundColor: '#FFFBEB', borderRadius: '16px', border: '2px solid #F5A524',
              padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px'
            }}>
              <div style={{ fontSize: '13.5px', fontWeight: '900', color: '#14245C' }}>+ New Question</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Enter new question text..."
                  value={newQuestionDraft.question_text}
                  onChange={(e) => setNewQuestionDraft((p) => ({ ...p, question_text: e.target.value }))}
                  style={{ ...inputStyle, flex: '1 1 260px', fontWeight: '700' }}
                />
                <select
                  value={newQuestionDraft.question_type}
                  onChange={(e) => {
                    const nt = e.target.value;
                    const nm = getTypeMeta(nt);
                    setNewQuestionDraft((p) => ({
                      ...p,
                      question_type: nt,
                      options: nm.hasOptions ? (p.options?.length ? p.options : ['Yes', 'Sometimes', 'No']) : []
                    }));
                  }}
                  style={{ ...inputStyle, width: 'auto', minWidth: '185px', fontWeight: '700', color: '#14245C' }}
                >
                  {QUESTION_TYPE_META.map((tm) => (
                    <option key={tm.id} value={tm.id}>{tm.label}</option>
                  ))}
                </select>
              </div>

              {getTypeMeta(newQuestionDraft.question_type).hasOptions &&
                renderOptionsEditor(newQuestionDraft.options, (nextOpts) => setNewQuestionDraft((p) => ({ ...p, options: nextOpts })))}

              {(newQuestionDraft.question_type === 'short_answer' || newQuestionDraft.question_type === 'paragraph') && (
                <input
                  type="text"
                  placeholder="Optional placeholder hint..."
                  value={newQuestionDraft.placeholder}
                  onChange={(e) => setNewQuestionDraft((p) => ({ ...p, placeholder: e.target.value }))}
                  style={inputStyle}
                />
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <TogglePill
                  active={newQuestionDraft.is_required}
                  onLabel="Required"
                  offLabel="Optional"
                  activeColor="#DC2626"
                  activeText="#ffffff"
                  onClick={() => setNewQuestionDraft((p) => ({ ...p, is_required: !p.is_required }))}
                />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setNewQuestionDraft(null)} style={{ minHeight: '36px', padding: '6px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#334155', fontWeight: '700', cursor: 'pointer' }}>
                    Cancel
                  </button>
                  <button type="button" disabled={savingQId === '__NEW__'} onClick={() => handleCreateNewQuestion(newQuestionDraft)} style={{ minHeight: '36px', padding: '6px 18px', borderRadius: '8px', border: 'none', backgroundColor: '#14245C', color: '#F5A524', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Plus size={14} /> {savingQId === '__NEW__' ? 'Adding...' : 'Add Question'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setNewQuestionDraft({ question_text: '', question_type: 'multiple_choice', options: ['Yes', 'Sometimes', 'No'], placeholder: '', is_required: false })}
              style={{
                minHeight: '48px', padding: '12px 22px', borderRadius: '14px',
                border: '2px dashed #14245C', backgroundColor: '#EAF0FF',
                color: '#14245C', fontSize: '14px', fontWeight: '800', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
              }}
            >
              <Plus size={18} /> Add New Question (Dropdown / Star / Short Answer / Multiple Choice / Checkbox)
            </button>
          )}
        </div>
      ) : (
        /* ==================== FLEETS, BUSES, ROUTES & BOARDING POINTS ==================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Fleets Card */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800', color: '#14245C' }}>BUS Fleet / Institution Master</h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748B' }}>Manage the fleet choices shown to students</p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {fleets.map((fl) => (
                <div key={fl.id} style={{
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                  padding: '7px 12px', borderRadius: '12px',
                  border: fl.is_active ? '1.5px solid #14245C' : '1px solid #CBD5E1',
                  backgroundColor: fl.is_active ? '#EAF0FF' : '#F8FAFC'
                }}>
                  <span style={{ fontSize: '13px', fontWeight: '800', color: '#14245C' }}>{fl.display_label}</span>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>({fl.fleet_name})</span>
                  <button type="button" onClick={() => { setEditingFleetId(fl.id); setFleetForm({ fleet_name: fl.fleet_name, display_label: fl.display_label }); }} title="Edit" style={{ background: 'none', border: 'none', color: '#2F4BB8', cursor: 'pointer', padding: '2px' }}><Edit3 size={13} /></button>
                  <button type="button" onClick={() => handleToggleFleet(fl)} title={fl.is_active ? 'Hide' : 'Show'} style={{ background: 'none', border: 'none', color: fl.is_active ? '#18A058' : '#64748B', cursor: 'pointer', padding: '2px' }}>{fl.is_active ? <Eye size={13} /> : <EyeOff size={13} />}</button>
                  <button type="button" onClick={() => handleDeleteFleet(fl)} title="Delete" style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', padding: '2px' }}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>

            <form onSubmit={handleSaveFleet} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Fleet key (e.g. CityBranch)"
                value={fleetForm.fleet_name}
                onChange={(e) => setFleetForm((p) => ({ ...p, fleet_name: e.target.value }))}
                style={{ ...inputStyle, flex: '1 1 180px' }}
              />
              <input
                type="text"
                placeholder="Display label (e.g. City Branch)"
                value={fleetForm.display_label}
                onChange={(e) => setFleetForm((p) => ({ ...p, display_label: e.target.value }))}
                style={{ ...inputStyle, flex: '1 1 200px' }}
              />
              <button type="submit" disabled={savingFleet} style={{ minHeight: '38px', padding: '7px 16px', borderRadius: '9px', border: 'none', backgroundColor: '#14245C', color: '#F5A524', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Plus size={14} /> {editingFleetId ? 'Update Fleet' : 'Add Fleet'}
              </button>
              {editingFleetId && (
                <button type="button" onClick={() => { setEditingFleetId(null); setFleetForm({ fleet_name: '', display_label: '' }); }} style={{ minHeight: '38px', padding: '7px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#475569', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                  Cancel
                </button>
              )}
            </form>
          </div>

          {/* Buses / Routes / Boarding Points Card */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #E1E6F2', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', backgroundColor: '#FAFBFD' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: '1 1 280px' }}>
                <div className="responsive-search-wrap" style={{ position: 'relative', flex: '1 1 200px', minWidth: '170px' }}>
                  <Search size={14} color="#64748B" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="Search bus no, route, boarding point..."
                    value={busSearch}
                    onChange={(e) => setBusSearch(e.target.value)}
                    style={{ ...inputStyle, paddingLeft: '32px' }}
                  />
                </div>
                <select value={busFleetFilter} onChange={(e) => setBusFleetFilter(e.target.value)} style={{ ...inputStyle, width: 'auto', minWidth: '150px', fontWeight: '700', color: '#14245C' }}>
                  <option value="all">All Fleets ({buses.length})</option>
                  {fleets.map((fl) => (
                    <option key={fl.id} value={fl.fleet_name}>{fl.display_label}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={handleSyncBuses} style={{ minHeight: '38px', padding: '7px 14px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#14245C', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <RefreshCw size={13} /> Sync from Fleet Ledger
                </button>
                <button type="button" onClick={openAddBusModal} style={{ minHeight: '38px', padding: '7px 16px', borderRadius: '9px', border: 'none', backgroundColor: '#F5A524', color: '#14245C', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Plus size={14} /> Add Bus &amp; Stops
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto', width: '100%' }}>
              <table style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff', textAlign: 'left' }}>
                    <th style={{ padding: '11px 12px', width: '48px' }}>#</th>
                    <th style={{ padding: '11px 12px' }}>BUS Fleet</th>
                    <th style={{ padding: '11px 12px' }}>Bus / Vehicle Number</th>
                    <th style={{ padding: '11px 12px' }}>Route Name</th>
                    <th style={{ padding: '11px 12px' }}>Boarding Points / Stops</th>
                    <th style={{ padding: '11px 12px' }}>Status</th>
                    <th style={{ padding: '11px 12px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBuses.map((b, i) => (
                    <tr key={b.id} style={{ borderBottom: '1px solid #EEF2F7', opacity: b.is_active ? 1 : 0.6 }}>
                      <td style={{ padding: '10px 12px', fontWeight: '700', color: '#64748B' }}>{i + 1}</td>
                      <td style={{ padding: '10px 12px', fontWeight: '700', color: '#2F4BB8' }}>{b.fleet}</td>
                      <td style={{ padding: '10px 12px', fontWeight: '800', color: '#14245C' }}>{b.vehicle_no}</td>
                      <td style={{ padding: '10px 12px', color: '#334155' }}>{b.route_name || <span style={{ color: '#94A3B8' }}>—</span>}</td>
                      <td style={{ padding: '10px 12px', maxWidth: '300px' }}>
                        {b.boarding_points?.length > 0 ? (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {b.boarding_points.map((st, si) => (
                              <span key={si} style={{ fontSize: '11px', fontWeight: '700', padding: '2px 7px', borderRadius: '6px', backgroundColor: '#EAF0FF', color: '#1E3A8A' }}>
                                <MapPin size={10} style={{ verticalAlign: '-1px', marginRight: '2px' }} />{st}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '11.5px' }}>Students type manually</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{
                          padding: '2px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: '800',
                          backgroundColor: b.is_active ? '#E4F6EC' : '#F1F5F9',
                          color: b.is_active ? '#0F6B3A' : '#64748B'
                        }}>
                          {b.is_active ? 'Visible' : 'Hidden'}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          title={`Download / Print QR Sticker for ${b.vehicle_no}`}
                          onClick={() => setQrModalCfg({ open: true, mode: 'bus', fleet: b.fleet, bus: b.vehicle_no, route: b.route_name || '' })}
                          style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #F5A524', backgroundColor: '#FFF8EA', color: '#8A4A00', fontSize: '11.5px', fontWeight: '800', cursor: 'pointer', marginRight: '6px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                        >
                          <QrCode size={12} /> QR
                        </button>
                        <button type="button" onClick={() => openEditBusModal(b)} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#14245C', fontSize: '11.5px', fontWeight: '700', cursor: 'pointer', marginRight: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Edit3 size={12} /> Edit
                        </button>
                        <button type="button" onClick={() => handleDeleteBus(b)} style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredBuses.length === 0 && (
                    <tr><td colSpan={7} style={{ padding: '32px', textAlign: 'center', color: '#64748B' }}>No buses match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Bus Modal */}
      {busModalOpen && (
        <div className="responsive-modal-backdrop" onClick={() => setBusModalOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 1200, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="responsive-modal-card" onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '520px', backgroundColor: '#ffffff', borderRadius: '18px', overflow: 'hidden', boxShadow: '0 24px 60px rgba(15,23,42,0.35)' }}>
            <div style={{ backgroundColor: '#14245C', color: '#ffffff', padding: '14px 20px', borderBottom: '3px solid #F5A524', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '900' }}>{editingBus ? 'Edit Bus / Route / Stops' : 'Add Bus / Route / Stops'}</h3>
              <button type="button" onClick={() => setBusModalOpen(false)} style={{ background: 'rgba(255,255,255,0.14)', border: 'none', borderRadius: '8px', width: '30px', height: '30px', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
            </div>

            <form onSubmit={handleSaveBus} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>BUS Fleet / Institution *</label>
                <select value={busForm.fleet} onChange={(e) => setBusForm((p) => ({ ...p, fleet: e.target.value }))} style={inputStyle}>
                  {fleets.map((fl) => <option key={fl.id} value={fl.fleet_name}>{fl.display_label}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>Bus / Vehicle Number *</label>
                <input required placeholder="e.g. TN99 Q 3209" value={busForm.vehicle_no} onChange={(e) => setBusForm((p) => ({ ...p, vehicle_no: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>Route Name</label>
                <input placeholder="e.g. GOMANGALAM-POLLACHI" value={busForm.route_name} onChange={(e) => setBusForm((p) => ({ ...p, route_name: e.target.value }))} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#14245C', marginBottom: '4px' }}>Boarding Points / Stops (one per line or comma-separated)</label>
                <textarea
                  rows={4}
                  placeholder={"Gandhipuram\nSinganallur\nPeelamedu"}
                  value={busForm.boarding_points_text}
                  onChange={(e) => setBusForm((p) => ({ ...p, boarding_points_text: e.target.value }))}
                  style={{ ...inputStyle, minHeight: '96px', resize: 'vertical' }}
                />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: '700', color: '#14245C', cursor: 'pointer' }}>
                <input type="checkbox" checked={busForm.is_active} onChange={(e) => setBusForm((p) => ({ ...p, is_active: e.target.checked }))} />
                Show this bus on the student feedback form
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
                <button type="button" onClick={() => setBusModalOpen(false)} style={{ minHeight: '38px', padding: '7px 16px', borderRadius: '9px', border: '1px solid #CBD5E1', backgroundColor: '#ffffff', color: '#334155', fontWeight: '700', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingBus} style={{ minHeight: '38px', padding: '7px 18px', borderRadius: '9px', border: 'none', backgroundColor: '#14245C', color: '#F5A524', fontWeight: '800', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Save size={14} /> {savingBus ? 'Saving...' : 'Save Bus'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TransportFeedbackQrModal
        isOpen={qrModalCfg.open}
        onClose={() => setQrModalCfg((p) => ({ ...p, open: false }))}
        initialMode={qrModalCfg.mode}
        initialFleet={qrModalCfg.fleet}
        initialBus={qrModalCfg.bus}
        initialRoute={qrModalCfg.route}
      />
    </div>
  );
}
