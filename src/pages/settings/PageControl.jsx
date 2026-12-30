import React, { useState, useEffect, useMemo } from 'react';
import {
  Check, Lock, CheckCircle2, AlertTriangle, Save, Info, Users, Shield, Search
} from 'lucide-react';
import {
  WORKSPACE_PAGES,
  DEPARTMENT_PAGES,
  PURCHASE_TEAM_PAGES,
  ALL_CONTROL_PAGES,
  isRootAdmin,
  getRoleDefaultPageMap,
  getUserEffectivePageMap
} from '../../utils/permissions';

export default function PageControl({
  currentUser,
  users = [],
  permissions = [],
  userPermissions = [],
  onRefreshPermissions
}) {
  const roles = [
    { id: 'admin', name: 'Administrator', badge: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
    { id: 'gm', name: 'General Manager', badge: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { id: 'supervisor', name: 'Dining/Facility Supervisor', badge: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
    { id: 'auditor', name: 'Audit Officer', badge: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    { id: 'staff', name: 'Staff', badge: '#0891b2', bg: '#ecfeff', border: '#a5f3fc' }
  ];

  const [viewMode, setViewMode] = useState('users'); // 'users' | 'roles'
  const [searchTerm, setSearchTerm] = useState('');
  const [permMatrix, setPermMatrix] = useState({});
  const [userPermMatrix, setUserPermMatrix] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const canManageControl = isRootAdmin(currentUser) || currentUser?.role === 'admin';

  useEffect(() => {
    const map = {};
    roles.forEach(r => {
      map[r.id] = getRoleDefaultPageMap(r.id, permissions);
    });
    setPermMatrix(map);
  }, [permissions]);

  useEffect(() => {
    const uMap = {};
    (users || []).forEach(u => {
      uMap[u.id] = getUserEffectivePageMap(u, permissions, userPermissions);
    });
    setUserPermMatrix(uMap);
  }, [users, permissions, userPermissions]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return users || [];
    return (users || []).filter(u =>
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.role || '').toLowerCase().includes(q)
    );
  }, [users, searchTerm]);

  const handleToggleRole = (roleId, pageId) => {
    if (!canManageControl || roleId === 'admin') return;
    setPermMatrix(prev => ({
      ...prev,
      [roleId]: {
        ...(prev[roleId] || {}),
        [pageId]: !prev[roleId]?.[pageId]
      }
    }));
  };

  const handleToggleUser = (user, pageId) => {
    if (!canManageControl || isRootAdmin(user)) return;
    setUserPermMatrix(prev => ({
      ...prev,
      [user.id]: {
        ...(prev[user.id] || {}),
        [pageId]: !prev[user.id]?.[pageId]
      }
    }));
  };

  const handleSetAllForUser = (user, allow) => {
    if (!canManageControl || isRootAdmin(user)) return;
    const next = {};
    ALL_CONTROL_PAGES.forEach(p => {
      next[p.id] = allow;
    });
    setUserPermMatrix(prev => ({ ...prev, [user.id]: next }));
  };

  const handleSavePermissions = async () => {
    if (!canManageControl) return;
    setSaving(true);
    setMessage(null);

    try {
      if (viewMode === 'roles') {
        const batch = [];
        roles.forEach(r => {
          ALL_CONTROL_PAGES.forEach(p => {
            batch.push({
              role: r.id,
              page_id: p.id,
              can_access: r.id === 'admin' ? true : !!permMatrix[r.id]?.[p.id]
            });
          });
        });

        const res = await fetch('/api/permissions/page-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ permissions: batch })
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.detail || 'Failed to save role permissions');
        }
      } else {
        const userBatch = [];
        (users || []).forEach(u => {
          ALL_CONTROL_PAGES.forEach(p => {
            userBatch.push({
              user_id: u.id,
              page_id: p.id,
              can_access: isRootAdmin(u) ? true : !!userPermMatrix[u.id]?.[p.id]
            });
          });
        });

        const res = await fetch('/api/permissions/user-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ permissions: userBatch })
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.detail || 'Failed to save user page permissions');
        }
      }

      setMessage({
        type: 'success',
        text: viewMode === 'users'
          ? 'User-wise page permissions saved and enforced across all workspace & department pages.'
          : 'Role default permissions saved and enforced across system navigation.'
      });
      if (onRefreshPermissions) onRefreshPermissions();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const renderSectionDivider = (title, colSpan) => (
    <tr style={{ backgroundColor: '#eef2ff', borderTop: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1' }}>
      <td colSpan={colSpan} style={{ padding: '10px 22px', fontSize: '11px', fontWeight: '800', color: '#14245C', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        {title}
      </td>
    </tr>
  );

  const renderPageInfoCell = (p) => {
    const PageIcon = p.icon;
    return (
      <td style={{ padding: '12px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '9px',
            backgroundColor: `${p.color}15`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: p.color,
            flexShrink: 0
          }}>
            <PageIcon size={16} />
          </div>
          <div>
            <div style={{ fontWeight: '800', color: '#0f172a', fontSize: '13px' }}>{p.name}</div>
            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '1px' }}>{p.desc}</div>
          </div>
        </div>
      </td>
    );
  };

  const renderToggleCell = (key, isChecked, isLocked, onChange, title) => (
    <td key={key} style={{ padding: '12px 14px', textAlign: 'center' }}>
      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          borderRadius: '10px',
          backgroundColor: isLocked ? '#f5f3ff' : (isChecked ? '#ecfdf5' : '#f8fafc'),
          border: isLocked ? '1.5px solid #ddd6fe' : (isChecked ? '1.5px solid #10b981' : '1.5px solid #cbd5e1'),
          cursor: isLocked || !canManageControl ? 'not-allowed' : 'pointer',
          margin: '0 auto',
          transition: 'all 0.15s ease',
          boxShadow: isChecked && !isLocked ? '0 2px 6px rgba(16, 185, 129, 0.2)' : 'none'
        }}
        title={title}
      >
        <input
          type="checkbox"
          checked={isChecked}
          onChange={onChange}
          disabled={isLocked || !canManageControl}
          style={{ display: 'none' }}
        />
        {isLocked ? (
          <Lock size={14} color="#7c3aed" />
        ) : isChecked ? (
          <Check size={16} color="#059669" strokeWidth={3} />
        ) : (
          <span style={{ width: '8px', height: '2px', backgroundColor: '#cbd5e1', borderRadius: '1px' }} />
        )}
      </label>
    </td>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header Bar */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '20px 24px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: '800', color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>
            Page Access &amp; User Permission Control (All Pages)
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px', marginBottom: 0 }}>
            Admin-managed control over every workspace tab and department module for each individual user or role.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', padding: '4px', borderRadius: '9999px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1' }}>
            <button
              type="button"
              onClick={() => setViewMode('users')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '7px 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                fontSize: '12px', fontWeight: '800',
                backgroundColor: viewMode === 'users' ? '#14245C' : 'transparent',
                color: viewMode === 'users' ? '#ffffff' : '#475569'
              }}
            >
              <Users size={13} />
              <span>User-Wise Pages</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('roles')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '7px 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                fontSize: '12px', fontWeight: '800',
                backgroundColor: viewMode === 'roles' ? '#14245C' : 'transparent',
                color: viewMode === 'roles' ? '#ffffff' : '#475569'
              }}
            >
              <Shield size={13} />
              <span>Role Defaults</span>
            </button>
          </div>

          {viewMode === 'users' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f8fafc', padding: '7px 12px', borderRadius: '9999px', border: '1px solid #cbd5e1' }}>
              <Search size={13} color="#64748b" />
              <input
                type="text"
                placeholder="Filter user..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12px', width: '120px', color: '#0f172a', fontWeight: '600' }}
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleSavePermissions}
            disabled={saving || !canManageControl}
            style={{
              padding: '10px 22px',
              borderRadius: '9999px',
              background: 'linear-gradient(135deg, #ff7e9e 0%, #ff4b72 100%)',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: '800',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              border: 'none',
              cursor: saving || !canManageControl ? 'not-allowed' : 'pointer',
              boxShadow: '0 8px 20px rgba(255, 96, 136, 0.35)',
              opacity: saving || !canManageControl ? 0.65 : 1
            }}
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save Permissions'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div style={{
          padding: '12px 18px',
          borderRadius: '12px',
          fontSize: '13px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          backgroundColor: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: message.type === 'success' ? '#166534' : '#991b1b',
          border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`
        }}>
          {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Permissions Matrix */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          {viewMode === 'users' ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: `${340 + filteredUsers.length * 145}px` }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                  <th style={{ padding: '16px 22px', minWidth: '300px', textAlign: 'left', fontSize: '11px', fontWeight: '700', letterSpacing: '0.05em', textTransform: 'uppercase', position: 'sticky', left: 0, backgroundColor: '#f8fafc', zIndex: 2 }}>
                    System Page / Module
                  </th>
                  {filteredUsers.map(u => {
                    const root = isRootAdmin(u);
                    return (
                      <th key={u.id} style={{ padding: '12px 10px', textAlign: 'center', minWidth: '140px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a' }}>
                            {u.full_name || u.username}
                          </span>
                          <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '600' }}>
                            @{u.username} · {u.role}
                          </span>
                          {root ? (
                            <span style={{ fontSize: '10px', color: '#7c3aed', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Lock size={10} /> Root Admin
                            </span>
                          ) : (
                            <div style={{ display: 'flex', gap: '4px', marginTop: '2px' }}>
                              <button
                                type="button"
                                onClick={() => handleSetAllForUser(u, true)}
                                style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '9999px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#0f6b3a', fontWeight: '700', cursor: 'pointer' }}
                              >
                                All
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetAllForUser(u, false)}
                                style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '9999px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#b91c1c', fontWeight: '700', cursor: 'pointer' }}
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {renderSectionDivider('Workspace Sections (Main Navigation)', 1 + filteredUsers.length)}
                {WORKSPACE_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {filteredUsers.map(u => {
                      const root = isRootAdmin(u);
                      const isChecked = root ? true : !!userPermMatrix[u.id]?.[p.id];
                      return renderToggleCell(
                        u.id,
                        isChecked,
                        root,
                        () => handleToggleUser(u, p.id),
                        root ? 'Root Administrator access cannot be restricted' : (isChecked ? `${u.username}: Allowed` : `${u.username}: Restricted`)
                      );
                    })}
                  </tr>
                ))}

                {renderSectionDivider('All Department / Module Pages', 1 + filteredUsers.length)}
                {DEPARTMENT_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {filteredUsers.map(u => {
                      const root = isRootAdmin(u);
                      const isChecked = root ? true : !!userPermMatrix[u.id]?.[p.id];
                      return renderToggleCell(
                        u.id,
                        isChecked,
                        root,
                        () => handleToggleUser(u, p.id),
                        root ? 'Root Administrator access cannot be restricted' : (isChecked ? `${u.username}: Allowed` : `${u.username}: Restricted`)
                      );
                    })}
                  </tr>
                ))}

                {renderSectionDivider('Purchase Team Entry Control (Team A / Team B)', 1 + filteredUsers.length)}
                {PURCHASE_TEAM_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {filteredUsers.map(u => {
                      const root = isRootAdmin(u);
                      const isChecked = root ? true : !!userPermMatrix[u.id]?.[p.id];
                      return renderToggleCell(
                        u.id,
                        isChecked,
                        root,
                        () => handleToggleUser(u, p.id),
                        root ? 'Root Administrator access cannot be restricted' : (isChecked ? `${u.username}: Allowed` : `${u.username}: Restricted`)
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
                  <th style={{ padding: '16px 22px', width: '30%', textAlign: 'left', fontSize: '11px', fontWeight: '700', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    System Page / Section
                  </th>
                  {roles.map(r => (
                    <th key={r.id} style={{ padding: '16px 10px', textAlign: 'center', width: '14%' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '6px',
                          padding: '4px 10px', borderRadius: '9999px', fontSize: '11.5px', fontWeight: '800',
                          backgroundColor: r.bg, color: r.badge, border: `1px solid ${r.border}`
                        }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: r.badge }} />
                          {r.name}
                        </span>
                        {r.id === 'admin' && (
                          <span style={{ fontSize: '10.5px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: '600' }}>
                            <Lock size={10} /> Full Privileges
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderSectionDivider('Workspace Sections (Main Navigation)', 1 + roles.length)}
                {WORKSPACE_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {roles.map(r => {
                      const isLocked = r.id === 'admin';
                      const isChecked = isLocked ? true : !!permMatrix[r.id]?.[p.id];
                      return renderToggleCell(
                        r.id,
                        isChecked,
                        isLocked,
                        () => handleToggleRole(r.id, p.id),
                        isLocked ? 'Administrator role retains full access' : (isChecked ? 'Access Granted' : 'Access Restricted')
                      );
                    })}
                  </tr>
                ))}

                {renderSectionDivider('All Department / Module Pages', 1 + roles.length)}
                {DEPARTMENT_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {roles.map(r => {
                      const isLocked = r.id === 'admin';
                      const isChecked = isLocked ? true : !!permMatrix[r.id]?.[p.id];
                      return renderToggleCell(
                        r.id,
                        isChecked,
                        isLocked,
                        () => handleToggleRole(r.id, p.id),
                        isLocked ? 'Administrator role retains full access' : (isChecked ? 'Access Granted' : 'Access Restricted')
                      );
                    })}
                  </tr>
                ))}

                {renderSectionDivider('Purchase Team Entry Control (Team A / Team B)', 1 + roles.length)}
                {PURCHASE_TEAM_PAGES.map((p, idx) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                    {renderPageInfoCell(p)}
                    {roles.map(r => {
                      const isLocked = r.id === 'admin';
                      const isChecked = isLocked ? true : !!permMatrix[r.id]?.[p.id];
                      return renderToggleCell(
                        r.id,
                        isChecked,
                        isLocked,
                        () => handleToggleRole(r.id, p.id),
                        isLocked ? 'Administrator role retains full access' : (isChecked ? 'Access Granted' : 'Access Restricted')
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Explanatory Advisory Note */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '16px 20px',
        backgroundColor: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0'
      }}>
        <Info size={18} color="#64748b" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: '1.5' }}>
          <strong>Admin Governance &amp; User Page Control:</strong> Only the Root Administrator (<strong>@admin</strong>) retains locked access to all pages. Individual users (including additional Admin, GM, Supervisor, Auditor, or Staff accounts) can be granted or restricted per workspace tab and department module.
        </div>
      </div>
    </div>
  );
}
