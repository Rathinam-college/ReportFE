import React, { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowUpRight, BarChart3, BriefcaseBusiness, Building2, CalendarDays,
  Check, ChevronRight, CircleAlert, ClipboardList, Download, FileJson2, Filter,
  LayoutDashboard, Pencil, Plus, Printer, RotateCcw, Search, ShieldCheck, Trash2,
  Users, Wrench, X
} from 'lucide-react';
import initialReportData from './data_store.json';
import MonthlyAttachmentsDashboardSection from '../../components/attachments/MonthlyAttachmentsDashboardSection';
import DepartmentQuickLinksDock from '../../components/attachments/DepartmentQuickLinksDock';
import YearMonthFilter from '../../components/common/YearMonthFilter';
import './DevelopmentModulePage.css';

const STORAGE_KEYS = ['rathinam_it_reports_v3', 'rathinam_it_data'];
const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: BriefcaseBusiness },
  { id: 'timeline', label: 'Timeline', icon: CalendarDays },
  { id: 'milestones', label: 'Milestones', icon: CalendarDays },
  { id: 'features', label: 'Workstreams', icon: Wrench },
  { id: 'actions', label: 'Actions', icon: ClipboardList },
  { id: 'risks', label: 'Risks', icon: CircleAlert },
  { id: 'meetings', label: 'Meetings', icon: Users },
  { id: 'modules', label: 'Portal modules', icon: BarChart3 },
  { id: 'operations', label: 'Dept. operations', icon: Activity }
];
const CATEGORIES = ['project', 'action', 'milestone', 'feature', 'risk', 'meeting'];
const PROJECT_DISPLAY_ORDER = ['foodtracker', 'transport', 'cctv', 'report', 'nextup', 'aichat', 'water', 'aicomputer'];
const FIELDS = {
  project: [
    ['name', 'Project name', 'text', true], ['department', 'Department', 'text', true],
    ['type', 'Project type', 'text'], ['model', 'Delivery model', 'select', false, ['Internal', 'External Vendor', 'Internal / Operations', 'Hybrid']],
    ['owner', 'Owner / lead', 'text', true], ['status', 'Status', 'select', false, ['Operational', 'Ongoing', 'Vendor Delivered', 'Planned', 'On Hold']],
    ['progress', 'Progress (%)', 'number'], ['risk', 'Risk level', 'select', false, ['Low', 'Medium', 'High']],
    ['approval', 'Approval stage', 'text'], ['summary', 'Project scope', 'textarea'],
    ['doneTillNow', 'Completed to date', 'textarea'], ['nextStep', 'Next step', 'textarea']
  ],
  action: [
    ['projectId', 'Project', 'project', true],
    ['action', 'Action / decision', 'textarea', true], ['owner', 'Owner', 'text', true],
    ['priority', 'Priority', 'select', false, ['High', 'Medium', 'Low']],
    ['status', 'Status', 'text'], ['evidence', 'Evidence / notes', 'textarea']
  ],
  milestone: [
    ['projectId', 'Project', 'project', true],
    ['activity', 'Milestone', 'text', true], ['date', 'Date', 'date'],
    ['participants', 'Participants', 'text'], ['details', 'Details', 'textarea'],
    ['outcome', 'Outcome', 'textarea'], ['source', 'Source / evidence', 'text']
  ],
  feature: [
    ['projectId', 'Project', 'project', true],
    ['feature', 'Workstream / feature', 'text', true], ['status', 'Status', 'select', false, ['In Development', 'Completed']],
    ['responsible', 'Responsible', 'text'], ['nextMilestone', 'Next milestone', 'textarea'],
    ['remarks', 'Remarks', 'textarea'], ['acceptance', 'Acceptance criteria', 'textarea']
  ],
  risk: [
    ['projectId', 'Project', 'project', true],
    ['risk', 'Risk / issue', 'textarea', true], ['impact', 'Potential impact', 'textarea'],
    ['mitigation', 'Mitigation / control', 'textarea'], ['owner', 'Suggested owner', 'text'],
    ['status', 'Status', 'text'], ['attention', 'Attention level', 'select', false, ['High', 'Medium', 'Low']]
  ],
  meeting: [
    ['projectId', 'Project', 'project', true],
    ['purpose', 'Meeting / purpose', 'text', true], ['date', 'Date', 'date'],
    ['rgiParticipants', 'Rathinam participants', 'text'], ['vendorParticipants', 'Vendor participants', 'text'],
    ['discussion', 'Discussion', 'textarea'], ['outcome', 'Outcome', 'textarea'],
    ['minutesStatus', 'Minutes status', 'text']
  ]
};

const clone = value => JSON.parse(JSON.stringify(value));
const safeArray = value => Array.isArray(value) ? value : [];
const titleCase = value => value ? value[0].toUpperCase() + value.slice(1) : '';
const localDate = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const timestampNow = () => new Date().toISOString();
const dateForInput = value => {
  const date = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const match = date.match(/^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/);
  if (!match) return '';
  const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
  const month = months[match[2].toLowerCase()];
  return month ? `${match[3]}-${month}-${match[1].padStart(2, '0')}` : '';
};

function readReportData() {
  for (const key of STORAGE_KEYS) {
    try {
      const saved = localStorage.getItem(key);
      if (!saved) continue;
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.projects)) return parsed;
    } catch (error) {
      console.warn(`Could not read saved Development report data from ${key}.`, error);
    }
  }
  return clone(initialReportData);
}

function saveLocalCopy(data) {
  try {
    const value = JSON.stringify(data);
    STORAGE_KEYS.forEach(key => localStorage.setItem(key, value));
  } catch (error) {
    console.warn('Could not update the local Development report cache.', error);
  }
}

