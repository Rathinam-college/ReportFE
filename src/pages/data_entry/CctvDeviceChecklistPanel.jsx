import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Check, X, Calendar, Edit3, Plus, Trash2, Save, RefreshCw,
  Search, SlidersHorizontal, ChevronLeft, ChevronRight, RotateCcw,
  CheckCircle2, AlertTriangle, Server, Fingerprint, ShieldCheck, Lock
} from 'lucide-react';

const CHECKLIST_CONFIG = {
  nvr: {
    key: 'nvr',
    title: 'Network Video Recorder (NVR) Daily Checklist',
    shortLabel: 'NVR Devices',
    Icon: Server,
    hasIp: true,
    hasChannel: true,
    hasDirection: false,
    hasBrand: false,
    deviceColLabel: 'NVR & Location'
  },
  warden: {
    key: 'warden',
    title: 'Warden Biometric Device Daily Checklist',
    shortLabel: 'Warden Biometric',
    Icon: Fingerprint,
    hasIp: false,
    hasChannel: false,
    hasDirection: true,
    hasBrand: false,
    deviceColLabel: 'Location'
  },
  zkteco: {
    key: 'zkteco',
    title: 'ZKTeco & Hikvision Biometric Daily Checklist',
    shortLabel: 'ZKTeco Biometric',
    Icon: ShieldCheck,
    hasIp: true,
    hasChannel: false,
    hasDirection: false,
    hasBrand: true,
    deviceColLabel: 'Location'
  }
};

const formatDisplayDate = (iso) => {
  if (!iso) return '';
  const parts = String(iso).split('-');
  if (parts.length !== 3) return iso;
  return `${Number(parts[2])}/${Number(parts[1])}/${parts[0]}`;
};

