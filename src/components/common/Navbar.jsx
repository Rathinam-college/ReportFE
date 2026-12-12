import React, { useState } from 'react';
import {
  Home, FileSpreadsheet, SlidersHorizontal,
  ShieldCheck, LogOut, Utensils, Building2, Bus, Video, ClipboardCheck, ShoppingCart, Package, ClipboardList, Wrench, ChevronDown,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { getAssetUrl } from '../../utils/api';
import { canUserAccessPage, canUserAccessDept } from '../../utils/permissions';

export default function Navbar({
  activeTab,
  setActiveTab,
  currentUser,
  handleLogout,
  permissions = [],
  userPermissions = [],
  dbStatus = 'connected',
  dashboardSubTab = 'food',
  setDashboardSubTab,
  dataEntrySubTab = 'food',
  setDataEntrySubTab,
  masterDataSubTab = 'food',
  setMasterDataSubTab
}) {
  const [hoveredId, setHoveredId] = useState(null);
  const [openDropdownTab, setOpenDropdownTab] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const allDepartments = [
    { id: 'food', label: 'Food', icon: Utensils },
    { id: 'hostel', label: 'Hostel', icon: Building2 },
    { id: 'transport', label: 'Transport', icon: Bus },
    { id: 'audit', label: 'Non-academic Audit', icon: ClipboardCheck },
    { id: 'purchase', label: 'Purchase', icon: ShoppingCart },
    { id: 'store', label: 'Store', icon: Package },
    { id: 'asset_audit', label: 'Asset Audit', icon: ClipboardList },
    { id: 'cctv', label: 'CCTV', icon: Video },
    { id: 'development', label: 'Development', icon: Wrench }
  ];

  const departments = allDepartments.filter(d => canUserAccessDept(currentUser, d.id, permissions, userPermissions));

  const allTabs = [
    { id: 'dashboard', label: 'Home', fullLabel: 'Dashboard', icon: Home },
    { id: 'data_entry', label: 'Entry', fullLabel: 'Data Entry', icon: FileSpreadsheet },
    { id: 'master_data', label: 'Master', fullLabel: 'Master Data', icon: SlidersHorizontal },
    { id: 'settings', label: 'Admin', fullLabel: 'Settings', icon: ShieldCheck }
  ];

  // Filter tabs by per-user and role permissions
  const visibleTabs = allTabs.filter(tab => canUserAccessPage(currentUser, tab.id, permissions, userPermissions));

  const activeDept = dashboardSubTab || 'food';

  return (
    <aside
      className="bento-navbar-aside"
      style={{
        width: isCollapsed ? '74px' : '260px',
        minWidth: isCollapsed ? '74px' : '260px',
        height: '100%',
        flexShrink: 0,
        backgroundColor: 'var(--primary, #14245C)',
        color: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: isCollapsed ? '18px 10px 14px 10px' : '20px 16px 16px 16px',
        boxSizing: 'border-box',
        position: 'relative',
        userSelect: 'none',
        boxShadow: '4px 0 24px rgba(20, 36, 92, 0.14)',
        zIndex: 20,
        overflowY: 'auto',
        transition: 'width 0.2s ease, min-width 0.2s ease, padding 0.2s ease'
      }}
    >
      {/* TOP: COLLEGE LOGO + BRAND + COLLAPSE TOGGLE */}
      <div className="nav-top-section" style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexDirection: isCollapsed ? 'column' : 'row' }}>
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              window.location.hash = 'dashboard';
            }}
            title="Rathinam Group of Institutions · Operations Portal"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: '10px',
              padding: isCollapsed ? '6px' : '9px 10px',
              borderRadius: '14px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              textAlign: 'left',
              cursor: 'pointer',
              flex: 1,
              minWidth: 0
            }}
          >
            <img
              src={getAssetUrl('rathinam_logo.png')}
              alt="Rathinam Group of Institutions"
              style={{
                width: '36px',
                height: '36px',
                objectFit: 'contain',
                borderRadius: '10px',
                backgroundColor: '#ffffff',
                padding: '3px',
                flexShrink: 0
              }}
            />
            {!isCollapsed && (
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{
                  fontSize: '12.5px',
                  fontWeight: '800',
                  color: '#ffffff',
                  lineHeight: 1.2,
                  letterSpacing: '-0.01em'
                }}>
                  Rathinam Group of Institutions
                </span>
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: '600',
                  color: 'var(--accent, #F5A524)',
                  marginTop: '2px'
                }}>
                  Operations Portal
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed((c) => !c)}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              color: '#F5A524',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {/* SECTION: WORKSPACE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
          {!isCollapsed && (
            <div style={{
              fontSize: '10.5px',
              fontWeight: '800',
              color: 'rgba(255, 255, 255, 0.52)',
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              padding: '0 10px 4px 10px'
            }}>
              WORKSPACE
            </div>
          )}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const isHovered = hoveredId === `ws_${tab.id}`;
              const hasDeptDropdown = tab.id === 'dashboard' || tab.id === 'data_entry' || tab.id === 'master_data';
              const showDropdown = hasDeptDropdown && activeTab === tab.id && openDropdownTab === tab.id;
              const activeSubDept =
                tab.id === 'dashboard'
                  ? (dashboardSubTab || 'food')
                  : tab.id === 'data_entry'
                    ? (dataEntrySubTab || 'food')
                    : (masterDataSubTab || 'food');
              const setSubDept =
                tab.id === 'dashboard'
                  ? setDashboardSubTab
                  : tab.id === 'data_entry'
                    ? setDataEntrySubTab
                    : setMasterDataSubTab;

              return (
                <div key={tab.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
                  <button
                    className="nav-item-btn"
                    type="button"
                    onClick={() => {
                      const wasCollapsed = isCollapsed;
                      if (wasCollapsed) {
                        setIsCollapsed(false);
                      }
                      if (hasDeptDropdown) {
                        if (activeTab !== tab.id || wasCollapsed) {
                          setActiveTab(tab.id);
                          window.location.hash = tab.id;
                          setOpenDropdownTab(tab.id);
                        } else {
                          setOpenDropdownTab((prev) => (prev === tab.id ? null : tab.id));
                        }
                      } else {
                        setOpenDropdownTab(null);
                        setActiveTab(tab.id);
                        window.location.hash = tab.id;
                      }
                    }}
                    onMouseEnter={() => setHoveredId(`ws_${tab.id}`)}
                    onMouseLeave={() => setHoveredId(null)}
                    style={{
                      width: '100%',
                      minHeight: '42px',
                      padding: isCollapsed ? '8px' : '8px 12px',
                      borderRadius: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: isCollapsed ? 'center' : 'flex-start',
                      gap: isCollapsed ? '0' : '12px',
                      backgroundColor: isActive
                        ? 'rgba(255, 255, 255, 0.14)'
                        : (isHovered ? 'rgba(255, 255, 255, 0.07)' : 'transparent'),
                      border: isActive ? '1px solid rgba(255, 255, 255, 0.18)' : '1px solid transparent',
                      color: '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease'
                    }}
                    title={tab.fullLabel}
                  >
                    <span style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '9px',
                      backgroundColor: isActive ? 'var(--accent, #F5A524)' : 'rgba(255, 255, 255, 0.1)',
                      color: isActive ? 'var(--primary, #14245C)' : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <Icon size={16} strokeWidth={2.2} />
                    </span>
                    {!isCollapsed && (
                      <span style={{
                        fontSize: '13.5px',
                        fontWeight: isActive ? '800' : '600',
                        color: isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.82)',
                        flex: 1
                      }}>
                        {tab.label}
                      </span>
                    )}
                    {!isCollapsed && hasDeptDropdown && (
                      <ChevronDown
                        size={15}
                        strokeWidth={2.2}
                        style={{
                          color: 'rgba(255, 255, 255, 0.72)',
                          transform: showDropdown ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.15s ease',
                          flexShrink: 0
                        }}
                      />
                    )}
                  </button>

                  {!isCollapsed && showDropdown && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                        marginLeft: '14px',
                        padding: '6px',
                        borderRadius: '12px',
                        backgroundColor: 'rgba(255, 255, 255, 0.07)',
                        border: '1px solid rgba(255, 255, 255, 0.12)'
                      }}
                    >
                      {departments.map((dept) => {
                        const DeptIcon = dept.icon;
                        const isDeptSelected = activeSubDept === dept.id;
                        const isDeptHovered = hoveredId === `${tab.id}_dd_${dept.id}`;
                        return (
                          <button
                            key={dept.id}
                            type="button"
                            onClick={() => {
                              if (setSubDept) setSubDept(dept.id);
                              setActiveTab(tab.id);
                              window.location.hash = tab.id;
                            }}
                            onMouseEnter={() => setHoveredId(`${tab.id}_dd_${dept.id}`)}
                            onMouseLeave={() => setHoveredId(null)}
                            style={{
                              width: '100%',
                              minHeight: '36px',
                              padding: '6px 10px',
                              borderRadius: '9px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              backgroundColor: isDeptSelected
                                ? 'rgba(245, 165, 36, 0.2)'
                                : (isDeptHovered ? 'rgba(255, 255, 255, 0.08)' : 'transparent'),
                              border: isDeptSelected ? '1px solid rgba(245, 165, 36, 0.45)' : '1px solid transparent',
                              color: '#ffffff',
                              cursor: 'pointer',
                              textAlign: 'left',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <span style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '7px',
                              backgroundColor: isDeptSelected ? 'var(--accent, #F5A524)' : 'rgba(255, 255, 255, 0.1)',
                              color: isDeptSelected ? 'var(--primary, #14245C)' : '#ffffff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}>
                              <DeptIcon size={13} strokeWidth={2.3} />
                            </span>
                            <span style={{
                              fontSize: '12.5px',
                              fontWeight: isDeptSelected ? '800' : '600',
                              color: isDeptSelected ? 'var(--accent, #F5A524)' : 'rgba(255, 255, 255, 0.85)'
                            }}>
                              {dept.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
      </div>

      {/* BOTTOM: USER CARD + LOGOUT */}
      <div className="nav-bottom-section" style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        width: '100%',
        paddingTop: '14px',
        borderTop: '1px solid rgba(255, 255, 255, 0.12)'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 12px',
          borderRadius: '12px',
          backgroundColor: 'rgba(255, 255, 255, 0.09)',
          border: '1px solid rgba(255, 255, 255, 0.12)'
        }}>
          <div style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            backgroundColor: 'var(--accent, #F5A524)',
            color: 'var(--primary, #14245C)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: '800',
            fontSize: '12.5px',
            flexShrink: 0
          }}>
            {(currentUser?.full_name || currentUser?.username || 'CO').slice(0, 2).toUpperCase()}
          </div>
          {!isCollapsed && (
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
              <span style={{
                fontSize: '12px',
                fontWeight: '700',
                color: '#ffffff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                Campus Operations
              </span>
              <span style={{
                fontSize: '10.5px',
                fontWeight: '600',
                color: 'rgba(255, 255, 255, 0.68)'
              }}>
                {currentUser?.role === 'admin' ? 'Administrator' : 'Manager'}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="Sign Out"
          style={{
            width: '100%',
            minHeight: '40px',
            padding: '8px 12px',
            borderRadius: '10px',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            fontSize: '12.5px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            cursor: 'pointer'
          }}
        >
          <LogOut size={15} />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