async function reportRequest(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || `Request failed (${response.status}).`);
  return payload;
}

function makeId(prefix, rows) {
  const numbers = rows.map(row => Number(String(row.id || '').match(/\d+$/)?.[0] || 0));
  return `${prefix}${String(Math.max(rows.length, 0, ...numbers) + 1).padStart(2, '0')}`;
}

function statusClass(value) {
  const status = String(value || '').toLowerCase();
  if (status.includes('complete') || status.includes('operational') || status.includes('closed')) return 'dev-status dev-status-good';
  if (status.includes('high') || status.includes('risk') || status.includes('hold')) return 'dev-status dev-status-alert';
  return 'dev-status dev-status-progress';
}

function DataTable({ columns, rows, emptyText = 'No records found.' }) {
  return (
    <div className="dev-table-wrap">
      <table className="dev-table">
        <thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((row, index) => (
            <tr key={`${row.id ?? row.date ?? 'row'}-${index}`}>
              {columns.map(column => <td key={column.key}>{column.render ? column.render(row) : (row[column.key] || '—')}</td>)}
            </tr>
          )) : <tr><td className="dev-empty" colSpan={columns.length}>{emptyText}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function DevelopmentModulePage({
  view,
  periods = [],
  activePeriod,
  activePeriodObj,
  setActivePeriod,
  currentUser,
  onRefreshAttachments
}) {
  const [data, setData] = useState(readReportData);
  const [section, setSection] = useState(view === 'master' ? 'modules' : view === 'entry' ? 'actions' : 'overview');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectTab, setProjectTab] = useState('overview');
  const [dialog, setDialog] = useState(null);
  const [category, setCategory] = useState('project');
  const [form, setForm] = useState({});
  const [rawJson, setRawJson] = useState('');
  const [toast, setToast] = useState('');
  const [storageLabel, setStorageLabel] = useState('Connecting to database');
  const [persistenceReady, setPersistenceReady] = useState(false);
  const versionRef = useRef(null);
  const syncRef = useRef(null);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;
    let syncing = false;
    let connectedBefore = false;
    let lastReportedError = '';

    const synchronize = async initializeIfEmpty => {
      if (syncing) return;
      syncing = true;
      try {
        let payload = await reportRequest('/api/development/report');
        if (!payload.exists && initializeIfEmpty) {
          payload = await reportRequest('/api/development/report/initialize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: readReportData() })
          });
        }
        if (!payload.exists || !Array.isArray(payload.data?.projects) || !payload.updated_at) {
          throw new Error('The server returned an invalid Development report.');
        }
        if (!active) return;
        if (versionRef.current !== payload.updated_at) {
          versionRef.current = payload.updated_at;
          setData(payload.data);
          saveLocalCopy(payload.data);
        }
        connectedBefore = true;
        lastReportedError = '';
        setPersistenceReady(true);
        setStorageLabel('Synced with database');
      } catch (error) {
        if (!active) return;
        setPersistenceReady(false);
        setStorageLabel('Database unavailable');
        if (error.message !== lastReportedError && !connectedBefore) {
          setToast(`Development data could not be loaded from the database: ${error.message}`);
        } else if (error.message !== lastReportedError) {
          setToast(`Database connection lost: ${error.message}`);
        }
        lastReportedError = error.message;
      } finally {
        syncing = false;
      }
    };

    syncRef.current = synchronize;
    synchronize(true);
    const intervalId = window.setInterval(() => {
      if (!savingRef.current) synchronize(false);
    }, 5000);
    return () => {
      active = false;
      syncRef.current = null;
      window.clearInterval(intervalId);
    };
  }, []);

  const projects = safeArray(data.projects);
  const selectedProject = projects.find(project => project.id === selectedProjectId);
  const query = search.trim().toLowerCase();
  const totalProjects = projects.length;
  const projectFields = project => [project.name, project.department, project.type]
    .map(value => String(value || '').toLowerCase());
  const officialCount = projects.filter(project => projectFields(project).some(value => value.includes('official'))).length;
  const problemCount = projects.filter(project => projectFields(project).some(value => value.includes('problem'))).length;
  const latestPeriod = activePeriodObj || periods.find(period => String(period.id) === String(activePeriod));
  const periodId = activePeriod || 'all';
  const periodLabel = latestPeriod?.period_label || (periodId === 'all' ? 'All Months' : 'Selected Month');

  const commitData = async (next, message) => {
    if (!persistenceReady || !versionRef.current) {
      setToast('Database is not connected. Changes have not been saved.');
      return false;
    }
    savingRef.current = true;
    setStorageLabel('Saving to database');
    try {
      const payload = await reportRequest('/api/development/report', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: next, expected_updated_at: versionRef.current })
      });
      versionRef.current = payload.updated_at;
      setData(payload.data);
      saveLocalCopy(payload.data);
      setPersistenceReady(true);
      setStorageLabel('Synced with database');
      setToast(message);
      window.setTimeout(() => setToast(''), 3200);
      return true;
    } catch (error) {
      console.error('Could not save Development report data to the database.', error);
      if (error.message.includes('changed by another user')) {
        setToast('Another user saved changes. The latest data is being loaded; reopen the record before retrying.');
        syncRef.current?.(false);
      } else {
        setToast(`Database save failed: ${error.message}`);
      }
      setStorageLabel('Database save failed');
      return false;
    } finally {
      savingRef.current = false;
    }
  };

  const saveLog = (next, action, details) => {
    next.auditLogs = safeArray(next.auditLogs);
    next.auditLogs.unshift({
      timestamp: timestampNow(),
      user: currentUser?.full_name || currentUser?.username || 'Development Operations',
      action,
      details
    });
  };

  const orderedProjects = projects
    .map((project, index) => {
      const name = String(project.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const requestedOrder = PROJECT_DISPLAY_ORDER.findIndex(label => name.includes(label));
      const order = requestedOrder >= 0
        ? requestedOrder
        : (name === 'main' || name.startsWith('maint') ? PROJECT_DISPLAY_ORDER.length : PROJECT_DISPLAY_ORDER.length + 1);
      return { project, index, order };
    })
    .sort((left, right) => left.order - right.order || left.index - right.index)
    .map(({ project }) => project);

  const filteredProjects = orderedProjects.filter(project => {
    if (!query) return true;
    return Object.values(project).some(value => String(value ?? '').toLowerCase().includes(query));
  });

  const filteredRows = (items, keys, statusKey) => safeArray(items).filter(item => {
    if (statusKey && statusFilter !== 'all' && String(item[statusKey] || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (!query) return true;
    return keys.some(key => String(item[key] ?? '').toLowerCase().includes(query));
  });

  const openNewRecord = (recordCategory = 'project') => {
    setCategory(recordCategory);
    const defaults = recordCategory === 'project'
      ? { model: 'Internal', status: 'Ongoing', progress: 0, risk: 'Low', approval: 'Pending' }
      : recordCategory === 'action'
        ? { priority: 'Medium', status: 'Open' }
        : recordCategory === 'feature'
          ? { status: 'In Development' }
          : recordCategory === 'risk'
            ? { status: 'Open', attention: 'Medium' }
              : {};
    if (recordCategory !== 'project') defaults.projectId = selectedProject?.id || '';
    setForm(defaults);
    setDialog('record');
  };

  const openEditProject = project => {
    setCategory('project');
    setForm({ ...project });
    setDialog('record');
  };

  const openEditRecord = (recordCategory, record) => {
    setCategory(recordCategory);
    setForm({ ...record, ...(record.date ? { date: dateForInput(record.date) } : {}) });
    setDialog('record');
  };

  const saveRecord = async event => {
    event.preventDefault();
    const next = clone(data);
    const editingId = form.id;
    if (category === 'project') {
      const existing = editingId && next.projects.find(project => project.id === editingId);
      const record = {
        ...form,
        progress: Math.max(0, Math.min(100, Number(form.progress) || 0)),
        status: form.status || 'Ongoing'
      };
      if (existing) {
        Object.assign(existing, record);
        saveLog(next, 'Edit Project', `Updated ${record.id}: ${record.name}`);
      } else {
        record.id = makeId('RGU-', next.projects);
        record.type = record.type || 'Campus Portal / Software';
        next.projects.unshift(record);
        saveLog(next, 'Create Project', `Created ${record.id}: ${record.name}`);
      }
    } else {
      const collection = { action: 'actions', milestone: 'milestones', feature: 'features', risk: 'risks', meeting: 'meetings' }[category];
      next[collection] = safeArray(next[collection]);
      const prefixes = { action: 'A-', milestone: 'M-', feature: 'WS-', risk: 'R-', meeting: 'MTG-' };
      const existing = editingId && next[collection].find(item => item.id === editingId);
      const projectId = form.projectId === '__general__' ? '' : form.projectId;
      const linkedProject = projects.find(project => project.id === projectId);
      const record = { ...form, projectId, projectName: linkedProject?.name || '' };
      if (existing) {
        Object.assign(existing, record);
        saveLog(next, `Edit ${titleCase(category)}`, `Updated ${editingId}`);
      } else {
        const id = makeId(prefixes[category], next[collection]);
        record.id = id;
        if (category === 'action') record.dateRaised = localDate();
        if (category === 'milestone') record.date = record.date || localDate();
        if (category === 'feature') record.lastUpdate = localDate();
        if (category === 'meeting') {
          record.date = record.date || localDate();
        }
        next[collection].unshift(record);
        saveLog(next, `Create ${titleCase(category)}`, `Created ${id}`);
      }
    }
    if (await commitData(next, `${titleCase(category)} saved successfully.`)) setDialog(null);
  };

  const toggleStatus = (collection, id, key, complete, pending) => {
    const next = clone(data);
    const record = safeArray(next[collection]).find(item => item.id === id);
    if (!record) return;
    record[key] = String(record[key] || '').toLowerCase().includes('complete') ||
      String(record[key] || '').toLowerCase().includes('closed') ? pending : complete;
    saveLog(next, 'Update Status', `${id} changed to ${record[key]}`);
    commitData(next, `${id} status updated.`);
  };

  const deleteRecord = (collection, id, label) => {
    if (!window.confirm(`Delete ${label} ${id}? This cannot be undone.`)) return;
    const next = clone(data);
    next[collection] = safeArray(next[collection]).filter(item => item.id !== id);
    saveLog(next, `Delete ${titleCase(label)}`, `Deleted ${id}`);
    commitData(next, `${label} deleted.`);
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `rathinam_development_operations_${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('Report backup downloaded.');
    window.setTimeout(() => setToast(''), 3200);
  };

  const resetData = async () => {
    if (!window.confirm('Reset Development Operations data to the bundled report snapshot? Local edits will be removed.')) return;
    await commitData(clone(initialReportData), 'Report data reset to the original snapshot.');
  };

  const saveRawJson = async () => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed.projects)) throw new Error('The JSON must contain a projects array.');
      saveLog(parsed, 'Raw JSON Commit', 'Replaced report data from the JSON console.');
      if (await commitData(parsed, 'Report JSON saved.')) setDialog(null);
    } catch (error) {
      setToast(`Invalid JSON: ${error.message}`);
    }
  };

  const openProject = project => {
    setSelectedProjectId(project.id);
    setProjectTab('overview');
    setSection('project');
  };

  const currentTitle = section === 'project'
    ? selectedProject?.name || 'Project workspace'
    : NAV_ITEMS.find(item => item.id === section)?.label || 'Development Operations';

  const projectColumns = [
    { key: 'id', label: 'Project ID' },
    { key: 'name', label: 'Project', render: row => <button className="dev-text-button" onClick={() => openProject(row)}>{row.name}</button> },
    { key: 'department', label: 'Department' },
    { key: 'owner', label: 'Owner' },
    { key: 'status', label: 'Status', render: row => <span className={statusClass(row.status)}>{row.status}</span> },
    { key: 'progress', label: 'Progress', render: row => <div className="dev-progress-cell"><span>{Number(row.progress) || 0}%</span><div><i style={{ width: `${Math.min(100, Number(row.progress) || 0)}%` }} /></div></div> },
    { key: 'edit', label: 'Manage', render: row => <div className="dev-row-actions"><button title="Edit project" onClick={() => openEditProject(row)}><Wrench size={15} /></button><button title="Delete project" onClick={() => deleteRecord('projects', row.id, 'project')}><Trash2 size={15} /></button></div> }
  ];

  const actionRows = filteredRows(data.actions, ['id', 'action', 'owner', 'status', 'evidence'], null)
    .filter(row => priorityFilter === 'all' || (row.priority || '').toLowerCase() === priorityFilter);

  return (
    <div className="development-operations">
      <header className="dev-heading">
        <div className="dev-heading-brand">
          <div className="dev-brand-mark"><Wrench size={21} /></div>
          <div>
            <div className="dev-eyebrow">RATHINAM GROUP · MANAGEMENT REPORT</div>
            <h1>Development Operations</h1>
            <p>Institutional projects, delivery progress, decisions and operational records.</p>
          </div>
        </div>
        {view !== 'dashboard' && <div className="dev-header-actions">
          <span className={`dev-storage ${storageLabel === 'Saving to database' ? 'dev-storage-saving' : persistenceReady ? '' : 'dev-storage-offline'}`}><span />{storageLabel}</span>
          <button className="dev-button dev-button-secondary" onClick={exportJson}><Download size={15} /> Export</button>
          <button className="dev-button dev-button-primary" onClick={() => openNewRecord('project')}><Plus size={16} /> New record</button>
        </div>}
      </header>

      {view !== 'dashboard' && <nav className="dev-inline-nav" aria-label="Development operations sections">
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          return <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => { setSection(item.id); setSelectedProjectId(null); }}>
            <Icon size={15} /><span>{item.label}</span>
          </button>;
        })}
        <button onClick={() => { setRawJson(JSON.stringify(data, null, 2)); setDialog('json'); }}><FileJson2 size={15} /><span>JSON console</span></button>
        <button onClick={() => setDialog('audit')}><ShieldCheck size={15} /><span>Audit trail</span></button>
        <button onClick={resetData}><RotateCcw size={15} /><span>Reset report</span></button>
      </nav>}

      <div className="dev-shell dev-shell-dashboard">

        <main className="dev-main">
          <div className="dev-toolbar">
            <div>
              <div className="dev-breadcrumb">Development Operations <ChevronRight size={13} /> {currentTitle}</div>
              <h2>{currentTitle}</h2>
            </div>
            <div className="dev-toolbar-tools">
              <label className="dev-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search reports..." /><button aria-label="Clear search" onClick={() => setSearch('')}><X size={14} /></button></label>
              {view !== 'dashboard' && <button className="dev-icon-button" title="Print report" onClick={() => window.print()}><Printer size={17} /></button>}
              {view === 'entry' && <YearMonthFilter periods={periods} activePeriod={activePeriod} setActivePeriod={setActivePeriod} allowAll={false} allLabel="All months" valueAsNumber />}
              {view !== 'dashboard' && (section === 'overview' || section === 'projects') && <button className="dev-button dev-button-primary" onClick={() => openNewRecord('project')}><Plus size={15} /> Add project</button>}
              {['actions', 'features', 'risks', 'meetings', 'milestones'].includes(section) && <button className="dev-button dev-button-primary" onClick={() => openNewRecord(({ actions: 'action', features: 'feature', risks: 'risk', meetings: 'meeting', milestones: 'milestone' })[section])}><Plus size={15} /> Add {section === 'features' ? 'workstream' : section === 'actions' ? 'action' : section === 'risks' ? 'risk' : section === 'meetings' ? 'meeting' : 'milestone'}</button>}
            </div>
          </div>

          {section !== 'overview' && section !== 'project' && section !== 'operations' && section !== 'modules' && (
            <div className="dev-filters">
              <span><Filter size={14} /> Filters</span>
              {section === 'features' && <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option>Completed</option><option>In Development</option></select>}
              {section === 'actions' && <select value={priorityFilter} onChange={event => setPriorityFilter(event.target.value)}><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>}
              {section === 'risks' && <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All attention levels</option><option>High</option><option>Medium</option><option>Low</option></select>}
              <span className="dev-filter-hint">{query ? `Matching “${search}”` : 'Search applies to this report'}</span>
            </div>
          )}

          {section === 'overview' && (
            <div className="dev-page-content">
              <section className="dev-overview-hero">
                <div className="dev-hero-copy">
                  <span className="dev-eyebrow">LIVE PORTFOLIO SUMMARY</span>
                  <h3>Project register</h3>
                  <p>Live totals by project category.</p>
                  <div className="dev-portfolio-counts">
                    {[
                      { key: 'projects', label: 'Projects', value: totalProjects, note: 'Registered projects', icon: BriefcaseBusiness },
                      { key: 'official', label: 'Official', value: officialCount, note: 'Official projects', icon: Building2 },
                      { key: 'problem', label: 'Problem', value: problemCount, note: 'Problem projects', icon: CircleAlert }
                    ].map(({ key, label, value, note, icon: Icon }) => (
                      <article className={`dev-portfolio-count dev-portfolio-count-${key}`} key={key}>
                        <span className="dev-portfolio-count-icon"><Icon size={18} /></span>
                        <div><strong>{value}</strong><span>{label}</span><small>{note}</small></div>
                      </article>
                    ))}
                  </div>
                </div>
                {view !== 'dashboard' && <div className="dev-hero-quick">
                  <button className="dev-button dev-button-primary" onClick={() => openNewRecord('action')}><Plus size={15} /> Record action</button>
                  <button className="dev-button dev-button-secondary" onClick={() => setSection('projects')}>Open project register <ArrowUpRight size={14} /></button>
                  <small>{persistenceReady ? 'Data synced with database' : 'Waiting for database'} · {safeArray(data.auditLogs).length} audit events</small>
                </div>}
              </section>

              <section className="dev-card">
                <div className="dev-section-heading"><div><span className="dev-eyebrow">PORTFOLIO</span><h3>Project register</h3></div>{view !== 'dashboard' && <button className="dev-link-button" onClick={() => setSection('projects')}>View all <ArrowUpRight size={14} /></button>}</div>
                <div className="dev-project-grid">
                  {filteredProjects.map(project => (
                    <button className={view === 'dashboard' ? 'dev-project-card dev-project-card-readonly' : 'dev-project-card'} key={project.id} onClick={() => openProject(project)}>
                    <div className="dev-project-card-top"><span className="dev-project-id">{project.id}</span><span className={statusClass(project.status)}>{project.status}</span></div>
                    <h4>{project.name}</h4><p>{project.department || project.type}</p>
                    <div className="dev-project-owner"><span className="dev-avatar">{(project.owner || '?').slice(0, 1)}</span><span>{project.owner || 'Owner not set'}</span></div>
                    <div className="dev-progress-cell"><span>{Number(project.progress) || 0}%</span><div><i style={{ width: `${Math.min(100, Number(project.progress) || 0)}%` }} /></div></div>
                    {view !== 'dashboard' && <div className="dev-project-next"><span>Next</span> {project.nextStep || 'No next step recorded'}</div>}
                    </button>
                  ))}
                  {!filteredProjects.length && <div className="dev-empty-card">No projects match your search.</div>}
                </div>
              </section>

              <section className="dev-card">
                <div className="dev-section-heading"><div><span className="dev-eyebrow">FOLLOW-UP</span><h3>Priority actions</h3></div>{view !== 'dashboard' && <button className="dev-link-button" onClick={() => setSection('actions')}>All actions <ArrowUpRight size={14} /></button>}</div>
                <DataTable columns={[
                  { key: 'id', label: 'ID' }, { key: 'action', label: 'Action' }, { key: 'owner', label: 'Owner' },
                  { key: 'priority', label: 'Priority', render: row => <span className={statusClass(row.priority)}>{row.priority}</span> },
                  { key: 'status', label: 'Status', render: row => view === 'dashboard'
                    ? <span className={statusClass(row.status)}>{row.status}</span>
                    : <button className="dev-status-button" onClick={() => toggleStatus('actions', row.id, 'status', 'Closed', 'Open')}><span className={statusClass(row.status)}>{row.status}</span></button> }
                ]} rows={actionRows.slice(0, 5)} />
              </section>

              {view === 'dashboard' && <DepartmentQuickLinksDock module="development" activePeriod={periodId} activePeriodObj={periods.find(p => String(p.id) === String(periodId)) || null} periods={periods} currentUser={currentUser} onRefresh={onRefreshAttachments} />}
              {view === 'entry' && <MonthlyAttachmentsDashboardSection module="development" periodId={periodId} periodLabel={periodLabel} periods={periods} currentUser={currentUser} onRefresh={onRefreshAttachments} />}
              {view === 'entry' && <section className="dev-card dev-entry-shortcut"><div><span className="dev-eyebrow">DATA ENTRY</span><h3>Development records</h3><p>Create a project, action, milestone, workstream, risk or meeting from this workspace.</p></div><button className="dev-button dev-button-primary" onClick={() => openNewRecord('action')}><Plus size={15} /> Create record</button></section>}
            </div>
          )}

          {view !== 'dashboard' && section === 'projects' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">REGISTER</span><h3>Institutional projects</h3></div><span className="dev-count">{filteredProjects.length} projects</span></div><DataTable columns={projectColumns} rows={filteredProjects} /></section>}

          {section === 'timeline' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">DELIVERY HISTORY</span><h3>Project timeline</h3></div></div><DataTable columns={[
            { key: 'activity', label: 'Activity' }, { key: 'owner', label: 'Owner' }, { key: 'startFormatted', label: 'Start' }, { key: 'endFormatted', label: 'End' },
            { key: 'days', label: 'Days' }, { key: 'status', label: 'Status', render: row => <span className={statusClass(row.status)}>{row.status}</span> }
          ]} rows={filteredRows(data.timeline, ['activity', 'owner', 'status', 'startFormatted', 'endFormatted'], null)} /></section>}

          {section === 'milestones' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">DELIVERY CHECKPOINTS</span><h3>Project milestones</h3></div></div><DataTable columns={[
            { key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'activity', label: 'Milestone' },
            { key: 'projectName', label: 'Project', render: row => projects.find(project => project.id === row.projectId)?.name || row.projectName || 'General' },
            { key: 'participants', label: 'Participants' }, { key: 'outcome', label: 'Outcome' }, { key: 'source', label: 'Evidence' },
            { key: 'edit', label: '', render: row => <div className="dev-row-actions"><button title="Edit milestone" onClick={() => openEditRecord('milestone', row)}><Pencil size={14} /></button><button className="dev-row-delete" title="Delete milestone" onClick={() => deleteRecord('milestones', row.id, 'milestone')}><Trash2 size={15} /></button></div> }
          ]} rows={filteredRows(data.milestones, ['id', 'activity', 'participants', 'details', 'outcome', 'source', 'date'], null)} /></section>}

          {section === 'features' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">DELIVERY TRACKER</span><h3>Workstreams & features</h3></div></div><DataTable columns={[
            { key: 'id', label: 'ID' }, { key: 'feature', label: 'Workstream' },
            { key: 'projectName', label: 'Project', render: row => projects.find(project => project.id === row.projectId)?.name || row.projectName || 'General' },
            { key: 'status', label: 'Status', render: row => <button className="dev-status-button" onClick={() => toggleStatus('features', row.id, 'status', 'Completed', 'In Development')}><span className={statusClass(row.status)}>{row.status}</span></button> },
            { key: 'responsible', label: 'Responsible' }, { key: 'nextMilestone', label: 'Next milestone' }, { key: 'remarks', label: 'Notes' },
            { key: 'edit', label: '', render: row => <div className="dev-row-actions"><button title="Edit workstream" onClick={() => openEditRecord('feature', row)}><Pencil size={14} /></button><button className="dev-row-delete" title="Delete workstream" onClick={() => deleteRecord('features', row.id, 'workstream')}><Trash2 size={15} /></button></div> }
          ]} rows={filteredRows(data.features, ['id', 'feature', 'responsible', 'nextMilestone', 'remarks', 'acceptance'], 'status')} /></section>}

          {section === 'actions' && <><section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">FOLLOW-UP TRACKER</span><h3>Actions & decisions</h3></div><span className="dev-count">{actionRows.length} items</span></div><DataTable columns={[
            { key: 'id', label: 'ID' }, { key: 'dateRaised', label: 'Raised' }, { key: 'action', label: 'Action / decision' }, { key: 'owner', label: 'Owner' },
            { key: 'projectName', label: 'Project', render: row => projects.find(project => project.id === row.projectId)?.name || row.projectName || 'General' },
            { key: 'priority', label: 'Priority', render: row => <span className={statusClass(row.priority)}>{row.priority}</span> },
            { key: 'status', label: 'Status', render: row => <button className="dev-status-button" onClick={() => toggleStatus('actions', row.id, 'status', 'Closed', 'Open')}><span className={statusClass(row.status)}>{row.status}</span></button> },
            { key: 'evidence', label: 'Evidence' }, { key: 'edit', label: '', render: row => <div className="dev-row-actions"><button title="Edit action" onClick={() => openEditRecord('action', row)}><Pencil size={14} /></button><button className="dev-row-delete" title="Delete action" onClick={() => deleteRecord('actions', row.id, 'action')}><Trash2 size={15} /></button></div> }
          ]} rows={actionRows} /></section>{view === 'entry' && <MonthlyAttachmentsDashboardSection module="development" periodId={periodId} periodLabel={periodLabel} periods={periods} currentUser={currentUser} onRefresh={onRefreshAttachments} />}</>}

          {section === 'risks' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">CONTROL REGISTER</span><h3>Risks, issues & controls</h3></div></div><div className="dev-risk-list">
            {filteredRows(data.risks, ['id', 'risk', 'impact', 'mitigation', 'owner', 'attention', 'status'], 'attention').map(risk => <article key={risk.id} className={`dev-risk-card ${/high/i.test(risk.attention || '') ? 'is-high' : ''}`}>
              <div className="dev-risk-header"><span className="dev-project-id">{risk.id}</span><h4>{risk.risk}</h4><small>{projects.find(project => project.id === risk.projectId)?.name || risk.projectName || 'General'}</small><span className={statusClass(risk.attention)}>{risk.attention} attention</span><button className="dev-row-actions" onClick={() => openEditRecord('risk', risk)} title="Edit risk"><Pencil size={14} /></button><button className="dev-row-delete" onClick={() => deleteRecord('risks', risk.id, 'risk')} title="Delete risk"><Trash2 size={15} /></button></div>
              <div className="dev-risk-details"><div><small>Potential impact</small><p>{risk.impact}</p></div><div><small>Mitigation / control</small><p>{risk.mitigation}</p></div><div><small>Suggested owner</small><p>{risk.owner}</p></div></div>
            </article>)}
            {!filteredRows(data.risks, ['id', 'risk', 'impact', 'mitigation', 'owner', 'attention', 'status'], 'attention').length && <div className="dev-empty-card">No risks match this filter.</div>}
          </div></section>}

          {section === 'meetings' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">MEETING REGISTER</span><h3>Meetings & minutes</h3></div></div><DataTable columns={[
            { key: 'date', label: 'Date' }, { key: 'purpose', label: 'Purpose' }, { key: 'projectName', label: 'Project', render: row => projects.find(project => project.id === row.projectId)?.name || row.projectName || 'General' }, { key: 'rgiParticipants', label: 'Rathinam participants' },
            { key: 'vendorParticipants', label: 'Vendor participants' }, { key: 'discussion', label: 'Discussion' }, { key: 'outcome', label: 'Outcome' }, { key: 'minutesStatus', label: 'Minutes' },
            { key: 'edit', label: '', render: row => <button className="dev-row-actions" title="Edit meeting" onClick={() => openEditRecord('meeting', row)}><Pencil size={14} /></button> }
          ]} rows={filteredRows(data.meetings, ['date', 'purpose', 'rgiParticipants', 'vendorParticipants', 'discussion', 'outcome', 'minutesStatus'], null)} /></section>}

          {section === 'modules' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">INSTITUTIONAL SYSTEMS</span><h3>Portal module inventory</h3></div></div><DataTable columns={[
            { key: 'id', label: 'ID' }, { key: 'module', label: 'Module' }, { key: 'owner', label: 'Owner' },
            { key: 'status', label: 'Status', render: row => <span className={statusClass(row.status)}>{row.status}</span> },
            { key: 'deployment', label: 'Deployment' }, { key: 'lastVerified', label: 'Last verified' }, { key: 'description', label: 'Description' }
          ]} rows={filteredRows(data.portalModules, ['id', 'module', 'owner', 'status', 'deployment', 'description', 'notes'], null)} /></section>}

          {section === 'operations' && <section className="dev-card dev-report-card"><div className="dev-section-heading"><div><span className="dev-eyebrow">CAMPUS SERVICES</span><h3>Department operations</h3></div></div><div className="dev-operations-grid">
            {Object.entries(data.departmentOperations || {}).map(([key, operation]) => <article key={key} className="dev-operation-card">
              <div className="dev-operation-title"><span className="dev-operation-icon"><Activity size={17} /></span><div><h4>{operation.name || titleCase(key)}</h4><small>{operation.lead || 'Department lead not recorded'}</small></div></div>
              <dl>{Object.entries(operation).filter(([field]) => !['name', 'lead', 'status'].includes(field)).map(([field, value]) => <div key={field}><dt>{titleCase(field.replace(/([A-Z])/g, ' $1'))}</dt><dd>{String(value)}</dd></div>)}</dl>
              <span className={statusClass(operation.status)}>{operation.status || 'Not specified'}</span>
            </article>)}
          </div></section>}

          {section === 'project' && selectedProject && <section className={view === 'dashboard' ? 'dev-project-workspace dev-project-workspace-readonly' : 'dev-project-workspace'}>
            <button className="dev-back-button" onClick={() => setSection(view === 'dashboard' ? 'overview' : 'projects')}><ArrowLeft size={15} /> Back to {view === 'dashboard' ? 'dashboard' : 'projects'}</button>
            <div className="dev-project-banner"><div><span className="dev-project-id">{selectedProject.id}</span><h3>{selectedProject.name}</h3><p>{selectedProject.department} · {selectedProject.type}</p></div><span className={statusClass(selectedProject.status)}>{selectedProject.status}</span>{view !== 'dashboard' && <button className="dev-button dev-button-secondary" onClick={() => openEditProject(selectedProject)}><Wrench size={15} /> Edit project</button>}</div>
            <div className="dev-project-tabs">{[['overview', 'Project scope'], ['milestones', 'Milestones'], ['features', 'Workstreams'], ['actions', 'Actions'], ['risks', 'Risks'], ['meetings', 'Meetings'], ['updates', 'Updates log']].map(([id, label]) => <button key={id} className={projectTab === id ? 'active' : ''} onClick={() => setProjectTab(id)}>{label}</button>)}</div>
            {projectTab === 'overview' && <div className="dev-project-details-grid">
              <article className="dev-card"><span className="dev-eyebrow">PROJECT SCOPE</span><h4>What is the project?</h4><p>{selectedProject.summary || 'No project summary recorded.'}</p><small>Owner · {selectedProject.owner || 'Not assigned'}</small></article>
              <article className="dev-card"><span className="dev-eyebrow">DELIVERY</span><h4>Completed to date</h4><p>{selectedProject.doneTillNow || 'No completed work recorded.'}</p><div className="dev-progress-cell"><span>{Number(selectedProject.progress) || 0}%</span><div><i style={{ width: `${Math.min(100, Number(selectedProject.progress) || 0)}%` }} /></div></div></article>
              <article className="dev-card"><span className="dev-eyebrow">NEXT STEP</span><h4>Upcoming milestone</h4><p>{selectedProject.nextStep || 'No next step recorded.'}</p><small>Risk · {selectedProject.risk || 'Not specified'} · Approval · {selectedProject.approval || 'Not specified'}</small></article>
            </div>}
            {projectTab === 'milestones' && <div className="dev-card"><DataTable columns={[{ key: 'date', label: 'Date' }, { key: 'activity', label: 'Milestone' }, { key: 'participants', label: 'Participants' }, { key: 'outcome', label: 'Outcome' }]} rows={filteredRows(data.milestones, ['activity', 'participants', 'details', 'outcome', 'source'], null).filter(item => item.projectId === selectedProject.id)} /></div>}
            {projectTab === 'actions' && <div className="dev-card"><DataTable columns={[{ key: 'id', label: 'ID' }, { key: 'action', label: 'Action' }, { key: 'owner', label: 'Owner' }, { key: 'status', label: 'Status' }, { key: 'evidence', label: 'Evidence' }]} rows={safeArray(data.actions).filter(item => item.projectId === selectedProject.id)} /></div>}
            {projectTab === 'features' && <div className="dev-card"><DataTable columns={[{ key: 'id', label: 'ID' }, { key: 'feature', label: 'Workstream' }, { key: 'status', label: 'Status' }, { key: 'responsible', label: 'Responsible' }, { key: 'nextMilestone', label: 'Next milestone' }]} rows={safeArray(data.features).filter(item => item.projectId === selectedProject.id)} /></div>}
            {projectTab === 'risks' && <div className="dev-card"><DataTable columns={[{ key: 'id', label: 'ID' }, { key: 'risk', label: 'Risk / issue' }, { key: 'impact', label: 'Potential impact' }, { key: 'mitigation', label: 'Mitigation' }, { key: 'owner', label: 'Owner' }, { key: 'attention', label: 'Attention' }]} rows={safeArray(data.risks).filter(item => item.projectId === selectedProject.id)} /></div>}
            {projectTab === 'meetings' && <div className="dev-card"><DataTable columns={[{ key: 'date', label: 'Date' }, { key: 'purpose', label: 'Purpose' }, { key: 'rgiParticipants', label: 'Rathinam participants' }, { key: 'vendorParticipants', label: 'Vendor participants' }, { key: 'outcome', label: 'Outcome' }]} rows={safeArray(data.meetings).filter(item => item.projectId === selectedProject.id)} /></div>}
            {projectTab === 'updates' && <div className="dev-card"><DataTable columns={[{ key: 'date', label: 'Date' }, { key: 'type', label: 'Update type' }, { key: 'completed', label: 'Completed' }, { key: 'nextStep', label: 'Next step' }, { key: 'owner', label: 'Owner' }, { key: 'evidence', label: 'Evidence' }]} rows={safeArray(data.projectUpdates).filter(item => item.projectId === selectedProject.id)} /></div>}
          </section>}
          {section === 'project' && !selectedProject && <section className="dev-card dev-empty-card">Project not found. <button className="dev-link-button" onClick={() => setSection(view === 'dashboard' ? 'overview' : 'projects')}>Return to project register</button></section>}
        </main>
      </div>

      {toast && <div className="dev-toast"><Check size={16} />{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button></div>}

      {dialog === 'record' && <div className="dev-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setDialog(null); }}>
        <form className="dev-modal" onSubmit={saveRecord}>
          <div className="dev-modal-header"><div><span className="dev-eyebrow">{form.id ? `EDIT ${category.toUpperCase()}` : 'NEW REPORT RECORD'}</span><h3>{form.id ? `Update ${category} details` : `Add ${titleCase(category)}`}</h3></div><button type="button" className="dev-icon-button" onClick={() => setDialog(null)}><X size={18} /></button></div>
          {!form.id && <label className="dev-field"><span>Record type</span><select value={category} onChange={event => { setCategory(event.target.value); setForm({}); }}>{CATEGORIES.map(item => <option value={item} key={item}>{titleCase(item)}</option>)}</select></label>}
          <div className="dev-form-grid">
            {FIELDS[category].map(([name, label, type, required, options]) => <label className={`dev-field ${type === 'textarea' ? 'wide' : ''}`} key={name}>
              <span>{label}{required && <b> *</b>}</span>
              {              type === 'textarea' ? <textarea rows={3} required={required} value={form[name] || ''} onChange={event => setForm({ ...form, [name]: event.target.value })} /> :
                type === 'project' ? <select required={required} value={form[name] || ''} onChange={event => setForm({ ...form, [name]: event.target.value })}>
                  <option value="">Select a project</option>
                  <option value="__general__">General — not linked to a project</option>
                  {projects.map(project => <option value={project.id} key={project.id}>{project.name} ({project.id})</option>)}
                </select> :
                type === 'select' ? <select required={required} value={form[name] || options[0]} onChange={event => setForm({ ...form, [name]: event.target.value })}>{options.map(option => <option key={option}>{option}</option>)}</select> :
                  <input type={type} required={required} min={type === 'number' ? 0 : undefined} max={name === 'progress' ? 100 : undefined} value={form[name] ?? ''} onChange={event => setForm({ ...form, [name]: type === 'number' ? event.target.value : event.target.value })} />}
            </label>)}
          </div>
          <div className="dev-modal-footer"><button type="button" className="dev-button dev-button-secondary" onClick={() => setDialog(null)}>Cancel</button><button className="dev-button dev-button-primary" type="submit" disabled={!persistenceReady}><Check size={15} /> Save record</button></div>
        </form>
      </div>}

      {dialog === 'json' && <div className="dev-modal-backdrop"><div className="dev-modal dev-json-modal">
        <div className="dev-modal-header"><div><span className="dev-eyebrow">DATA MANAGEMENT</span><h3>Report JSON console</h3></div><button className="dev-icon-button" onClick={() => setDialog(null)}><X size={18} /></button></div>
        <p className="dev-modal-help">Edit the complete report payload. It must include a <code>projects</code> array.</p>
        <textarea className="dev-json-editor" spellCheck="false" value={rawJson} onChange={event => setRawJson(event.target.value)} />
        <div className="dev-modal-footer"><button className="dev-button dev-button-secondary" onClick={() => { try { setRawJson(JSON.stringify(JSON.parse(rawJson), null, 2)); } catch (error) { setToast(`Invalid JSON: ${error.message}`); } }}>Format JSON</button><button className="dev-button dev-button-secondary" onClick={() => setDialog(null)}>Cancel</button><button className="dev-button dev-button-primary" onClick={saveRawJson} disabled={!persistenceReady}><Check size={15} /> Save JSON</button></div>
      </div></div>}

      {dialog === 'audit' && <div className="dev-modal-backdrop"><div className="dev-modal dev-audit-modal">
        <div className="dev-modal-header"><div><span className="dev-eyebrow">SYSTEM HISTORY</span><h3>Development audit trail</h3></div><button className="dev-icon-button" onClick={() => setDialog(null)}><X size={18} /></button></div>
        <div className="dev-audit-list">{safeArray(data.auditLogs).map((log, index) => <article key={`${log.timestamp}-${index}`}><div><strong>{log.action}</strong><time>{String(log.timestamp || '').replace('T', ' ').slice(0, 16)}</time></div><p>{log.details}</p><small>{log.user || 'Development Operations'}</small></article>)}{!safeArray(data.auditLogs).length && <div className="dev-empty-card">No audit records logged yet.</div>}</div>
        <div className="dev-modal-footer"><button className="dev-button dev-button-secondary" onClick={() => setDialog(null)}>Close</button></div>
      </div></div>}
    </div>
  );
}