export default function CctvDeviceChecklistPanel({
  checklistType = 'nvr',
  editingPeriodId,
  activePeriodObj,
  isClosed = false,
  saveRef = null,
  onSaved = null
}) {
  const cfg = CHECKLIST_CONFIG[checklistType] || CHECKLIST_CONFIG.nvr;
  const HeaderIcon = cfg.Icon;

  const [devices, setDevices] = useState([]);
  const [days, setDays] = useState([]);
  const [summary, setSummary] = useState({
    total_devices: 0,
    working_days: 0,
    recorded_days: 0,
    latest_date: null,
    latest_online: 0,
    latest_offline: 0,
    avg_uptime_pct: 0
  });
  const [loading, setLoading] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [savingDevices, setSavingDevices] = useState(false);
  const [togglingCell, setTogglingCell] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Device Manager toggle & draft
  const [showDeviceManager, setShowDeviceManager] = useState(false);
  const [deviceDrafts, setDeviceDrafts] = useState([]);

  // Day-by-Day Modal State
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [selectedDayDate, setSelectedDayDate] = useState('');
  const [dayFormIsHoliday, setDayFormIsHoliday] = useState(false);
  const [dayFormHolidayLabel, setDayFormHolidayLabel] = useState('HOLIDAY');
  const [dayFormRows, setDayFormRows] = useState([]);
  const [modalSearch, setModalSearch] = useState('');

  const applyPayload = useCallback((data) => {
    const devList = Array.isArray(data?.devices) ? data.devices : [];
    const dayList = Array.isArray(data?.days) ? data.days : [];
    setDevices(devList);
    setDeviceDrafts(devList.map(d => ({ ...d })));
    setDays(dayList);
    setSummary(data?.summary || {
      total_devices: devList.length,
      working_days: 0,
      recorded_days: 0,
      latest_date: null,
      latest_online: 0,
      latest_offline: 0,
      avg_uptime_pct: 0
    });
  }, []);

  const loadChecklist = useCallback(async (pid) => {
    if (!pid) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/cctv/checklist?period_id=${Number(pid)}&checklist_type=${encodeURIComponent(checklistType)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || `Failed to load ${cfg.shortLabel}`);
      applyPayload(data);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || `Could not load ${cfg.shortLabel}` });
    } finally {
      setLoading(false);
    }
  }, [checklistType, cfg.shortLabel, applyPayload]);

  useEffect(() => {
    if (editingPeriodId) {
      setShowDeviceManager(false);
      setDayModalOpen(false);
      loadChecklist(editingPeriodId);
    }
  }, [editingPeriodId, checklistType, loadChecklist]);

  const filteredDevices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(d =>
      String(d.sno || '').toLowerCase().includes(q) ||
      String(d.device_name || '').toLowerCase().includes(q) ||
      String(d.ip_address || '').toLowerCase().includes(q) ||
      String(d.direction || '').toLowerCase().includes(q) ||
      String(d.brand || '').toLowerCase().includes(q)
    );
  }, [devices, searchTerm]);

  const filteredModalRows = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    if (!q) return dayFormRows;
    return dayFormRows.filter(r =>
      String(r.sno || '').toLowerCase().includes(q) ||
      String(r.device_name || '').toLowerCase().includes(q) ||
      String(r.ip_address || '').toLowerCase().includes(q) ||
      String(r.direction || '').toLowerCase().includes(q) ||
      String(r.brand || '').toLowerCase().includes(q)
    );
  }, [dayFormRows, modalSearch]);

  const buildDayFormRows = useCallback((dayObj, devList) => {
    const stMap = dayObj?.statuses || {};
    return (devList || []).map(dev => {
      const rec = stMap[String(dev.id)];
      const curSt = rec?.status && rec.status !== 'PENDING' ? rec.status : 'ONLINE';
      return {
        device_id: dev.id,
        sno: dev.sno,
        device_name: dev.device_name,
        ip_address: dev.ip_address,
        channel_count: dev.channel_count,
        direction: dev.direction,
        brand: dev.brand,
        status: curSt,
        remark: rec?.remark || ''
      };
    });
  }, []);

  const openDayEntryModal = useCallback((targetDate = null) => {
    if (days.length === 0) return;
    const firstWorking = days.find(d => !d.is_holiday)?.date || days[0]?.date;
    const chosenDate = targetDate || selectedDayDate || firstWorking;
    const dayObj = days.find(d => d.date === chosenDate) || days[0];
    if (!dayObj) return;

    setSelectedDayDate(dayObj.date);
    setDayFormIsHoliday(!!dayObj.is_holiday);
    setDayFormHolidayLabel(dayObj.holiday_label || 'HOLIDAY');
    setDayFormRows(buildDayFormRows(dayObj, devices));
    setModalSearch('');
    setDayModalOpen(true);
  }, [days, selectedDayDate, devices, buildDayFormRows]);

  const handleSaveDayEntry = async ({ moveNext = false, clearDay = false } = {}) => {
    if (!editingPeriodId || !selectedDayDate || isClosed) return;
    setSavingDay(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/cctv/checklist/daily-entry/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          checklist_type: checklistType,
          entry_date: selectedDayDate,
          is_holiday: clearDay ? false : dayFormIsHoliday,
          holiday_label: dayFormHolidayLabel || 'HOLIDAY',
          clear_day: clearDay,
          entries: dayFormRows.map(r => ({
            device_id: r.device_id,
            status: r.status || 'ONLINE',
            remark: String(r.remark || '').trim()
          }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to save daily checklist');
      applyPayload(data);
      setStatusMsg({
        type: 'success',
        text: clearDay
          ? `Cleared ${cfg.shortLabel} entries for ${formatDisplayDate(selectedDayDate)}.`
          : `Saved ${cfg.shortLabel} daily status for ${formatDisplayDate(selectedDayDate)}.`
      });
      onSaved?.();

      if (moveNext && Array.isArray(data.days)) {
        const curIdx = data.days.findIndex(d => d.date === selectedDayDate);
        if (curIdx >= 0 && curIdx + 1 < data.days.length) {
          const nxt = data.days[curIdx + 1];
          setSelectedDayDate(nxt.date);
          setDayFormIsHoliday(!!nxt.is_holiday);
          setDayFormHolidayLabel(nxt.holiday_label || 'HOLIDAY');
          setDayFormRows(buildDayFormRows(nxt, data.devices || devices));
          return;
        }
      }
      setDayModalOpen(false);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not save daily entry' });
    } finally {
      setSavingDay(false);
    }
  };

  const handleQuickToggle = async (devId, entryDate, curStatus, curRemark = '') => {
    if (!editingPeriodId || isClosed) return;
    const nextStatus = curStatus === 'ONLINE' ? 'OFFLINE' : 'ONLINE';
    const cellKey = `${devId}::${entryDate}`;
    setTogglingCell(cellKey);
    try {
      const res = await fetch('/api/cctv/checklist/quick-toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          checklist_type: checklistType,
          device_id: devId,
          entry_date: entryDate,
          status: nextStatus,
          remark: curRemark || ''
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Toggle failed');
      applyPayload(data);
      onSaved?.();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not update cell status' });
    } finally {
      setTogglingCell(null);
    }
  };

  const handleSaveDevices = useCallback(async () => {
    if (!editingPeriodId || isClosed) return;
    setSavingDevices(true);
    setStatusMsg(null);
    try {
      const payloadDevs = deviceDrafts
        .filter(d => String(d.device_name || '').trim() !== '')
        .map((d, idx) => ({
          id: d.id || null,
          sno: String(d.sno || '').trim() || String(idx + 1),
          device_name: String(d.device_name || '').trim(),
          ip_address: String(d.ip_address || '').trim(),
          channel_count: Math.max(0, Number(d.channel_count || 0)),
          direction: String(d.direction || '').trim(),
          brand: String(d.brand || '').trim()
        }));

      const res = await fetch('/api/cctv/checklist/devices/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          checklist_type: checklistType,
          devices: payloadDevs
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to save device list');
      applyPayload(data);
      setShowDeviceManager(false);
      setStatusMsg({ type: 'success', text: data.message || `Saved ${cfg.shortLabel} master list.` });
      onSaved?.();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not save device list' });
    } finally {
      setSavingDevices(false);
    }
  }, [editingPeriodId, isClosed, deviceDrafts, checklistType, applyPayload, cfg.shortLabel, onSaved]);

  useEffect(() => {
    if (saveRef) {
      saveRef.current = async () => {
        if (showDeviceManager) {
          await handleSaveDevices();
        } else {
          openDayEntryModal();
        }
      };
    }
  }, [saveRef, showDeviceManager, handleSaveDevices, openDayEntryModal]);

  const modalTotals = useMemo(() => {
    const on = dayFormRows.filter(r => r.status === 'ONLINE').length;
    const off = dayFormRows.filter(r => r.status === 'OFFLINE').length;
    const na = dayFormRows.filter(r => r.status === 'NA').length;
    const eff = on + off;
    const pct = eff > 0 ? ((on / eff) * 100).toFixed(1) : '100.0';
    return { total: dayFormRows.length, on, off, na, pct };
  }, [dayFormRows]);

  const handleAddDeviceRow = () => {
    if (isClosed) return;
    setDeviceDrafts(prev => [
      ...prev,
      {
        id: null,
        sno: String(prev.length + 1),
        device_name: '',
        ip_address: '',
        channel_count: cfg.hasChannel ? 32 : 0,
        direction: cfg.hasDirection ? 'IN' : '',
        brand: cfg.hasBrand ? 'ZKTECO' : ''
      }
    ]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Navy Header Action Strip */}
      <div style={{
        backgroundColor: '#14245C',
        color: '#ffffff',
        borderRadius: '14px',
        padding: '14px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <HeaderIcon size={20} color="#F5A524" />
          <div>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800' }}>
              {cfg.title} — {activePeriodObj?.period_label || 'Month'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#cbd5e1' }}>
              {summary.total_devices} devices · {summary.recorded_days}/{summary.working_days} working days recorded · Avg Uptime: {summary.avg_uptime_pct}%
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {!isClosed && days.length > 0 && (
            <button
              type="button"
              onClick={() => openDayEntryModal()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(245, 165, 36, 0.85)',
                backgroundColor: '#F5A524',
                color: '#14245C',
                fontSize: '12.5px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <Edit3 size={14} />
              <span>Day-by-Day Entry Modal</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDeviceManager(s => !s)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: showDeviceManager ? '#2F4BB8' : 'rgba(255,255,255,0.1)',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <SlidersHorizontal size={14} />
            <span>{showDeviceManager ? 'Hide Device List' : `Manage Devices (${devices.length})`}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div style={{
          padding: '10px 16px',
          borderRadius: '10px',
          fontSize: '12.5px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: statusMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: statusMsg.type === 'success' ? '#166534' : '#991b1b',
          border: `1.5px solid ${statusMsg.type === 'success' ? '#86efac' : '#fca5a5'}`
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Collapsible Manage Devices Panel */}
      {showDeviceManager && (
        <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1.5px solid #C7D2FE', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', backgroundColor: '#EEF2FF', borderBottom: '1px solid #C7D2FE', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
                Manage {cfg.shortLabel} Master Roster ({deviceDrafts.length})
              </h4>
              <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#475569' }}>
                Add, edit, or remove {cfg.shortLabel} items for {activePeriodObj?.period_label || 'this month'}.
              </p>
            </div>
            {!isClosed && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleAddDeviceRow}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    border: '1px solid #14245C',
                    backgroundColor: '#ffffff',
                    color: '#14245C',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={13} />
                  <span>Add Device</span>
                </button>
                <button
                  type="button"
                  disabled={savingDevices}
                  onClick={handleSaveDevices}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#047857',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: savingDevices ? 'wait' : 'pointer'
                  }}
                >
                  {savingDevices ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                  <span>{savingDevices ? 'Saving...' : 'Save Device List'}</span>
                </button>
              </div>
            )}
          </div>

          <div style={{ overflowX: 'auto', maxHeight: '340px', overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff', position: 'sticky', top: 0, zIndex: 2 }}>
                  <th style={{ padding: '8px', width: '70px', textAlign: 'center' }}>S.No</th>
                  {cfg.hasIp && checklistType === 'nvr' && <th style={{ padding: '8px', width: '150px', textAlign: 'left' }}>IP Address</th>}
                  {cfg.hasChannel && <th style={{ padding: '8px', width: '80px', textAlign: 'center' }}>Channel</th>}
                  <th style={{ padding: '8px', textAlign: 'left', minWidth: '220px' }}>{cfg.deviceColLabel}</th>
                  {cfg.hasDirection && <th style={{ padding: '8px', width: '120px', textAlign: 'center' }}>Direction</th>}
                  {cfg.hasIp && checklistType === 'zkteco' && <th style={{ padding: '8px', width: '170px', textAlign: 'left' }}>IP / Direction</th>}
                  {cfg.hasBrand && <th style={{ padding: '8px', width: '130px', textAlign: 'left' }}>Brand</th>}
                  {!isClosed && <th style={{ padding: '8px', width: '50px', textAlign: 'center' }}>Del</th>}
                </tr>
              </thead>
              <tbody>
                {deviceDrafts.map((dev, idx) => (
                  <tr key={dev.id || `draft-${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '5px 6px' }}>
                      <input
                        type="text"
                        disabled={isClosed}
                        value={dev.sno || ''}
                        onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, sno: e.target.value } : r))}
                        style={{ width: '100%', textAlign: 'center', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                      />
                    </td>
                    {cfg.hasIp && checklistType === 'nvr' && (
                      <td style={{ padding: '5px 6px' }}>
                        <input
                          type="text"
                          disabled={isClosed}
                          value={dev.ip_address || ''}
                          onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, ip_address: e.target.value } : r))}
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontFamily: 'monospace', boxSizing: 'border-box' }}
                        />
                      </td>
                    )}
                    {cfg.hasChannel && (
                      <td style={{ padding: '5px 6px' }}>
                        <input
                          type="number"
                          min="0"
                          disabled={isClosed}
                          value={dev.channel_count ?? 0}
                          onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, channel_count: Number(e.target.value || 0) } : r))}
                          style={{ width: '100%', textAlign: 'center', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                        />
                      </td>
                    )}
                    <td style={{ padding: '5px 6px' }}>
                      <input
                        type="text"
                        disabled={isClosed}
                        value={dev.device_name || ''}
                        placeholder="Device name / location..."
                        onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, device_name: e.target.value } : r))}
                        style={{ width: '100%', padding: '4px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                      />
                    </td>
                    {cfg.hasDirection && (
                      <td style={{ padding: '5px 6px' }}>
                        <input
                          type="text"
                          disabled={isClosed}
                          value={dev.direction || ''}
                          onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, direction: e.target.value } : r))}
                          style={{ width: '100%', textAlign: 'center', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                        />
                      </td>
                    )}
                    {cfg.hasIp && checklistType === 'zkteco' && (
                      <td style={{ padding: '5px 6px' }}>
                        <input
                          type="text"
                          disabled={isClosed}
                          value={dev.ip_address || ''}
                          onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, ip_address: e.target.value, direction: e.target.value } : r))}
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontFamily: 'monospace', boxSizing: 'border-box' }}
                        />
                      </td>
                    )}
                    {cfg.hasBrand && (
                      <td style={{ padding: '5px 6px' }}>
                        <input
                          type="text"
                          disabled={isClosed}
                          value={dev.brand || ''}
                          onChange={(e) => setDeviceDrafts(p => p.map((r, i) => i === idx ? { ...r, brand: e.target.value } : r))}
                          style={{ width: '100%', padding: '4px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontWeight: '700', boxSizing: 'border-box' }}
                        />
                      </td>
                    )}
                    {!isClosed && (
                      <td style={{ padding: '5px 6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setDeviceDrafts(p => p.filter((_, i) => i !== idx))}
                          style={{ color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Search + Summary Bar */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #E1E6F2',
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px', maxWidth: '360px' }}>
          <Search size={15} color="#64748B" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={`Filter ${cfg.shortLabel} by location, IP, S.No...`}
            style={{
              width: '100%',
              padding: '7px 10px 7px 32px',
              borderRadius: '9px',
              border: '1px solid #CBD5E1',
              fontSize: '12.5px',
              fontWeight: '600',
              boxSizing: 'border-box'
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#EEF2FF', color: '#14245C', fontSize: '11.5px', fontWeight: '800' }}>
            Total: {summary.total_devices}
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '11.5px', fontWeight: '800' }}>
            Latest Online: {summary.latest_online}
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: summary.latest_offline > 0 ? '#FEE2E2' : '#F1F5F9', color: summary.latest_offline > 0 ? '#B91C1C' : '#475569', fontSize: '11.5px', fontWeight: '800' }}>
            Latest Offline: {summary.latest_offline}
          </span>
          <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#FFF8EB', color: '#92400E', border: '1px solid #FDE68A', fontSize: '11.5px', fontWeight: '800' }}>
            Uptime: {summary.avg_uptime_pct}%
          </span>
          {!isClosed && (
            <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>
              Tip: Click any cell to toggle ✓/✕, or click a date column for Day Modal
            </span>
          )}
          {isClosed && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '9999px', backgroundColor: '#FEE2E2', color: '#991B1B', fontSize: '11px', fontWeight: '800' }}>
              <Lock size={11} /> Locked
            </span>
          )}
        </div>
      </div>

      {/* Main Excel-Style Daily Checklist Grid */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #CBD5E1', overflow: 'hidden', boxShadow: '0 2px 10px rgba(20, 36, 92, 0.04)' }}>
        {loading ? (
          <div style={{ padding: '36px', textAlign: 'center', color: '#64748B', fontWeight: '700', fontSize: '13px' }}>
            Loading {cfg.shortLabel} daily checklist...
          </div>
        ) : (
          <div style={{ overflowX: 'auto', maxHeight: '640px', overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 15 }}>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                  <th style={{ padding: '8px 6px', border: '1px solid #2F4BB8', textAlign: 'center', minWidth: '46px', position: 'sticky', left: 0, zIndex: 20, backgroundColor: '#14245C' }}>
                    SNO
                  </th>
                  {cfg.hasIp && checklistType === 'nvr' && (
                    <th style={{ padding: '8px 8px', border: '1px solid #2F4BB8', textAlign: 'left', minWidth: '112px' }}>
                      IP ADDRESS
                    </th>
                  )}
                  {cfg.hasChannel && (
                    <th style={{ padding: '8px 6px', border: '1px solid #2F4BB8', textAlign: 'center', minWidth: '52px' }}>
                      CH
                    </th>
                  )}
                  <th style={{ padding: '8px 10px', border: '1px solid #2F4BB8', textAlign: 'left', minWidth: '215px', position: 'sticky', left: '46px', zIndex: 19, backgroundColor: '#14245C', boxShadow: '2px 0 6px rgba(0,0,0,0.12)' }}>
                    {cfg.deviceColLabel.toUpperCase()}
                  </th>
                  {cfg.hasDirection && (
                    <th style={{ padding: '8px 8px', border: '1px solid #2F4BB8', textAlign: 'center', minWidth: '82px' }}>
                      DIRECTION
                    </th>
                  )}
                  {cfg.hasIp && checklistType === 'zkteco' && (
                    <th style={{ padding: '8px 8px', border: '1px solid #2F4BB8', textAlign: 'left', minWidth: '126px' }}>
                      DIRECTION
                    </th>
                  )}
                  {cfg.hasBrand && (
                    <th style={{ padding: '8px 8px', border: '1px solid #2F4BB8', textAlign: 'center', minWidth: '86px' }}>
                      BRAND
                    </th>
                  )}

                  {days.map((d) => {
                    const isHol = d.is_holiday;
                    return (
                      <th
                        key={d.date}
                        onClick={!isClosed ? () => openDayEntryModal(d.date) : undefined}
                        title={isClosed ? d.date : `Open Day Entry Modal for ${formatDisplayDate(d.date)}`}
                        style={{
                          padding: '5px 4px',
                          border: '1px solid #2F4BB8',
                          textAlign: 'center',
                          minWidth: '34px',
                          cursor: isClosed ? 'default' : 'pointer',
                          backgroundColor: isHol ? '#0F6B3A' : (d.offline_count > 0 ? '#9A3412' : '#14245C'),
                          color: '#ffffff'
                        }}
                      >
                        <div style={{ fontSize: '11px', fontWeight: '900' }}>{d.day_num}</div>
                        <div style={{ fontSize: '9px', fontWeight: '700', opacity: 0.85 }}>{isHol ? 'SUN/H' : d.weekday}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredDevices.length === 0 ? (
                  <tr>
                    <td colSpan={6 + days.length} style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontWeight: '700' }}>
                      No {cfg.shortLabel} rows match your search.
                    </td>
                  </tr>
                ) : filteredDevices.map((dev, idx) => {
                  const rowBg = idx % 2 === 0 ? '#ffffff' : '#F8FAFC';
                  return (
                    <tr key={dev.id || idx} style={{ backgroundColor: rowBg, borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '6px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '800', color: '#334155', position: 'sticky', left: 0, zIndex: 5, backgroundColor: rowBg }}>
                        {dev.sno}
                      </td>
                      {cfg.hasIp && checklistType === 'nvr' && (
                        <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', fontFamily: 'monospace', fontSize: '11px', color: '#0F172A', whiteSpace: 'nowrap' }}>
                          {dev.ip_address}
                        </td>
                      )}
                      {cfg.hasChannel && (
                        <td style={{ padding: '6px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '700', color: '#14245C' }}>
                          {dev.channel_count}
                        </td>
                      )}
                      <td style={{ padding: '6px 10px', border: '1px solid #CBD5E1', fontWeight: '800', color: '#14245C', position: 'sticky', left: '46px', zIndex: 4, backgroundColor: rowBg, boxShadow: '2px 0 5px rgba(0,0,0,0.04)', whiteSpace: 'nowrap' }}>
                        {dev.device_name}
                      </td>
                      {cfg.hasDirection && (
                        <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '700', color: dev.direction === 'IN' ? '#0F6B3A' : (dev.direction === 'OUT' ? '#1D4ED8' : '#7C3AED') }}>
                          {dev.direction}
                        </td>
                      )}
                      {cfg.hasIp && checklistType === 'zkteco' && (
                        <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', fontFamily: 'monospace', fontSize: '11px', color: '#0F172A', whiteSpace: 'nowrap' }}>
                          {dev.ip_address || dev.direction}
                        </td>
                      )}
                      {cfg.hasBrand && (
                        <td style={{ padding: '6px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '800', fontSize: '10.5px', color: dev.brand === 'HIKVISION' ? '#9A3412' : '#14245C' }}>
                          {dev.brand}
                        </td>
                      )}

                      {days.map((d) => {
                        if (d.is_holiday) {
                          return (
                            <td
                              key={`${dev.id}-${d.date}`}
                              title={`${formatDisplayDate(d.date)} · ${d.holiday_label}`}
                              onClick={!isClosed ? () => openDayEntryModal(d.date) : undefined}
                              style={{
                                padding: '4px 2px',
                                border: '1px solid #A7F3D0',
                                backgroundColor: '#C5E0B4',
                                textAlign: 'center',
                                fontSize: '8.5px',
                                fontWeight: '800',
                                color: '#14532D',
                                cursor: isClosed ? 'default' : 'pointer'
                              }}
                            >
                              {idx === 0 ? 'SUN' : ''}
                            </td>
                          );
                        }

                        const entry = d.statuses?.[String(dev.id)] || { status: 'PENDING', remark: '' };
                        const st = entry.status || 'PENDING';
                        const isToggling = togglingCell === `${dev.id}::${d.date}`;
                        let bg = '#F8FAFC';
                        let fg = '#94A3B8';
                        let symbol = '·';
                        if (st === 'ONLINE') {
                          bg = '#ECFDF5';
                          fg = '#15803D';
                          symbol = '✓';
                        } else if (st === 'OFFLINE') {
                          bg = '#FEE2E2';
                          fg = '#B91C1C';
                          symbol = '✕';
                        } else if (st === 'NA') {
                          bg = '#F1F5F9';
                          fg = '#64748B';
                          symbol = '—';
                        }

                        return (
                          <td
                            key={`${dev.id}-${d.date}`}
                            onClick={!isClosed ? () => handleQuickToggle(dev.id, d.date, st, entry.remark) : undefined}
                            title={`${dev.device_name} · ${formatDisplayDate(d.date)}: ${st}${entry.remark ? ` (${entry.remark})` : ''}${!isClosed ? ' — Click to toggle' : ''}`}
                            style={{
                              padding: '4px 2px',
                              border: '1px solid #CBD5E1',
                              backgroundColor: bg,
                              color: fg,
                              textAlign: 'center',
                              fontWeight: '900',
                              fontSize: st === 'PENDING' ? '14px' : '12.5px',
                              cursor: isClosed ? 'default' : (isToggling ? 'wait' : 'pointer'),
                              position: 'relative',
                              userSelect: 'none'
                            }}
                          >
                            {symbol}
                            {entry.remark && (
                              <span style={{
                                position: 'absolute',
                                top: '2px',
                                right: '2px',
                                width: '5px',
                                height: '5px',
                                borderRadius: '50%',
                                backgroundColor: '#EA580C'
                              }} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Day-by-Day Daily Checklist Modal */}
      {dayModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(3px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => setDayModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '940px',
              maxHeight: '92vh',
              backgroundColor: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #CBD5E1',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div style={{
              backgroundColor: '#14245C',
              color: '#FFFFFF',
              padding: '14px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <HeaderIcon size={20} color="#F5A524" />
                <div>
                  <div style={{ fontSize: '15px', fontWeight: '800' }}>
                    {cfg.shortLabel} — Day-by-Day Entry
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#CBD5E1' }}>
                    {activePeriodObj?.period_label || ''} · {formatDisplayDate(selectedDayDate)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    const idx = days.findIndex(d => d.date === selectedDayDate);
                    if (idx > 0) openDayEntryModal(days[idx - 1].date);
                  }}
                  disabled={days.findIndex(d => d.date === selectedDayDate) <= 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.25)',
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  <ChevronLeft size={14} />
                  <span>Prev</span>
                </button>

                <select
                  value={selectedDayDate}
                  onChange={(e) => openDayEntryModal(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(245, 165, 36, 0.7)',
                    backgroundColor: '#0F1B44',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {days.map(d => (
                    <option key={d.date} value={d.date}>
                      {formatDisplayDate(d.date)} ({d.weekday}) {d.is_holiday ? `— ${d.holiday_label}` : `— ${d.online_count}/${devices.length} ✓`}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const idx = days.findIndex(d => d.date === selectedDayDate);
                    if (idx >= 0 && idx + 1 < days.length) openDayEntryModal(days[idx + 1].date);
                  }}
                  disabled={(() => {
                    const idx = days.findIndex(d => d.date === selectedDayDate);
                    return idx < 0 || idx + 1 >= days.length;
                  })()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.25)',
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setDayModalOpen(false)}
                  aria-label="Close modal"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    border: 'none',
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: '10px 14px',
                borderRadius: '12px',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E1E6F2'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Calendar size={15} color="#14245C" />
                  <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Day Type:</span>
                  {[
                    { isHol: false, label: 'Working Day' },
                    { isHol: true, label: 'Sunday / Holiday' }
                  ].map(opt => {
                    const active = dayFormIsHoliday === opt.isHol;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDayFormIsHoliday(opt.isHol)}
                        style={{
                          padding: '5px 11px',
                          borderRadius: '7px',
                          border: 'none',
                          backgroundColor: active ? (opt.isHol ? '#8A4A00' : '#0F6B3A') : '#E2E8F0',
                          color: active ? '#ffffff' : '#475569',
                          fontSize: '11.5px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  {dayFormIsHoliday && (
                    <input
                      type="text"
                      value={dayFormHolidayLabel}
                      onChange={(e) => setDayFormHolidayLabel(e.target.value)}
                      placeholder="SUNDAY / HOLIDAY"
                      style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: '700', width: '160px' }}
                    />
                  )}
                </div>

                {!dayFormIsHoliday && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                    <span style={{ padding: '3px 9px', borderRadius: '9999px', backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '11.5px', fontWeight: '800' }}>
                      Online: {modalTotals.on}
                    </span>
                    <span style={{ padding: '3px 9px', borderRadius: '9999px', backgroundColor: modalTotals.off > 0 ? '#FEE2E2' : '#F1F5F9', color: modalTotals.off > 0 ? '#B91C1C' : '#475569', fontSize: '11.5px', fontWeight: '800' }}>
                      Offline: {modalTotals.off}
                    </span>
                    <span style={{ padding: '3px 9px', borderRadius: '9999px', backgroundColor: '#EEF2FF', color: '#14245C', fontSize: '11.5px', fontWeight: '800' }}>
                      {modalTotals.pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setDayFormRows(p => p.map(r => ({ ...r, status: 'ONLINE' })))}
                      style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #86EFAC', backgroundColor: '#F0FDF4', color: '#15803D', fontSize: '11px', fontWeight: '800', cursor: 'pointer' }}
                    >
                      All Online (✓)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayFormRows(p => p.map(r => ({ ...r, status: 'OFFLINE' })))}
                      style={{ padding: '5px 10px', borderRadius: '7px', border: '1px solid #FCA5A5', backgroundColor: '#FEF2F2', color: '#B91C1C', fontSize: '11px', fontWeight: '800', cursor: 'pointer' }}
                    >
                      All Offline (✕)
                    </button>
                  </div>
                )}
              </div>

              {dayFormIsHoliday ? (
                <div style={{ padding: '30px 20px', borderRadius: '14px', backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', textAlign: 'center', color: '#065F46' }}>
                  <div style={{ fontSize: '15px', fontWeight: '800', marginBottom: '4px' }}>
                    Marked as Holiday / Non-Working Day ({dayFormHolidayLabel || 'HOLIDAY'})
                  </div>
                  <div style={{ fontSize: '12px' }}>
                    Switch to &quot;Working Day&quot; above if you want to record checklist statuses on this date.
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} color="#64748B" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      value={modalSearch}
                      onChange={(e) => setModalSearch(e.target.value)}
                      placeholder="Filter devices in modal..."
                      style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ overflowX: 'auto', border: '1px solid #E1E6F2', borderRadius: '12px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '640px' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                          <th style={{ padding: '9px 8px', width: '52px', textAlign: 'center' }}>S.No</th>
                          <th style={{ padding: '9px 10px', textAlign: 'left' }}>{cfg.deviceColLabel}</th>
                          <th style={{ padding: '9px 10px', width: '195px', textAlign: 'center' }}>Status</th>
                          <th style={{ padding: '9px 10px', textAlign: 'left' }}>Remark / Issue Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredModalRows.map((row) => (
                          <tr key={row.device_id} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: row.status === 'OFFLINE' ? '#FFF7ED' : '#FFFFFF' }}>
                            <td style={{ padding: '7px 8px', textAlign: 'center', fontWeight: '800', color: '#475569' }}>{row.sno}</td>
                            <td style={{ padding: '7px 10px' }}>
                              <div style={{ fontWeight: '800', color: '#14245C' }}>{row.device_name}</div>
                              <div style={{ fontSize: '10.5px', color: '#64748B', fontFamily: cfg.hasIp ? 'monospace' : 'inherit' }}>
                                {[row.ip_address, row.channel_count ? `${row.channel_count} CH` : '', row.direction && !cfg.hasIp ? row.direction : '', row.brand].filter(Boolean).join(' · ')}
                              </div>
                            </td>
                            <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', gap: '4px' }}>
                                {[
                                  { val: 'ONLINE', label: '✓ Online', activeBg: '#15803D' },
                                  { val: 'OFFLINE', label: '✕ Offline', activeBg: '#B91C1C' },
                                  { val: 'NA', label: 'N/A', activeBg: '#475569' }
                                ].map(opt => {
                                  const active = row.status === opt.val;
                                  return (
                                    <button
                                      key={opt.val}
                                      type="button"
                                      onClick={() => setDayFormRows(p => p.map(r => r.device_id === row.device_id ? { ...r, status: opt.val } : r))}
                                      style={{
                                        padding: '4px 8px',
                                        borderRadius: '6px',
                                        border: `1px solid ${active ? opt.activeBg : '#CBD5E1'}`,
                                        backgroundColor: active ? opt.activeBg : '#ffffff',
                                        color: active ? '#ffffff' : '#475569',
                                        fontSize: '11px',
                                        fontWeight: '800',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td style={{ padding: '7px 10px' }}>
                              <input
                                type="text"
                                value={row.remark || ''}
                                placeholder="Optional issue note..."
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setDayFormRows(p => p.map(r => r.device_id === row.device_id ? { ...r, remark: v } : r));
                                }}
                                style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '12px 20px',
              backgroundColor: '#F8FAFC',
              borderTop: '1px solid #E1E6F2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <button
                type="button"
                disabled={savingDay}
                onClick={() => handleSaveDayEntry({ clearDay: true })}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  color: '#475569',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={13} />
                <span>Clear Day Entries</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setDayModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#334155',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={() => handleSaveDayEntry({ moveNext: true })}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid #14245C',
                    backgroundColor: '#EEF2FF',
                    color: '#14245C',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: savingDay ? 'wait' : 'pointer'
                  }}
                >
                  {savingDay ? 'Saving...' : 'Update & Next Day →'}
                </button>
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={() => handleSaveDayEntry({ moveNext: false })}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#047857',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: savingDay ? 'wait' : 'pointer'
                  }}
                >
                  <Check size={14} />
                  <span>{savingDay ? 'Saving...' : 'Update Day Status'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
