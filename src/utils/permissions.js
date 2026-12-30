import {
  LayoutDashboard,
  Table,
  Database,
  Settings as SettingsIcon,
  Utensils,
  Building2,
  Bus,
  ClipboardCheck,
  ShoppingCart,
  Package,
  ClipboardList,
  Video,
  Wrench,
  MessageSquareText
} from 'lucide-react';

export const WORKSPACE_PAGES = [
  { id: 'dashboard', group: 'Workspace Pages', name: 'Executive Dashboard (Home)', desc: 'KPI cards, charts and operational summaries', icon: LayoutDashboard, color: '#3b82f6' },
  { id: 'data_entry', group: 'Workspace Pages', name: 'Data Entry (Entry)', desc: 'Operational expense entry & monthly cycles', icon: Table, color: '#10b981' },
  { id: 'master_data', group: 'Workspace Pages', name: 'Master Data (Master)', desc: 'Categories, cost heads, billing periods & master lists', icon: Database, color: '#8b5cf6' },
  { id: 'feedback', group: 'Workspace Pages', name: 'Feedback Hub (Feedback)', desc: 'Centralized feedback responses for Transport and future modules', icon: MessageSquareText, color: '#0891b2' },
  { id: 'settings', group: 'Workspace Pages', name: 'System Settings (Admin)', desc: 'User control, page control & database backups (Admin only recommended)', icon: SettingsIcon, color: '#f59e0b' }
];

export const DEPARTMENT_PAGES = [
  { id: 'dept_food', deptId: 'food', group: 'Department Modules', name: 'Food Operations', desc: 'Food dashboard, monthly entry & master data', icon: Utensils, color: '#e11d48' },
  { id: 'dept_hostel', deptId: 'hostel', group: 'Department Modules', name: 'Hostel Operations', desc: 'Hostel census, utilities, daily occupancy & budget', icon: Building2, color: '#2563eb' },
  { id: 'dept_transport', deptId: 'transport', group: 'Department Modules', name: 'Transport Operations', desc: 'Transport spreadsheet, vehicle ledger & fleet budgets', icon: Bus, color: '#d97706' },
  { id: 'dept_audit', deptId: 'audit', group: 'Department Modules', name: 'Non-academic Audit Operations', desc: 'Non-academic report, schedule, NC tracker & internal audit', icon: ClipboardCheck, color: '#059669' },
  { id: 'dept_purchase', deptId: 'purchase', group: 'Department Modules', name: 'Purchase Operations', desc: 'Purchase operations dashboard, entry & master data', icon: ShoppingCart, color: '#7c3aed' },
  { id: 'dept_store', deptId: 'store', group: 'Department Modules', name: 'Store Operations', desc: 'Store inventory dashboard, entry & master data', icon: Package, color: '#0284c7' },
  { id: 'dept_asset_audit', deptId: 'asset_audit', group: 'Department Modules', name: 'Asset Audit Operations', desc: 'Asset verification dashboard, entry & master data', icon: ClipboardList, color: '#0d9488' },
  { id: 'dept_cctv', deptId: 'cctv', group: 'Department Modules', name: 'CCTV Operations', desc: 'CCTV camera monitoring, entry & master parameters', icon: Video, color: '#475569' },
  { id: 'dept_development', deptId: 'development', group: 'Department Modules', name: 'Development Operations', desc: 'Development dashboard, data entry & master tables', icon: Wrench, color: '#7c3aed' }
];

export const PURCHASE_TEAM_PAGES = [
  { id: 'purchase_team_a', group: 'Purchase Team Entry', name: 'Purchase Entry — Team A', desc: 'Allow viewing & saving Purchase Team A (Summary 1 & Summary 2)', icon: ShoppingCart, color: '#2563eb' },
  { id: 'purchase_team_b', group: 'Purchase Team Entry', name: 'Purchase Entry — Team B', desc: 'Allow viewing & saving Purchase Team B (Summary 1 & Summary 2)', icon: ShoppingCart, color: '#7c3aed' }
];

export const ALL_CONTROL_PAGES = [...WORKSPACE_PAGES, ...DEPARTMENT_PAGES, ...PURCHASE_TEAM_PAGES];

export function isRootAdmin(user) {
  return Boolean(user && (user.id === 1 || String(user.username || '').toLowerCase() === 'admin'));
}

export function canUserAccessPage(currentUser, pageId, rolePermissions = [], userPermissions = []) {
  if (!currentUser) return false;
  if (isRootAdmin(currentUser)) return true;

  // 1. User-specific overrides (take priority over role defaults)
  const userRows = (userPermissions || []).filter(p => Number(p.user_id) === Number(currentUser.id));
  if (userRows.length > 0) {
    const match = userRows.find(p => p.page_id === pageId);
    if (match !== undefined) return !!match.can_access;
  }

  // 2. Role defaults
  if (currentUser.role === 'admin') return true;
  const rolePerm = (rolePermissions || []).find(p => p.role === currentUser.role && p.page_id === pageId);
  if (rolePerm !== undefined) return !!rolePerm.can_access;

  // Unconfigured department modules default to allowed; settings stays restricted unless explicitly granted
  return pageId !== 'settings';
}

export function canUserAccessDept(currentUser, deptId, rolePermissions = [], userPermissions = []) {
  return canUserAccessPage(currentUser, `dept_${deptId}`, rolePermissions, userPermissions);
}

export function canUserAccessPurchaseTeam(currentUser, team, rolePermissions = [], userPermissions = []) {
  const pageId = String(team || '').trim().toUpperCase() === 'B' ? 'purchase_team_b' : 'purchase_team_a';
  return canUserAccessPage(currentUser, pageId, rolePermissions, userPermissions);
}

export function getRoleDefaultPageMap(role, rolePermissions = []) {
  const map = {};
  ALL_CONTROL_PAGES.forEach(p => {
    if (role === 'admin') {
      map[p.id] = true;
    } else {
      const rp = (rolePermissions || []).find(item => item.role === role && item.page_id === p.id);
      map[p.id] = rp !== undefined ? !!rp.can_access : (p.id !== 'settings');
    }
  });
  return map;
}

export function getUserEffectivePageMap(user, rolePermissions = [], userPermissions = []) {
  if (!user) return {};
  const map = {};
  ALL_CONTROL_PAGES.forEach(p => {
    map[p.id] = canUserAccessPage(user, p.id, rolePermissions, userPermissions);
  });
  return map;
}
