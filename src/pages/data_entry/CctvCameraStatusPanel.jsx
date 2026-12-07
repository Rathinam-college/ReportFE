import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Camera, Plus, Trash2, Save, RefreshCw, AlertTriangle, CheckCircle2, Calendar, Lock, Edit3, ChevronLeft, ChevronRight, X, RotateCcw, SlidersHorizontal
} from 'lucide-react';

const formatDisplayDate = (iso) => {
  if (!iso) return '';
  const parts = String(iso).split('-');
  if (parts.length !== 3) return iso;
  return `${Number(parts[1])}/${Number(parts[2])}/${parts[0]}`;
};

const getWeekdayLabel = (iso) => {
  if (!iso) return '';
  const dt = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', { weekday: 'short' });
};

const calcDaysOffline = (fromStr, backStr) => {
  if (!fromStr || !backStr) return null;
  const d1 = new Date(`${fromStr}T00:00:00`);
  const d2 = new Date(`${backStr}T00:00:00`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null;
  const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : 0;
};

export default function CctvCameraStatusPanel({
  editingPeriodId,
  activePeriodObj,
  isClosed = false,
  saveRef = null,
  onSaved = null
}) {
  const [locations, setLocations] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [dailyOverrides, setDailyOverrides] = useState([]);
  const [periodBounds, setPeriodBounds] = useState({ start_date: null, end_date: null });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [showSetupPanel, setShowSetupPanel] = useState(false);

  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayLabel, setNewHolidayLabel] = useState('HOLIDAY');

  // Day-by-Day Camera Status Entry Modal state
  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [selectedDayDate, setSelectedDayDate] = useState('');
  const [dayFormIsHoliday, setDayFormIsHoliday] = useState(false);
  const [dayFormHolidayLabel, setDayFormHolidayLabel] = useState('HOLIDAY');
  const [dayFormRows, setDayFormRows] = useState([]);

  const loadCameraStatus = useCallback(async (pid) => {
    if (!pid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/cctv/camera-status?period_id=${Number(pid)}`);
      if (!res.ok) throw new Error('Failed to load CCTV Camera Status');
      const data = await res.json();
      setLocations(Array.isArray(data.locations) ? data.locations : []);
      setIncidents(Array.isArray(data.incidents) ? data.incidents : []);
      setHolidays(Array.isArray(data.holidays) ? data.holidays : []);
      setDailyOverrides(Array.isArray(data.daily_overrides) ? data.daily_overrides : []);
      setPeriodBounds({
        start_date: data.period?.start_date || null,
        end_date: data.period?.end_date || null
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load Camera Status' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (editingPeriodId) {
      loadCameraStatus(editingPeriodId);
    }
  }, [editingPeriodId, loadCameraStatus]);

  const dailyMatrix = useMemo(() => {
    const startStr = periodBounds.start_date || activePeriodObj?.start_date;
    const endStr = periodBounds.end_date || activePeriodObj?.end_date;
    if (!startStr || !endStr) return [];
    const startDt = new Date(`${String(startStr).slice(0, 10)}T00:00:00`);
    const endDt = new Date(`${String(endStr).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) return [];

    const holMap = {};
    holidays.forEach((h) => {
      if (h.holiday_date) holMap[h.holiday_date] = h.label || 'HOLIDAY';
    });

    const ovMap = {};
    dailyOverrides.forEach((ov) => {
      if (!ov.override_date || !ov.location_name) return;
      const key = `${String(ov.override_date).slice(0, 10)}::${String(ov.location_name).trim().toLowerCase()}`;
      ovMap[key] = ov;
    });

    const rows = [];
    const cur = new Date(startDt);
    while (cur <= endDt) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      const dStr = `${y}-${m}-${d}`;
      const isSunday = cur.getDay() === 0;
      const rawHol = holMap[dStr];
      const holidayLabel = (rawHol && String(rawHol).trim().toUpperCase() === 'WORKING')
        ? null
        : (rawHol || (isSunday ? 'SUNDAY' : null));

      if (holidayLabel) {
        rows.push({
          date: dStr,
          is_holiday: true,
          holiday_label: holidayLabel,
          locations: [],
          total_status: null,
          incidents: [],
          daily_remarks: [],
          has_daily_override: false
        });
      } else {
        const dayIncidents = incidents.filter((inc) => {
          if (!inc.offline_from || !inc.location_name) return false;
          const fromStr = String(inc.offline_from).slice(0, 10);
          const backStr = inc.online_back_date ? String(inc.online_back_date).slice(0, 10) : '';
          return fromStr <= dStr && (!backStr || dStr < backStr);
        });

        let totAll = 0;
        let onAll = 0;
        let offAll = 0;
        let hasDailyOverride = false;
        const dayRemarks = [];
        const dayLocs = locations.map((loc) => {
          const locKey = String(loc.location_name || '').trim().toLowerCase();
          const ov = ovMap[`${dStr}::${locKey}`];
          if (ov) hasDailyOverride = true;
          const tCam = (ov && ov.total_cameras !== null && ov.total_cameras !== undefined)
            ? Number(ov.total_cameras)
            : Number(loc.total_cameras || 0);
          const incOff = dayIncidents
            .filter((inc) => String(inc.location_name || '').trim().toLowerCase() === locKey)
            .reduce((acc, inc) => acc + Number(inc.offline_count || 0), 0);
          const hasExplicitOff = ov && ov.offline_cameras !== null && ov.offline_cameras !== undefined;
          const offCnt = hasExplicitOff
            ? Math.min(tCam, Math.max(0, Number(ov.offline_cameras)))
            : Math.min(tCam, Number(loc.base_offline || 0) + incOff);
          const onCnt = Math.max(0, tCam - offCnt);
          const remTxt = String(ov?.remark || '').trim();
          if (remTxt) {
            dayRemarks.push(`${loc.location_name}: ${remTxt}`);
          }
          totAll += tCam;
          onAll += onCnt;
          offAll += offCnt;
          return {
            location_name: loc.location_name,
            total: tCam,
            online: onCnt,
            offline: offCnt,
            remark: remTxt,
            is_override: hasExplicitOff
          };
        });

        rows.push({
          date: dStr,
          is_holiday: false,
          holiday_label: null,
          locations: dayLocs,
          total_status: { total: totAll, online: onAll, offline: offAll },
          incidents: dayIncidents,
          daily_remarks: dayRemarks,
          has_daily_override: hasDailyOverride
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
    return rows;
  }, [periodBounds, activePeriodObj, locations, incidents, holidays, dailyOverrides]);

  const totalBaseCameras = useMemo(
    () => locations.reduce((acc, l) => acc + (Number(l.total_cameras) || 0), 0),
    [locations]
  );

  const handleAddLocation = () => {
    if (isClosed) return;
    setLocations((prev) => [
      ...prev,
      { location_name: '', total_cameras: 0, base_offline: 0, header_color: '#2F4BB8' }
    ]);
  };

  const handleAddIncident = () => {
    if (isClosed) return;
    const defaultLoc = locations[0]?.location_name || 'Institutions Camera';
    const defaultDate = activePeriodObj?.start_date
      ? String(activePeriodObj.start_date).slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    setIncidents((prev) => [
      ...prev,
      {
        location_name: defaultLoc,
        offline_from: defaultDate,
        online_back_date: '',
        offline_count: 1,
        remark: '',
        status: 'Still Offline'
      }
    ]);
  };

  const handleAddHoliday = () => {
    if (isClosed || !newHolidayDate) return;
    setHolidays((prev) => {
      const filtered = prev.filter((h) => h.holiday_date !== newHolidayDate);
      return [...filtered, { holiday_date: newHolidayDate, label: (newHolidayLabel || 'HOLIDAY').toUpperCase() }]
        .sort((a, b) => a.holiday_date.localeCompare(b.holiday_date));
    });
    setNewHolidayDate('');
  };

  const handleSave = async () => {
    if (!editingPeriodId || isClosed) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/cctv/camera-status/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          locations: locations
            .filter((l) => String(l.location_name || '').trim() !== '')
            .map((l) => ({
              location_name: String(l.location_name).trim(),
              total_cameras: Number(l.total_cameras || 0),
              base_offline: Number(l.base_offline || 0),
              header_color: l.header_color || '#14245C'
            })),
          incidents: incidents
            .filter((inc) => String(inc.location_name || '').trim() && inc.offline_from)
            .map((inc) => ({
              location_name: String(inc.location_name).trim(),
              offline_from: inc.offline_from,
              online_back_date: inc.online_back_date || null,
              offline_count: Math.max(1, Number(inc.offline_count || 1)),
              remark: String(inc.remark || '').trim(),
              status: inc.online_back_date ? 'Resolved' : (inc.status || 'Still Offline')
            })),
          holidays: holidays.map((h) => ({
            holiday_date: h.holiday_date,
            label: h.label || 'HOLIDAY'
          })),
          daily_overrides: dailyOverrides
            .filter((ov) => ov.override_date && String(ov.location_name || '').trim())
            .map((ov) => ({
              override_date: ov.override_date,
              location_name: String(ov.location_name).trim(),
              total_cameras: Number(ov.total_cameras || 0),
              offline_cameras: (ov.offline_cameras !== null && ov.offline_cameras !== undefined)
                ? Number(ov.offline_cameras)
                : null,
              remark: String(ov.remark || '').trim()
            }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Save failed');
      setLocations(Array.isArray(data.locations) ? data.locations : locations);
      setIncidents(Array.isArray(data.incidents) ? data.incidents : incidents);
      setHolidays(Array.isArray(data.holidays) ? data.holidays : holidays);
      setDailyOverrides(Array.isArray(data.daily_overrides) ? data.daily_overrides : dailyOverrides);
      setStatusMsg({
        type: 'success',
        text: `Saved Camera Baselines, Offline Incidents & Generated ${Array.isArray(data.daily_matrix) ? data.daily_matrix.length : 0}-day report for ${activePeriodObj?.period_label || 'selected month'}.`
      });
      onSaved?.();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save CCTV Camera Status' });
    } finally {
      setSaving(false);
    }
  };

  const openDayEntryModal = useCallback((targetDate = null) => {
    if (dailyMatrix.length === 0) return;
    const firstWorking = dailyMatrix.find((d) => !d.is_holiday)?.date || dailyMatrix[0]?.date;
    const chosenDate = targetDate || selectedDayDate || firstWorking;
    const dayObj = dailyMatrix.find((d) => d.date === chosenDate) || dailyMatrix[0];
    if (!dayObj) return;

    setSelectedDayDate(dayObj.date);
    setDayFormIsHoliday(!!dayObj.is_holiday);
    setDayFormHolidayLabel(dayObj.holiday_label || 'HOLIDAY');

    const formRows = locations.map((loc) => {
      const locName = String(loc.location_name || '').trim();
      const locKey = locName.toLowerCase();
      const ov = dailyOverrides.find(
        (o) => String(o.override_date).slice(0, 10) === dayObj.date && String(o.location_name || '').trim().toLowerCase() === locKey
      );
      const dayLoc = (dayObj.locations || []).find(
        (dl) => String(dl.location_name || '').trim().toLowerCase() === locKey
      );
      const totalCam = (ov && ov.total_cameras !== null && ov.total_cameras !== undefined)
        ? Number(ov.total_cameras)
        : (dayLoc ? Number(dayLoc.total || 0) : Number(loc.total_cameras || 0));
      const offlineCam = (ov && ov.offline_cameras !== null && ov.offline_cameras !== undefined)
        ? Number(ov.offline_cameras)
        : (dayLoc ? Number(dayLoc.offline || 0) : Number(loc.base_offline || 0));
      return {
        location_name: locName,
        header_color: loc.header_color || '#14245C',
        total_cameras: totalCam,
        offline_cameras: Math.min(totalCam, Math.max(0, offlineCam)),
        remark: String(ov?.remark || dayLoc?.remark || '')
      };
    });

    setDayFormRows(formRows);
    setDayModalOpen(true);
  }, [dailyMatrix, selectedDayDate, locations, dailyOverrides]);

  const handleSaveDayEntry = async ({ moveNext = false, clearOverride = false } = {}) => {
    if (!editingPeriodId || !selectedDayDate || isClosed) return;
    setSavingDay(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/cctv/camera-status/daily-entry/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: Number(editingPeriodId),
          entry_date: selectedDayDate,
          is_holiday: clearOverride ? false : dayFormIsHoliday,
          holiday_label: dayFormHolidayLabel || 'HOLIDAY',
          clear_day_override: clearOverride,
          entries: dayFormRows.map((r) => ({
            location_name: r.location_name,
            total_cameras: Math.max(0, Number(r.total_cameras || 0)),
            offline_cameras: Math.min(Math.max(0, Number(r.total_cameras || 0)), Math.max(0, Number(r.offline_cameras || 0))),
            remark: String(r.remark || '').trim()
          }))
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to save daily camera entry');

      const nextLocs = Array.isArray(data.locations) ? data.locations : locations;
      const nextInc = Array.isArray(data.incidents) ? data.incidents : incidents;
      const nextHol = Array.isArray(data.holidays) ? data.holidays : holidays;
      const nextOv = Array.isArray(data.daily_overrides) ? data.daily_overrides : dailyOverrides;
      const nextMatrix = Array.isArray(data.daily_matrix) ? data.daily_matrix : dailyMatrix;

      setLocations(nextLocs);
      setIncidents(nextInc);
      setHolidays(nextHol);
      setDailyOverrides(nextOv);
      setStatusMsg({
        type: 'success',
        text: clearOverride
          ? `Reset ${formatDisplayDate(selectedDayDate)} to Location Baseline & Incident defaults.`
          : `Saved day-by-day camera status for ${formatDisplayDate(selectedDayDate)}.`
      });
      onSaved?.();

      if (moveNext && nextMatrix.length > 0) {
        const curIdx = nextMatrix.findIndex((d) => d.date === selectedDayDate);
        if (curIdx >= 0 && curIdx + 1 < nextMatrix.length) {
          const nxt = nextMatrix[curIdx + 1];
          setSelectedDayDate(nxt.date);
          setDayFormIsHoliday(!!nxt.is_holiday);
          setDayFormHolidayLabel(nxt.holiday_label || 'HOLIDAY');
          setDayFormRows(nextLocs.map((loc) => {
            const locName = String(loc.location_name || '').trim();
            const locKey = locName.toLowerCase();
            const ov = nextOv.find((o) => String(o.override_date).slice(0, 10) === nxt.date && String(o.location_name || '').trim().toLowerCase() === locKey);
            const dayLoc = (nxt.locations || []).find((dl) => String(dl.location_name || '').trim().toLowerCase() === locKey);
            const tot = (ov && ov.total_cameras !== null && ov.total_cameras !== undefined)
              ? Number(ov.total_cameras)
              : (dayLoc ? Number(dayLoc.total || 0) : Number(loc.total_cameras || 0));
            const off = (ov && ov.offline_cameras !== null && ov.offline_cameras !== undefined)
              ? Number(ov.offline_cameras)
              : (dayLoc ? Number(dayLoc.offline || 0) : Number(loc.base_offline || 0));
            return {
              location_name: locName,
              header_color: loc.header_color || '#14245C',
              total_cameras: tot,
              offline_cameras: Math.min(tot, Math.max(0, off)),
              remark: String(ov?.remark || dayLoc?.remark || '')
            };
          }));
          return;
        }
      }
      setDayModalOpen(false);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to save daily entry' });
    } finally {
      setSavingDay(false);
    }
  };

  const dayFormTotals = useMemo(() => {
    const total = dayFormRows.reduce((acc, r) => acc + Math.max(0, Number(r.total_cameras || 0)), 0);
    const offline = dayFormRows.reduce((acc, r) => {
      const tot = Math.max(0, Number(r.total_cameras || 0));
      return acc + Math.min(tot, Math.max(0, Number(r.offline_cameras || 0)));
    }, 0);
    const online = Math.max(0, total - offline);
    const uptimePct = total > 0 ? ((online / total) * 100).toFixed(1) : '100.0';
    return { total, online, offline, uptimePct };
  }, [dayFormRows]);

  useEffect(() => {
    if (saveRef) {
      saveRef.current = handleSave;
    }
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Action Strip */}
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
          <Camera size={20} color="#F5A524" />
          <div>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: '800' }}>
              Closed Circuit Television Online Status — {activePeriodObj?.period_label || 'Month'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#cbd5e1' }}>
              Daily camera count entry ({totalBaseCameras.toLocaleString('en-IN')} total cameras across {locations.length} locations) — click any date row to update online &amp; offline status.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {!isClosed && dailyMatrix.length > 0 && (
            <button
              type="button"
              onClick={() => openDayEntryModal()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(245, 165, 36, 0.7)',
                backgroundColor: 'rgba(245, 165, 36, 0.2)',
                color: '#FDE68A',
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
            onClick={() => setShowSetupPanel((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.22)',
              backgroundColor: showSetupPanel ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
              color: showSetupPanel ? '#14245C' : '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <SlidersHorizontal size={14} />
            <span>{showSetupPanel ? 'Hide Setup' : 'Locations & Setup'}</span>
          </button>
          <button
            type="button"
            onClick={() => loadCameraStatus(editingPeriodId)}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 13px',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.22)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isClosed}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: isClosed ? '#64748b' : '#F5A524',
              color: '#14245C',
              fontSize: '12.5px',
              fontWeight: '800',
              cursor: isClosed ? 'not-allowed' : (saving ? 'wait' : 'pointer')
            }}
          >
            {isClosed ? <Lock size={14} /> : <Save size={14} />}
            <span>{isClosed ? 'Locked' : (saving ? 'Saving & Generating...' : 'Save & Generate Report')}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div style={{
          padding: '11px 16px',
          borderRadius: '12px',
          fontSize: '12.5px',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: statusMsg.type === 'success' ? '#E4F6EC' : '#FBE3E3',
          color: statusMsg.type === 'success' ? '#0F6B3A' : '#A32626',
          border: `1px solid ${statusMsg.type === 'success' ? '#A7F3D0' : '#FECACA'}`
        }}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Daily Camera Status Matrix (Primary Entry View) */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
        <div style={{
          padding: '12px 16px',
          backgroundColor: '#FEF9C3',
          borderBottom: '1px solid #CBD5E1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#0F172A', letterSpacing: '0.03em' }}>
              CLOSED CIRCUIT TELEVISION ONLINE STATUS — {activePeriodObj?.period_label || 'MONTH'} (DAY-BY-DAY MATRIX)
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#475569', fontWeight: '600' }}>
              {!isClosed ? 'Click any date row or use the Day-by-Day Entry Modal button to update daily online/offline camera status.' : 'Month locked — viewing saved day-by-day camera status.'}
            </p>
          </div>
          {!isClosed && dailyMatrix.length > 0 && (
            <button
              type="button"
              onClick={() => openDayEntryModal()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#14245C',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <Edit3 size={13} />
              <span>Enter Day Status</span>
            </button>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', minWidth: '1050px' }}>
            <thead>
              <tr>
                <th rowSpan={2} style={{ padding: '8px', backgroundColor: '#C5E0B4', color: '#0F172A', border: '1px solid #94A3B8', width: '145px' }}>
                  DATE
                </th>
                {locations.map((loc, idx) => (
                  <th
                    key={`h-${idx}`}
                    colSpan={3}
                    style={{
                      padding: '7px 8px',
                      backgroundColor: loc.header_color || '#14245C',
                      color: '#ffffff',
                      border: '1px solid #94A3B8',
                      textAlign: 'center',
                      fontWeight: '800',
                      textTransform: 'uppercase'
                    }}
                  >
                    {loc.location_name}
                  </th>
                ))}
                <th
                  rowSpan={2}
                  style={{
                    padding: '8px 10px',
                    backgroundColor: '#DC2626',
                    color: '#ffffff',
                    border: '1px solid #94A3B8',
                    minWidth: '210px',
                    fontWeight: '800'
                  }}
                >
                  TOTAL STATUS
                </th>
                <th
                  rowSpan={2}
                  style={{
                    padding: '8px 10px',
                    backgroundColor: '#14245C',
                    color: '#ffffff',
                    border: '1px solid #94A3B8',
                    minWidth: '180px',
                    fontWeight: '800'
                  }}
                >
                  REMARKS
                </th>
              </tr>
              <tr style={{ backgroundColor: '#E2EFDA', color: '#0F172A' }}>
                {locations.map((_, idx) => (
                  <React.Fragment key={`sub-${idx}`}>
                    <th style={{ padding: '5px', border: '1px solid #94A3B8', textAlign: 'center' }}>total</th>
                    <th style={{ padding: '5px', border: '1px solid #94A3B8', textAlign: 'center' }}>online</th>
                    <th style={{ padding: '5px', border: '1px solid #94A3B8', textAlign: 'center' }}>offline</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {dailyMatrix.length === 0 ? (
                <tr>
                  <td colSpan={locations.length * 3 + 3} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                    Click &quot;Save &amp; Generate Report&quot; to build the daily camera status matrix.
                  </td>
                </tr>
              ) : dailyMatrix.map((day, idx) => {
                if (day.is_holiday) {
                  return (
                    <tr
                      key={day.date || idx}
                      onClick={!isClosed ? () => openDayEntryModal(day.date) : undefined}
                      style={{
                        backgroundColor: '#C5E0B4',
                        fontWeight: '800',
                        color: '#0F172A',
                        cursor: isClosed ? 'default' : 'pointer'
                      }}
                      title={!isClosed ? 'Click to edit / update day status' : ''}
                    >
                      <td style={{ padding: '5px 8px', border: '1px solid #94A3B8', textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span>{formatDisplayDate(day.date)}</span>
                          {!isClosed && (
                            <span style={{ fontSize: '9.5px', padding: '1px 6px', borderRadius: '6px', backgroundColor: '#FFFFFF', color: '#14245C', fontWeight: '800' }}>
                              Update
                            </span>
                          )}
                        </div>
                      </td>
                      <td colSpan={locations.length * 3 + 2} style={{ padding: '5px 8px', border: '1px solid #94A3B8', textAlign: 'center', letterSpacing: '0.06em' }}>
                        {day.holiday_label}
                      </td>
                    </tr>
                  );
                }
                const hasIncident = Array.isArray(day.incidents) && day.incidents.length > 0;
                const hasDayRemarks = Array.isArray(day.daily_remarks) && day.daily_remarks.length > 0;
                const combinedRemarks = [
                  ...(hasIncident ? day.incidents.map((x) => `${x.location_name} (${x.offline_count} off)${x.remark ? `: ${x.remark}` : ''}`) : []),
                  ...(hasDayRemarks ? day.daily_remarks : [])
                ];
                const ts = day.total_status || { total: 0, online: 0, offline: 0 };
                return (
                  <tr
                    key={day.date || idx}
                    onClick={!isClosed ? () => openDayEntryModal(day.date) : undefined}
                    title={!isClosed ? 'Click to open Day-by-Day Entry Modal & update' : (combinedRemarks.join(' | ') || '')}
                    style={{
                      backgroundColor: (hasIncident || Number(ts.offline || 0) > 0) ? '#FFF7ED' : (day.has_daily_override ? '#F0F9FF' : '#ffffff'),
                      cursor: isClosed ? 'default' : 'pointer'
                    }}
                  >
                    <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '700' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <span>{formatDisplayDate(day.date)}</span>
                        {day.has_daily_override && (
                          <span style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '9999px', backgroundColor: '#DBEAFE', color: '#1D4ED8', fontWeight: '800' }}>
                            Day Entry
                          </span>
                        )}
                        {!isClosed && (
                          <span style={{ fontSize: '9.5px', padding: '1px 6px', borderRadius: '6px', backgroundColor: '#EEF2FF', color: '#14245C', fontWeight: '800', border: '1px solid #C7D2FE' }}>
                            Update
                          </span>
                        )}
                      </div>
                    </td>
                    {locations.map((loc, li) => {
                      const dLoc = (day.locations || []).find((dl) => dl.location_name === loc.location_name) || { total: 0, online: 0, offline: 0 };
                      return (
                        <React.Fragment key={`${day.date}-${li}`}>
                          <td style={{ padding: '5px 6px', border: '1px solid #CBD5E1', textAlign: 'center' }}>{dLoc.total}</td>
                          <td style={{ padding: '5px 6px', border: '1px solid #CBD5E1', textAlign: 'center', color: '#0F6B3A', fontWeight: '700' }}>{dLoc.online}</td>
                          <td style={{
                            padding: '5px 6px',
                            border: '1px solid #CBD5E1',
                            textAlign: 'center',
                            fontWeight: dLoc.offline > 0 ? '800' : '500',
                            color: dLoc.offline > 0 ? '#A32626' : '#475569',
                            backgroundColor: dLoc.offline > 0 ? '#FBE3E3' : 'transparent'
                          }}>
                            {dLoc.offline}
                          </td>
                        </React.Fragment>
                      );
                    })}
                    <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'center', fontWeight: '700', color: '#14245C' }}>
                      ( total = {ts.total} | online = {ts.online} | offline = {ts.offline} )
                    </td>
                    <td style={{ padding: '5px 8px', border: '1px solid #CBD5E1', textAlign: 'left', fontSize: '11px', color: '#9A3412', fontWeight: '600' }}>
                      {combinedRemarks.length > 0 ? combinedRemarks.join(' | ') : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Setup Section (Locations, Holidays, Range Incidents) */}
      {showSetupPanel && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* 1. Location Baselines + 2. Holidays */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        {/* Location Camera Baselines */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #E1E6F2', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C' }}>
                1. Camera Locations (Total: {totalBaseCameras})
              </h4>
              <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#64748b' }}>
                Add or customize your camera locations &amp; monthly total counts
              </p>
            </div>
            {!isClosed && (
              <button
                type="button"
                onClick={handleAddLocation}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid #2F4BB8',
                  backgroundColor: '#EAF0FF',
                  color: '#14245C',
                  fontSize: '11.5px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                <Plus size={13} />
                <span>Add Location</span>
              </button>
            )}
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                  <th style={{ padding: '9px 10px', textAlign: 'left' }}>Location Name</th>
                  <th style={{ padding: '9px 8px', textAlign: 'center', width: '90px' }}>Total</th>
                  <th style={{ padding: '9px 8px', textAlign: 'center', width: '95px' }}>Base Offline</th>
                  <th style={{ padding: '9px 8px', textAlign: 'center', width: '80px' }}>Online</th>
                  {!isClosed && <th style={{ padding: '9px 8px', width: '44px' }}>Del</th>}
                </tr>
              </thead>
              <tbody>
                {locations.map((loc, idx) => {
                  const tot = Number(loc.total_cameras || 0);
                  const baseOff = Number(loc.base_offline || 0);
                  const baseOn = Math.max(0, tot - baseOff);
                  return (
                    <tr key={loc.id || `loc-${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '6px 8px' }}>
                        <input
                          type="text"
                          disabled={isClosed}
                          value={loc.location_name || ''}
                          placeholder="Location name..."
                          onChange={(e) => setLocations((p) => p.map((r, i) => i === idx ? { ...r, location_name: e.target.value } : r))}
                          style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', boxSizing: 'border-box' }}
                        />
                      </td>
                      <td style={{ padding: '6px 6px' }}>
                        <input
                          type="number"
                          min="0"
                          disabled={isClosed}
                          value={loc.total_cameras ?? 0}
                          onChange={(e) => setLocations((p) => p.map((r, i) => i === idx ? { ...r, total_cameras: Number(e.target.value || 0) } : r))}
                          style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '800', boxSizing: 'border-box' }}
                        />
                      </td>
                      <td style={{ padding: '6px 6px' }}>
                        <input
                          type="number"
                          min="0"
                          disabled={isClosed}
                          value={loc.base_offline ?? 0}
                          onChange={(e) => setLocations((p) => p.map((r, i) => i === idx ? { ...r, base_offline: Number(e.target.value || 0) } : r))}
                          style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700', boxSizing: 'border-box' }}
                        />
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: '800', color: '#0F6B3A' }}>
                        {baseOn}
                      </td>
                      {!isClosed && (
                        <td style={{ padding: '6px', textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => setLocations((p) => p.filter((_, i) => i !== idx))}
                            style={{ color: '#A32626', background: 'none', border: 'none', cursor: 'pointer' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Holidays */}
        <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#14245C', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={15} color="#2F4BB8" />
              <span>2. Holidays &amp; Non-Working Days</span>
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#64748b' }}>
              Sundays are marked automatically as <strong>SUNDAY</strong>. Add special holidays (e.g., Diwali Holiday) here.
            </p>
          </div>
          {!isClosed && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }}
              />
              <input
                type="text"
                value={newHolidayLabel}
                placeholder="Holiday name (e.g. DIWALI HOLIDAY)"
                onChange={(e) => setNewHolidayLabel(e.target.value)}
                style={{ flex: 1, minWidth: '150px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '600' }}
              />
              <button
                type="button"
                onClick={handleAddHoliday}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#14245C',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                <Plus size={13} />
                <span>Add</span>
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {holidays.length === 0 ? (
              <span style={{ fontSize: '12px', color: '#64748b' }}>No custom holidays added (Sundays auto-marked).</span>
            ) : holidays.map((h, i) => (
              <span key={h.holiday_date || i} style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                borderRadius: '9999px',
                backgroundColor: '#E2E8D5',
                color: '#1E293B',
                fontSize: '12px',
                fontWeight: '700'
              }}>
                <span>{formatDisplayDate(h.holiday_date)} — {h.label}</span>
                {!isClosed && (
                  <button
                    type="button"
                    onClick={() => setHolidays((p) => p.filter((_, idx) => idx !== i))}
                    style={{ background: 'none', border: 'none', color: '#A32626', cursor: 'pointer', padding: 0, fontWeight: '800' }}
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Offline Camera Incident Log */}
      <div style={{ backgroundColor: '#ffffff', borderRadius: '14px', border: '1px solid #E1E6F2', overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', backgroundColor: '#FFF7ED', borderBottom: '1px solid #FED7AA', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#9A3412' }}>
              3. Offline Camera Incident Log ({incidents.length})
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#7C2D12' }}>
              Example: If a camera goes offline on Day 11 and returns online on Day 13, log 1 row here with a remark — all days update automatically.
            </p>
          </div>
          {!isClosed && (
            <button
              type="button"
              onClick={handleAddIncident}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 13px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#EA580C',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              <Plus size={14} />
              <span>Add Offline Incident</span>
            </button>
          )}
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '860px' }}>
            <thead>
              <tr style={{ backgroundColor: '#14245C', color: '#ffffff' }}>
                <th style={{ padding: '9px 10px', textAlign: 'left', width: '185px' }}>Location</th>
                <th style={{ padding: '9px 8px', textAlign: 'center', width: '135px' }}>Offline From</th>
                <th style={{ padding: '9px 8px', textAlign: 'center', width: '145px' }}>Back Online Date</th>
                <th style={{ padding: '9px 8px', textAlign: 'center', width: '90px' }}>Offline Qty</th>
                <th style={{ padding: '9px 8px', textAlign: 'center', width: '90px' }}>Downtime</th>
                <th style={{ padding: '9px 10px', textAlign: 'left' }}>Remark / Reason</th>
                <th style={{ padding: '9px 8px', textAlign: 'center', width: '110px' }}>Status</th>
                {!isClosed && <th style={{ padding: '9px 8px', width: '46px' }}>Del</th>}
              </tr>
            </thead>
            <tbody>
              {incidents.length === 0 ? (
                <tr>
                  <td colSpan={isClosed ? 7 : 8} style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
                    No offline incidents logged for this month — all cameras assumed working on all days.
                  </td>
                </tr>
              ) : incidents.map((inc, idx) => {
                const days = calcDaysOffline(inc.offline_from, inc.online_back_date);
                const isResolved = !!inc.online_back_date;
                return (
                  <tr key={inc.id || `inc-${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '6px 8px' }}>
                      <select
                        disabled={isClosed}
                        value={inc.location_name || ''}
                        onChange={(e) => setIncidents((p) => p.map((r, i) => i === idx ? { ...r, location_name: e.target.value } : r))}
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '700' }}
                      >
                        {locations.map((l, li) => (
                          <option key={li} value={l.location_name}>{l.location_name}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '6px 6px' }}>
                      <input
                        type="date"
                        disabled={isClosed}
                        value={inc.offline_from || ''}
                        onChange={(e) => setIncidents((p) => p.map((r, i) => i === idx ? { ...r, offline_from: e.target.value } : r))}
                        style={{ width: '100%', padding: '5px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </td>
                    <td style={{ padding: '6px 6px' }}>
                      <input
                        type="date"
                        disabled={isClosed}
                        value={inc.online_back_date || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setIncidents((p) => p.map((r, i) => i === idx ? { ...r, online_back_date: val, status: val ? 'Resolved' : 'Still Offline' } : r));
                        }}
                        style={{ width: '100%', padding: '5px 6px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </td>
                    <td style={{ padding: '6px 6px' }}>
                      <input
                        type="number"
                        min="1"
                        disabled={isClosed}
                        value={inc.offline_count ?? 1}
                        onChange={(e) => setIncidents((p) => p.map((r, i) => i === idx ? { ...r, offline_count: Number(e.target.value || 1) } : r))}
                        style={{ width: '100%', textAlign: 'center', padding: '5px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: '800', boxSizing: 'border-box' }}
                      />
                    </td>
                    <td style={{ padding: '6px 8px', textAlign: 'center', fontWeight: '700', color: '#14245C' }}>
                      {days !== null ? `${days} d` : 'Ongoing'}
                    </td>
                    <td style={{ padding: '6px 8px' }}>
                      <input
                        type="text"
                        disabled={isClosed}
                        value={inc.remark || ''}
                        placeholder="Reason / remark (e.g. Fiber cut, NVR issue)..."
                        onChange={(e) => setIncidents((p) => p.map((r, i) => i === idx ? { ...r, remark: e.target.value } : r))}
                        style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                      />
                    </td>
                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 9px',
                        borderRadius: '9999px',
                        fontSize: '11px',
                        fontWeight: '800',
                        backgroundColor: isResolved ? '#E4F6EC' : '#FBE3E3',
                        color: isResolved ? '#0F6B3A' : '#A32626'
                      }}>
                        {isResolved ? 'Resolved' : 'Still Offline'}
                      </span>
                    </td>
                    {!isClosed && (
                      <td style={{ padding: '6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setIncidents((p) => p.filter((_, i) => i !== idx))}
                          style={{ color: '#A32626', background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}

      {/* DAY-BY-DAY CAMERA STATUS ENTRY MODAL */}
      {dayModalOpen && selectedDayDate && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '920px',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(15, 23, 42, 0.35)',
              border: '1px solid #E1E6F2'
            }}
          >
            {/* Modal Header */}
            <div style={{
              backgroundColor: '#14245C',
              color: '#FFFFFF',
              padding: '16px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Camera size={20} color="#F5A524" />
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                    Day-by-Day Camera Status Entry
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#CBD5E1' }}>
                    {formatDisplayDate(selectedDayDate)} ({getWeekdayLabel(selectedDayDate)}) · {activePeriodObj?.period_label || 'Active Month'}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    const idx = dailyMatrix.findIndex((d) => d.date === selectedDayDate);
                    if (idx > 0) openDayEntryModal(dailyMatrix[idx - 1].date);
                  }}
                  disabled={dailyMatrix.findIndex((d) => d.date === selectedDayDate) <= 0}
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
                  <span>Prev Day</span>
                </button>

                <select
                  value={selectedDayDate}
                  onChange={(e) => openDayEntryModal(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.3)',
                    backgroundColor: '#FFFFFF',
                    color: '#14245C',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  {dailyMatrix.map((d) => (
                    <option key={d.date} value={d.date}>
                      {formatDisplayDate(d.date)} ({getWeekdayLabel(d.date)}) {d.is_holiday ? `— ${d.holiday_label}` : `— ${d.total_status?.offline || 0} off`}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    const idx = dailyMatrix.findIndex((d) => d.date === selectedDayDate);
                    if (idx >= 0 && idx + 1 < dailyMatrix.length) openDayEntryModal(dailyMatrix[idx + 1].date);
                  }}
                  disabled={(() => {
                    const idx = dailyMatrix.findIndex((d) => d.date === selectedDayDate);
                    return idx < 0 || idx + 1 >= dailyMatrix.length;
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
                  <span>Next Day</span>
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
            <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Day Type + Live Summary */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                padding: '12px 16px',
                backgroundColor: '#F8FAFC',
                borderRadius: '12px',
                border: '1px solid #E1E6F2'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: '#14245C' }}>Day Status:</span>
                  <div style={{ display: 'inline-flex', backgroundColor: '#E2E8F0', borderRadius: '8px', padding: '3px', gap: '3px' }}>
                    {[
                      { isHol: false, label: 'Working Day' },
                      { isHol: true, label: 'Sunday / Holiday' }
                    ].map((opt) => {
                      const active = dayFormIsHoliday === opt.isHol;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setDayFormIsHoliday(opt.isHol)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            backgroundColor: active ? (opt.isHol ? '#8A4A00' : '#0F6B3A') : 'transparent',
                            color: active ? '#FFFFFF' : '#475569',
                            fontSize: '12px',
                            fontWeight: '800',
                            cursor: 'pointer'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {dayFormIsHoliday && (
                    <input
                      type="text"
                      value={dayFormHolidayLabel}
                      onChange={(e) => setDayFormHolidayLabel(e.target.value)}
                      placeholder="Holiday label (e.g. SUNDAY, DIWALI)"
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '12px',
                        fontWeight: '700',
                        width: '190px'
                      }}
                    />
                  )}
                </div>

                {!dayFormIsHoliday && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#EEF2FF', color: '#14245C', fontSize: '12px', fontWeight: '800' }}>
                      Total: {dayFormTotals.total}
                    </span>
                    <span style={{ padding: '4px 10px', borderRadius: '9999px', backgroundColor: '#E4F6EC', color: '#0F6B3A', fontSize: '12px', fontWeight: '800' }}>
                      Online: {dayFormTotals.online} ({dayFormTotals.uptimePct}%)
                    </span>
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      backgroundColor: dayFormTotals.offline > 0 ? '#FBE3E3' : '#F1F5F9',
                      color: dayFormTotals.offline > 0 ? '#A32626' : '#475569',
                      fontSize: '12px',
                      fontWeight: '800'
                    }}>
                      Offline: {dayFormTotals.offline}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDayFormRows((prev) => prev.map((r) => ({ ...r, offline_cameras: 0 })))}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: '1px solid #BBF7D0',
                        backgroundColor: '#F0FDF4',
                        color: '#0F6B3A',
                        fontSize: '11.5px',
                        fontWeight: '800',
                        cursor: 'pointer'
                      }}
                    >
                      All Online (0 Off)
                    </button>
                  </div>
                )}
              </div>

              {dayFormIsHoliday ? (
                <div style={{
                  padding: '32px 20px',
                  borderRadius: '14px',
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  textAlign: 'center',
                  color: '#065F46'
                }}>
                  <div style={{ fontSize: '15px', fontWeight: '800', marginBottom: '4px' }}>
                    Marked as Holiday / Non-Working Day ({dayFormHolidayLabel || 'HOLIDAY'})
                  </div>
                  <div style={{ fontSize: '12.5px' }}>
                    Switch back to &quot;Working Day&quot; above if cameras were monitored on this date and you want to record counts.
                  </div>
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #E1E6F2', borderRadius: '12px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', minWidth: '680px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#14245C', color: '#FFFFFF' }}>
                        <th style={{ padding: '10px 12px', textAlign: 'left', width: '200px' }}>Camera Location</th>
                        <th style={{ padding: '10px 8px', textAlign: 'center', width: '110px' }}>Total Cameras</th>
                        <th style={{ padding: '10px 8px', textAlign: 'center', width: '110px' }}>Offline</th>
                        <th style={{ padding: '10px 8px', textAlign: 'center', width: '100px' }}>Online</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left' }}>Day Remark / Issue Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayFormRows.map((r, rIdx) => {
                        const tot = Math.max(0, Number(r.total_cameras || 0));
                        const off = Math.min(tot, Math.max(0, Number(r.offline_cameras || 0)));
                        const on = Math.max(0, tot - off);
                        return (
                          <tr key={r.location_name || rIdx} style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: off > 0 ? '#FFF7ED' : '#FFFFFF' }}>
                            <td style={{ padding: '8px 12px', fontWeight: '800', color: '#14245C' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: r.header_color || '#14245C', flexShrink: 0 }} />
                                <span>{r.location_name}</span>
                              </div>
                            </td>
                            <td style={{ padding: '7px 8px' }}>
                              <input
                                type="number"
                                min="0"
                                value={r.total_cameras === '' ? '' : (r.total_cameras ?? 0)}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    setDayFormRows((prev) => prev.map((item, i) => (
                                      i === rIdx ? { ...item, total_cameras: '' } : item
                                    )));
                                    return;
                                  }
                                  const nextTot = Math.max(0, Number(raw || 0));
                                  setDayFormRows((prev) => prev.map((item, i) => (
                                    i === rIdx
                                      ? { ...item, total_cameras: nextTot, offline_cameras: Math.min(nextTot, Math.max(0, Number(item.offline_cameras || 0))) }
                                      : item
                                  )));
                                }}
                                onBlur={() => {
                                  setDayFormRows((prev) => prev.map((item, i) => {
                                    if (i !== rIdx) return item;
                                    const nextTot = Math.max(0, Number(item.total_cameras || 0));
                                    return {
                                      ...item,
                                      total_cameras: nextTot,
                                      offline_cameras: Math.min(nextTot, Math.max(0, Number(item.offline_cameras || 0)))
                                    };
                                  }));
                                }}
                                style={{ width: '100%', textAlign: 'center', padding: '6px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', fontWeight: '800', boxSizing: 'border-box' }}
                              />
                            </td>
                            <td style={{ padding: '7px 8px' }}>
                              <input
                                type="number"
                                min="0"
                                max={tot}
                                value={r.offline_cameras === '' ? '' : (r.offline_cameras ?? 0)}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    setDayFormRows((prev) => prev.map((item, i) => (
                                      i === rIdx ? { ...item, offline_cameras: '' } : item
                                    )));
                                    return;
                                  }
                                  const nextOff = Math.min(tot, Math.max(0, Number(raw || 0)));
                                  setDayFormRows((prev) => prev.map((item, i) => (
                                    i === rIdx ? { ...item, offline_cameras: nextOff } : item
                                  )));
                                }}
                                onBlur={() => {
                                  setDayFormRows((prev) => prev.map((item, i) => (
                                    i === rIdx
                                      ? { ...item, offline_cameras: Math.min(tot, Math.max(0, Number(item.offline_cameras || 0))) }
                                      : item
                                  )));
                                }}
                                style={{
                                  width: '100%',
                                  textAlign: 'center',
                                  padding: '6px',
                                  borderRadius: '8px',
                                  border: `1.5px solid ${off > 0 ? '#F97316' : '#CBD5E1'}`,
                                  backgroundColor: off > 0 ? '#FEF2F2' : '#FFFFFF',
                                  color: off > 0 ? '#A32626' : '#0F172A',
                                  fontSize: '13px',
                                  fontWeight: '800',
                                  boxSizing: 'border-box'
                                }}
                              />
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center', fontWeight: '800', fontSize: '13.5px', color: '#0F6B3A' }}>
                              {on}
                            </td>
                            <td style={{ padding: '7px 10px' }}>
                              <input
                                type="text"
                                value={r.remark || ''}
                                placeholder="Optional remark (e.g. NVR offline, power trip)..."
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setDayFormRows((prev) => prev.map((item, i) => (
                                    i === rIdx ? { ...item, remark: val } : item
                                  )));
                                }}
                                style={{ width: '100%', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '14px 22px',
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
                onClick={() => handleSaveDayEntry({ clearOverride: true })}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 13px',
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
                <span>Reset Day to Auto</span>
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setDayModalOpen(false)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    color: '#334155',
                    fontSize: '12.5px',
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
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: '1px solid #14245C',
                    backgroundColor: '#EEF2FF',
                    color: '#14245C',
                    fontSize: '12.5px',
                    fontWeight: '800',
                    cursor: savingDay ? 'wait' : 'pointer'
                  }}
                >
                  {savingDay ? 'Updating...' : 'Update & Next Day →'}
                </button>
                <button
                  type="button"
                  disabled={savingDay}
                  onClick={() => handleSaveDayEntry({ moveNext: false })}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#047857',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: '800',
                    cursor: savingDay ? 'wait' : 'pointer'
                  }}
                >
                  <Save size={14} />
                  <span>{savingDay ? 'Updating...' : 'Update Day Status'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
