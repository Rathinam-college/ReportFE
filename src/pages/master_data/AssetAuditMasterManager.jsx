import React, { useState, useEffect, useCallback } from 'react';
import {
  ClipboardList, Plus, Trash2, Save, Edit3, Check, X, RefreshCw, CheckCircle2, AlertCircle
} from 'lucide-react';

const SECTION_TABS = [
  { key: 'all', label: 'All 5 Tables' },
  { key: 'category_summary', label: 'Asset Categories' },
  { key: 'it_office_dept', label: 'IT Office Companies' },
  { key: 'main_store_code', label: 'Main Store Codes' },
  { key: 'tenant_master_entry', label: 'Tenant Master Entry' },
  { key: 'sticker_work', label: 'Sticker Work' }
];

const ROW_KIND_OPTIONS = {
  category_summary: [{ value: 'count', label: 'Asset Count' }],
  it_office_dept: [{ value: 'count', label: 'Asset Count' }],
  main_store_code: [
    { value: 'meta', label: 'Particular (Metadata)' },
    { value: 'bill_category', label: 'Purchase Bill Category' },
    { value: 'total_codes', label: 'Total Asset Codes Created' }
  ],
  tenant_master_entry: [{ value: 'count', label: 'Assets Entered' }],
  sticker_work: [{ value: 'count', label: 'Asset Stickers' }]
};

