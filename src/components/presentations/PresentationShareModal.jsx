import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Copy, Check, Share2, Users, Trash2, Link2, Globe, Lock } from 'lucide-react';
import { APP_BASE } from '../../utils/api';

export default function PresentationShareModal({
  isOpen,
  presentation,
  onClose,
  onUpdated
}) {
  const [usersList, setUsersList] = useState([]);
  const [shares, setShares] = useState([]);
  const [shareToken, setShareToken] = useState(presentation?.share_token || '');
  const [publicLinkEnabled, setPublicLinkEnabled] = useState(presentation?.is_public_link_enabled !== false);
  const [defaultAccess, setDefaultAccess] = useState(presentation?.default_access || 'module_view');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedPerm, setSelectedPerm] = useState('view');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const isOwner = presentation?.user_permission === 'owner';

  useEffect(() => {
    if (!isOpen || !presentation?.id) return;
    setShareToken(presentation.share_token || '');
    setPublicLinkEnabled(presentation.is_public_link_enabled !== false);
    setDefaultAccess(presentation.default_access || 'module_view');
    setCopied(false);
    setStatusMsg('');

    Promise.all([
      fetch('/api/users').then(r => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`/api/presentations/${presentation.id}/shares`).then(r => (r.ok ? r.json() : null)).catch(() => null)
    ]).then(([users, shareData]) => {
      if (Array.isArray(users)) setUsersList(users);
      if (shareData) {
        setShares(shareData.shares || []);
        if (shareData.share_token) setShareToken(shareData.share_token);
        if (shareData.is_public_link_enabled !== undefined) setPublicLinkEnabled(shareData.is_public_link_enabled);
        if (shareData.default_access) setDefaultAccess(shareData.default_access);
      }
    });
  }, [isOpen, presentation?.id]);

  if (!isOpen || !presentation) return null;

  const baseAppUrl = `${window.location.origin}${APP_BASE}/`;
  const shareUrl = `${baseAppUrl}#present=${shareToken}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {});
  };

  const handleUpdateSettings = async (patch) => {
    if (!isOwner) return;
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await fetch(`/api/presentations/${presentation.id}/share-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      if (!res.ok) throw new Error('Could not update settings');
      const d = await res.json();
      setPublicLinkEnabled(d.is_public_link_enabled);
      setDefaultAccess(d.default_access);
      setStatusMsg('Sharing settings updated');
      onUpdated && onUpdated();
    } catch (err) {
      setStatusMsg(err.message || 'Update failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAddOrUpdateShare = async (userId, permission) => {
    if (!isOwner || !userId) return;
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await fetch(`/api/presentations/${presentation.id}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: Number(userId), permission })
      });
      if (!res.ok) throw new Error('Could not save user permission');
      const d = await res.json();
      setShares(d.shares || []);
      setSelectedUserId('');
      setStatusMsg('User permission updated');
      onUpdated && onUpdated();
    } catch (err) {
      setStatusMsg(err.message || 'Failed to share');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveShare = async (userId) => {
    if (!isOwner) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/presentations/${presentation.id}/shares/${userId}`, { method: 'DELETE' });
      if (res.ok) {
        const d = await res.json();
        setShares(d.shares || []);
        onUpdated && onUpdated();
      }
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100020,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        fontFamily: "'Plus Jakarta Sans', sans-serif"
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        width: '100%',
        maxWidth: '560px',
        backgroundColor: '#ffffff',
        borderRadius: '18px',
        boxShadow: '0 24px 56px rgba(15, 23, 42, 0.28)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '90vh'
      }}>
        <div style={{ padding: '16px 20px', backgroundColor: '#14245C', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Share2 size={18} color="#F5A524" />
            <div>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800' }}>Share Presentation & Permissions</h3>
              <div style={{ fontSize: '11.5px', color: '#CBD5E1' }}>{presentation.title}</div>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ color: '#ffffff', padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Viewing Link */}
          <div style={{ padding: '14px', borderRadius: '12px', backgroundColor: '#F3F6FB', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#14245C', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Link2 size={14} color="#2F4BB8" /> Presentation Viewing Link
              </span>
              {isOwner && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: '700', color: '#334155', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={publicLinkEnabled}
                    onChange={(e) => handleUpdateSettings({ is_public_link_enabled: e.target.checked })}
                  />
                  <span>Link active</span>
                </label>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                readOnly
                value={shareUrl}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#ffffff',
                  fontSize: '11.5px',
                  fontWeight: '600',
                  color: '#334155'
                }}
              />
              <button
                type="button"
                onClick={handleCopy}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  backgroundColor: copied ? '#18A058' : '#2F4BB8',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '800',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          {/* Default Module Visibility */}
          {isOwner && (
            <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid #E1E6F2', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Dashboard Visibility</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ default_access: 'module_view' })}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '9px',
                    border: defaultAccess === 'module_view' ? '2px solid #2F4BB8' : '1px solid #D5DCEE',
                    backgroundColor: defaultAccess === 'module_view' ? '#EEF2FF' : '#ffffff',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px'
                  }}
                >
                  <Globe size={15} color="#2F4BB8" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Food Module (View)</div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>Shown on Food Dashboard slideshow</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ default_access: 'private' })}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '9px',
                    border: defaultAccess === 'private' ? '2px solid #2F4BB8' : '1px solid #D5DCEE',
                    backgroundColor: defaultAccess === 'private' ? '#EEF2FF' : '#ffffff',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px'
                  }}
                >
                  <Lock size={15} color="#8A4A00" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Restricted Users Only</div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>Only creator, admin & shared users</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Share with Specific Application Users */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#14245C', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Users size={15} color="#2F4BB8" />
              <span>Share with Application Users</span>
            </div>

            {isOwner && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  style={{
                    flex: 1,
                    minWidth: '180px',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                    fontWeight: '600',
                    color: '#14245C'
                  }}
                >
                  <option value="">Select user...</option>
                  {usersList.filter(u => Number(u.id) !== Number(presentation.created_by_id)).map(u => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.username} ({u.role})
                    </option>
                  ))}
                </select>

                <select
                  value={selectedPerm}
                  onChange={(e) => setSelectedPerm(e.target.value)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                    fontWeight: '700',
                    color: '#14245C'
                  }}
                >
                  <option value="view">View-only</option>
                  <option value="edit">Can edit</option>
                </select>

                <button
                  type="button"
                  disabled={!selectedUserId || loading}
                  onClick={() => handleAddOrUpdateShare(selectedUserId, selectedPerm)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#14245C',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: '800',
                    opacity: !selectedUserId || loading ? 0.55 : 1
                  }}
                >
                  Grant Access
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
              {shares.length === 0 ? (
                <div style={{ padding: '14px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px dashed #CBD5E1', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
                  No user-specific overrides yet.
                </div>
              ) : shares.map(sh => (
                <div key={sh.user_id} style={{
                  padding: '8px 12px',
                  borderRadius: '10px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E1E6F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px'
                }}>
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#14245C' }}>{sh.full_name}</div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>@{sh.username} • {sh.role}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <select
                      disabled={!isOwner}
                      value={sh.permission}
                      onChange={(e) => handleAddOrUpdateShare(sh.user_id, e.target.value)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid #CBD5E1',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        color: sh.permission === 'edit' ? '#0F6B3A' : '#14245C',
                        backgroundColor: sh.permission === 'edit' ? '#E4F6EC' : '#ffffff'
                      }}
                    >
                      <option value="view">View-only</option>
                      <option value="edit">Can edit</option>
                    </select>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleRemoveShare(sh.user_id)}
                        style={{ color: '#DC2626', padding: '4px' }}
                        title="Remove user access"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {statusMsg && (
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#0F6B3A', backgroundColor: '#E4F6EC', padding: '8px 12px', borderRadius: '8px' }}>
              {statusMsg}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