export default function AssetAuditMasterManager({ setShowAddMonthModal = null }) {
  const [sections, setSections] = useState([]);
  const [items, setItems] = useState([]);
  const [activeSection, setActiveSection] = useState('all');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  const [newForm, setNewForm] = useState({
    section_key: 'category_summary',
    row_order: 1,
    s_no: '1',
    label_primary: '',
    label_secondary: '',
    row_kind: 'count',
    default_value: 0,
    default_text: '',
    is_active: true
  });

  const loadMaster = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/asset-audit/master');
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to load Asset Audit Master Data');
      setSections(Array.isArray(data.sections) ? data.sections : []);
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Asset Audit Master Data' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMaster();
  }, [loadMaster]);

  const handleSelectSection = (secKey) => {
    setActiveSection(secKey);
    const targetSec = secKey === 'all' ? newForm.section_key : secKey;
    const countInSec = items.filter(it => it.section_key === targetSec).length;
    setNewForm(prev => ({
      ...prev,
      section_key: targetSec,
      row_order: countInSec + 1,
      s_no: String(countInSec + 1),
      row_kind: (ROW_KIND_OPTIONS[targetSec]?.[0]?.value) || 'count'
    }));
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newForm.label_primary.trim()) {
      setStatusMsg({ type: 'error', text: 'Enter a name / label before adding.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const targetSec = activeSection === 'all' ? newForm.section_key : activeSection;
      const res = await fetch('/api/asset-audit/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newForm,
          section_key: targetSec,
          default_value: Number(newForm.default_value || 0),
          row_order: Number(newForm.row_order || 1)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Add failed');
      setStatusMsg({ type: 'success', text: `Added "${newForm.label_primary}" to Asset Audit Master Data.` });
      setNewForm(prev => ({
        ...prev,
        row_order: prev.row_order + 1,
        s_no: String(Number(prev.s_no || 0) + 1),
        label_primary: '',
        label_secondary: '',
        default_value: 0,
        default_text: ''
      }));
      await loadMaster();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to add master item' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (item) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/asset-audit/master/${item.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section_key: item.section_key,
          row_order: Number(editDraft.row_order ?? item.row_order),
          s_no: String(editDraft.s_no ?? item.s_no),
          label_primary: String(editDraft.label_primary ?? item.label_primary),
          label_secondary: String(editDraft.label_secondary ?? item.label_secondary),
          row_kind: String(editDraft.row_kind ?? item.row_kind),
          default_value: Number(editDraft.default_value ?? item.default_value),
          default_text: String(editDraft.default_text ?? item.default_text),
          is_active: editDraft.is_active !== undefined ? Boolean(editDraft.is_active) : Boolean(item.is_active)
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Update failed');
      setEditingId(null);
      setEditDraft({});
      setStatusMsg({ type: 'success', text: `Updated "${editDraft.label_primary || item.label_primary}".` });
      await loadMaster();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to update master item' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete master row "${item.label_primary}"?`)) return;
    try {
      const res = await fetch(`/api/asset-audit/master/${item.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setStatusMsg({ type: 'success', text: `Deleted "${item.label_primary}" from Master Data.` });
      await loadMaster();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Delete error' });
    }
  };

  const visibleSections = sections.filter(s => activeSection === 'all' || s.key === activeSection);
  const effectiveFormSec = activeSection === 'all' ? newForm.section_key : activeSection;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Header */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '18px',
        padding: '18px 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '11px',
            backgroundColor: '#F5A524',
            color: '#14245C',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <ClipboardList size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: '800', margin: 0 }}>
              Asset Audit Master Data &amp; Canonical Templates ({items.length} Items)
            </h2>
            <p style={{ fontSize: '12px', color: '#cbd5e1', margin: '2px 0 0 0' }}>
              Manage Asset Categories, IT Office Companies, Main Store Code Categories, Tenant Audit Locations &amp; Sticker Work templates
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={loadMaster}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.2)',
              backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff', fontSize: '12px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} />
            <span>Refresh</span>
          </button>
          {setShowAddMonthModal && (
            <button
              type="button"
              onClick={() => setShowAddMonthModal(true)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '7px 14px', borderRadius: '9px', border: 'none',
                backgroundColor: '#F5A524', color: '#14245C', fontSize: '12px', fontWeight: '800', cursor: 'pointer'
              }}
            >
              <Plus size={14} />
              <span>Add Month</span>
            </button>
          )}
        </div>
      </div>

      {/* Section Filter Pills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {SECTION_TABS.map(tab => {
          const isSel = activeSection === tab.key;
          const cnt = tab.key === 'all' ? items.length : items.filter(it => it.section_key === tab.key).length;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelectSection(tab.key)}
              style={{
                padding: '7px 14px',
                borderRadius: '9999px',
                border: isSel ? '1px solid #14245C' : '1px solid #cbd5e1',
                backgroundColor: isSel ? '#14245C' : '#ffffff',
                color: isSel ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              {tab.label} ({cnt})
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div role="status" style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '10px 14px', borderRadius: '10px',
          backgroundColor: statusMsg.type === 'error' ? '#fef2f2' : '#f0fdf4',
          color: statusMsg.type === 'error' ? '#991b1b' : '#166534',
          border: `1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
          fontSize: '12.5px', fontWeight: '700'
        }}>
          {statusMsg.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Add New Master Row Form */}
      <form
        onSubmit={handleAddItem}
        style={{
          backgroundColor: '#f8fafc',
          border: '1px solid #cbd5e1',
          borderRadius: '14px',
          padding: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
          gap: '10px',
          alignItems: 'end'
        }}
      >
        {activeSection === 'all' && (
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
              Section *
            </label>
            <select
              value={newForm.section_key}
              onChange={(e) => {
                const sec = e.target.value;
                const cnt = items.filter(it => it.section_key === sec).length;
                setNewForm(prev => ({
                  ...prev,
                  section_key: sec,
                  row_order: cnt + 1,
                  s_no: String(cnt + 1),
                  row_kind: ROW_KIND_OPTIONS[sec]?.[0]?.value || 'count'
                }));
              }}
              style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700' }}
            >
              {sections.map(s => <option key={s.key} value={s.key}>{s.title}</option>)}
            </select>
          </div>
        )}
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
            S.No
          </label>
          <input
            type="text"
            value={newForm.s_no}
            onChange={(e) => setNewForm(prev => ({ ...prev, s_no: e.target.value }))}
            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
            Primary Label *
          </label>
          <input
            type="text"
            placeholder="Category / Company / Location..."
            value={newForm.label_primary}
            onChange={(e) => setNewForm(prev => ({ ...prev, label_primary: e.target.value }))}
            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
            Location / Work / Group
          </label>
          <input
            type="text"
            placeholder="Location or work details..."
            value={newForm.label_secondary}
            onChange={(e) => setNewForm(prev => ({ ...prev, label_secondary: e.target.value }))}
            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
          />
        </div>
        {effectiveFormSec === 'main_store_code' && (
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
              Row Type
            </label>
            <select
              value={newForm.row_kind}
              onChange={(e) => setNewForm(prev => ({ ...prev, row_kind: e.target.value }))}
              style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700' }}
            >
              {(ROW_KIND_OPTIONS.main_store_code || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}
        <div>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#334155', marginBottom: '4px' }}>
            {newForm.row_kind === 'meta' ? 'Default Details Text' : 'Default Count'}
          </label>
          {newForm.row_kind === 'meta' ? (
            <input
              type="text"
              value={newForm.default_text}
              onChange={(e) => setNewForm(prev => ({ ...prev, default_text: e.target.value }))}
              style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
            />
          ) : (
            <input
              type="number"
              value={newForm.default_value}
              onChange={(e) => setNewForm(prev => ({ ...prev, default_value: e.target.value }))}
              style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
            />
          )}
        </div>
        <button
          type="submit"
          disabled={saving}
          style={{
            minHeight: '35px', padding: '7px 14px', borderRadius: '9px', border: 'none',
            backgroundColor: '#14245C', color: '#ffffff', fontSize: '12.5px', fontWeight: '800', cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
          }}
        >
          <Plus size={14} />
          <span>Add Master Row</span>
        </button>
      </form>

      {/* Master Section Tables */}
      {visibleSections.map((sec) => {
        const secItems = items.filter(it => it.section_key === sec.key);
        const showCol2 = secItems.some(it => it.label_secondary) || sec.col2 !== '';
        return (
          <div key={sec.key} style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #E1E6F2',
            overflow: 'hidden',
            boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)'
          }}>
            <div style={{
              padding: '13px 18px',
              backgroundColor: '#F8FAFC',
              borderBottom: '1px solid #E1E6F2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: '800', color: '#14245C' }}>{sec.title}</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#64748b' }}>{sec.subtitle}</p>
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: '800', padding: '3px 10px', borderRadius: '9999px', backgroundColor: '#EAF0FF', color: '#2F4BB8' }}>
                {secItems.length} Master Rows
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                    <th style={{ padding: '10px 12px', textAlign: 'center', width: '65px', fontWeight: '800' }}>S.No</th>
                    <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>{sec.col1}</th>
                    {showCol2 && (
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '800' }}>{sec.col2 || 'Location / Details'}</th>
                    )}
                    <th style={{ padding: '10px 14px', textAlign: 'center', width: '110px', fontWeight: '800' }}>Type</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right', width: '150px', fontWeight: '800' }}>Default Value</th>
                    <th style={{ padding: '10px 14px', textAlign: 'center', width: '120px', fontWeight: '800' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {secItems.map((item, idx) => {
                    const isEditing = editingId === item.id;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid #E1E6F2', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#F8FAFC' }}>
                        <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: '700', color: '#475569' }}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.s_no ?? ''}
                              onChange={(e) => setEditDraft(d => ({ ...d, s_no: e.target.value }))}
                              style={{ width: '50px', textAlign: 'center', padding: '4px', borderRadius: '6px', border: '1px solid #3b82f6' }}
                            />
                          ) : (item.s_no || '—')}
                        </td>
                        <td style={{ padding: '8px 14px', fontWeight: '700', color: '#10183A' }}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.label_primary ?? ''}
                              onChange={(e) => setEditDraft(d => ({ ...d, label_primary: e.target.value }))}
                              style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #3b82f6', boxSizing: 'border-box' }}
                            />
                          ) : item.label_primary}
                        </td>
                        {showCol2 && (
                          <td style={{ padding: '8px 14px', color: '#334155', fontWeight: '600' }}>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editDraft.label_secondary ?? ''}
                                onChange={(e) => setEditDraft(d => ({ ...d, label_secondary: e.target.value }))}
                                style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #3b82f6', boxSizing: 'border-box' }}
                              />
                            ) : (item.label_secondary || '—')}
                          </td>
                        )}
                        <td style={{ padding: '8px 12px', textAlign: 'center', fontSize: '11px', fontWeight: '700', color: '#475569' }}>
                          {item.row_kind}
                        </td>
                        <td style={{ padding: '8px 14px', textAlign: 'right', fontWeight: '800', color: '#14245C' }}>
                          {isEditing ? (
                            item.row_kind === 'meta' ? (
                              <input
                                type="text"
                                value={editDraft.default_text ?? ''}
                                onChange={(e) => setEditDraft(d => ({ ...d, default_text: e.target.value }))}
                                style={{ width: '140px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #3b82f6', textAlign: 'right' }}
                              />
                            ) : (
                              <input
                                type="number"
                                value={editDraft.default_value ?? 0}
                                onChange={(e) => setEditDraft(d => ({ ...d, default_value: e.target.value }))}
                                style={{ width: '110px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #3b82f6', textAlign: 'right' }}
                              />
                            )
                          ) : item.row_kind === 'meta' ? (
                            <span>{item.default_text || '—'}</span>
                          ) : item.row_kind === 'bill_category' ? (
                            <span>{item.default_text || 'Included'}</span>
                          ) : (
                            <span>{Number(item.default_value || 0).toLocaleString('en-IN')}</span>
                          )}
                        </td>
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          {isEditing ? (
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(item)}
                                title="Save"
                                style={{ padding: '5px 8px', borderRadius: '6px', border: 'none', backgroundColor: '#16a34a', color: '#fff', cursor: 'pointer' }}
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingId(null); setEditDraft({}); }}
                                title="Cancel"
                                style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#475569', cursor: 'pointer' }}
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => { setEditingId(item.id); setEditDraft(item); }}
                                title="Edit master item"
                                style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#14245C', cursor: 'pointer' }}
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(item)}
                                title="Delete master item"
                                style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
