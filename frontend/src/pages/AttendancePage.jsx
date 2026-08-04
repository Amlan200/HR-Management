import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Calendar,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Loader2,
  RefreshCw,
  Clock,
  ArrowRight,
  Camera,
  Compass,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosInstance';
import LivenessDetector from '../components/attendance/LivenessDetector';
import CameraCapture from '../components/attendance/CameraCapture';
import GeofenceStatus from '../components/attendance/GeofenceStatus';

const HAVERSINE = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export default function AttendancePage() {
  const { user } = useAuth();
  const [step, setStep] = useState('liveness'); // liveness | camera | submit | done | already_marked
  const [selfieBlob, setSelfieBlob] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState(null);
  const [gps, setGps] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [offices, setOffices] = useState([]);
  const [selectedOffice, setSelectedOffice] = useState(null);
  const [distance, setDistance] = useState(null);
  const [todayRecord, setTodayRecord] = useState({ check_in: null, check_out: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [attendanceType, setAttendanceType] = useState('check_in');
  const [skippedLiveness, setSkippedLiveness] = useState(false);
  const [workMode, setWorkMode] = useState('office'); // 'office' | 'wfh' | 'field'

  const fetchTodayAndOffices = useCallback(async () => {
    try {
      const [todayRes, officesRes] = await Promise.all([
        api.get('/attendance/today'),
        api.get('/offices'),
      ]);
      const today = todayRes.data.data || todayRes.data;
      setTodayRecord(today);
      const offList = officesRes.data.data || [];
      setOffices(offList);
      if (offList.length > 0) setSelectedOffice(offList[0]);

      if (today.check_in && today.check_out) {
        setStep('already_marked');
      } else if (today.check_in) {
        setAttendanceType('check_out');
      }
    } catch (e) {
      console.error('Error fetching today record or offices', e);
    }
  }, []);

  useEffect(() => {
    fetchTodayAndOffices();
  }, [fetchTodayAndOffices]);

  const getGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setGps(coords);
        setGpsLoading(false);
        if (selectedOffice) {
          const dist = HAVERSINE(
            coords.lat,
            coords.lng,
            parseFloat(selectedOffice.latitude),
            parseFloat(selectedOffice.longitude)
          );
          setDistance(dist);
        }
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === 1) {
          setGpsError('📍 Location access denied. Please enable location services.');
        } else if (err.code === 2) {
          setGpsError('📡 GPS unavailable. Check your hardware sensors.');
        } else if (err.code === 3) {
          setGpsError('⏱ Location request timed out.');
        }
      },
      { timeout: 10000, maximumAge: 60000, enableHighAccuracy: true }
    );
  }, [selectedOffice]);

  useEffect(() => {
    if (step === 'submit') getGPS();
  }, [step, getGPS]);

  const handleBlinkDetected = () => {
    toast.success('Liveness verified! Face detected.');
    setStep('camera');
  };

  const handleLivenessError = (msg) => {
    console.error('FaceMesh init error:', msg);
    const errorStr = String(msg);
    if (errorStr.includes('abort') || errorStr.includes('Module.arguments') || errorStr.includes('wasm')) {
      setError('AI Face Liveness check is unavailable on this device. Please bypass this step to mark attendance.');
    } else {
      setError('Liveness check failed: ' + errorStr);
    }
  };

  const handleCapture = (blob, preview) => {
    setSelfieBlob(blob);
    setSelfiePreview(preview);
    if (blob) {
      toast.success('Selfie captured!');
      setStep('submit');
    }
  };

  // Geofence enforcement
  const isGeofenceBlocking =
    workMode === 'office' &&
    distance !== null &&
    selectedOffice &&
    distance > selectedOffice.radius_meters;

  const handleSubmit = async () => {
    if (!gps) {
      setError('GPS location required. Please wait for coordinates.');
      return;
    }
    if (!selfieBlob) {
      setError('Photo verification required.');
      return;
    }

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('selfie', selfieBlob, 'selfie.jpg');
    formData.append('latitude', gps.lat);
    formData.append('longitude', gps.lng);
    formData.append('type', attendanceType);
    formData.append('work_mode', workMode);
    if (selectedOffice) formData.append('office_location_id', selectedOffice.id);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const res = await api.post('/attendance', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      toast.success('Attendance submitted successfully!');
      setSuccessMsg(res.data.message);
      setStep('done');
      fetchTodayAndOffices();
    } catch (err) {
      if (err.name === 'AbortError' || err.code === 'ECONNABORTED') {
        setError('⏱ Connection timeout. Please check your signal quality.');
      } else if (err.response?.status === 409) {
        setError(err.response.data.message || 'Log already registered for this slot.');
        fetchTodayAndOffices();
      } else {
        setError(err.response?.data?.message || 'Failed to submit log. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (ts) =>
    ts
      ? new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      : '–';

  const formatDate = () =>
    new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

  const workModeLabel = (mode) => {
    if (mode === 'wfh') return '🏠 WFH';
    if (mode === 'field') return '🚗 Field';
    return '🏢 Office';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="max-w-2xl mx-auto space-y-6"
    >
      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white tracking-tight flex justify-center items-center gap-2">
          <MapPin size={22} className="text-indigo-400" />
          Mark Attendance
        </h1>
        <p className="text-sm text-slate-400 mt-1.5">{formatDate()}</p>
      </div>

      {/* ── Already Marked / Done View ──────────────────────────── */}
      {(step === 'already_marked' || step === 'done') && (
        <div className="card p-6 md:p-8 text-center space-y-6 border-slate-800">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle size={32} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              {step === 'already_marked' ? 'Logs Up to Date' : 'Attendance Marked Successfully!'}
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              {step === 'already_marked'
                ? "You have already completed check-in and check-out logs for today."
                : successMsg}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 text-left">
            {todayRecord.check_in && (
              <div className="p-4 flex items-center justify-between">
                <span className="text-sm text-slate-400 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Check In
                </span>
                <span className="font-semibold text-white font-mono">
                  {formatTime(todayRecord.check_in.marked_at)}
                </span>
                {todayRecord.check_in.work_mode && (
                  <span className="badge badge-active lowercase text-xs">
                    {workModeLabel(todayRecord.check_in.work_mode)}
                  </span>
                )}
              </div>
            )}
            {todayRecord.check_out && (
              <div className="p-4 flex items-center justify-between">
                <span className="text-sm text-slate-400 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Check Out
                </span>
                <span className="font-semibold text-white font-mono">
                  {formatTime(todayRecord.check_out.marked_at)}
                </span>
                {todayRecord.check_out.work_mode && (
                  <span className="badge badge-inactive lowercase text-xs">
                    {workModeLabel(todayRecord.check_out.work_mode)}
                  </span>
                )}
              </div>
            )}
          </div>

          {step === 'already_marked' && (
            <button
              onClick={() => navigate('/attendance/correction')}
              className="btn-secondary w-full justify-center text-sm py-2.5"
            >
              Request Log Correction
            </button>
          )}
        </div>
      )}

      {/* ── Active Wizard Steps ─────────────────────────────────── */}
      {step !== 'already_marked' && step !== 'done' && (
        <div className="card p-6 md:p-8 space-y-6">
          {/* Header check-in vs check-out & work mode */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 border-b border-slate-800 pb-5">
            {todayRecord.check_in ? (
              <span className="badge badge-pending text-sm px-4 py-2 font-bold select-none text-center">
                Check-Out Session
              </span>
            ) : (
              <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    attendanceType === 'check_in' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'
                  }`}
                  onClick={() => setAttendanceType('check_in')}
                >
                  🟢 Check In
                </button>
                <button
                  type="button"
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    attendanceType === 'check_out' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400'
                  }`}
                  onClick={() => setAttendanceType('check_out')}
                >
                  🔴 Check Out
                </button>
              </div>
            )}

            <div className="flex gap-2">
              {['office', 'wfh', 'field'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWorkMode(mode)}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    workMode === mode
                      ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-850'
                  }`}
                >
                  {workModeLabel(mode)}
                </button>
              ))}
            </div>
          </div>

          {/* Stepper indicator */}
          <div className="flex items-center justify-between px-4">
            {[
              { key: 'liveness', num: 1, label: 'Liveness' },
              { key: 'camera', num: 2, label: 'Selfie' },
              { key: 'submit', num: 3, label: 'Submit' },
            ].map((s) => {
              const isDone =
                (step === 'camera' && s.key === 'liveness') ||
                (step === 'submit' && ['liveness', 'camera'].includes(s.key));
              const isActive = step === s.key;
              return (
                <div key={s.key} className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                      isDone
                        ? 'bg-indigo-600 text-white'
                        : isActive
                        ? 'bg-indigo-500 text-white ring-4 ring-indigo-500/20'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isDone ? '✓' : s.num}
                  </div>
                  <span className={`text-xs ${isActive ? 'text-indigo-400 font-semibold' : 'text-slate-500'}`}>
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Errors */}
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3">
              <AlertCircle className="text-rose-400 shrink-0 mt-0.5" size={16} />
              <div className="flex-1 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <span className="text-xs text-rose-350 font-medium">{error}</span>
                <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                  {step === 'liveness' && (
                    <button
                      onClick={() => {
                        setSkippedLiveness(true);
                        setStep('camera');
                        setError(null);
                      }}
                      className="px-3 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold transition-colors"
                    >
                      Bypass & Take Selfie
                    </button>
                  )}
                  <button onClick={() => setError(null)} className="text-rose-400 hover:text-white text-xs pl-2">
                    ✕
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Steps panels */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative min-h-[300px] flex flex-col justify-center">
            {step === 'liveness' && (
              <div className="text-center space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">Step 1: Bio-Liveness Check</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Blink naturally inside the indicator frame to verify live presence.
                  </p>
                </div>

                <div className="max-w-[280px] mx-auto overflow-hidden rounded-xl border border-slate-800">
                  <LivenessDetector
                    onBlinkDetected={handleBlinkDetected}
                    onError={handleLivenessError}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSkippedLiveness(true);
                    setStep('camera');
                    setError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-300 transition-colors pt-2 block mx-auto underline"
                >
                  Skip check-in liveness check
                </button>
              </div>
            )}

            {step === 'camera' && (
              <div className="text-center space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center justify-center gap-2">
                    <Camera size={16} /> Step 2: Verification Photo
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Capture a selfie to confirm identity.</p>
                </div>
                <div className="max-w-[320px] mx-auto overflow-hidden rounded-xl border border-slate-800">
                  <CameraCapture onCapture={handleCapture} onError={(msg) => setError(msg)} />
                </div>
              </div>
            )}

            {step === 'submit' && (
              <div className="space-y-5">
                <div className="text-center">
                  <h3 className="text-base font-bold text-white">Step 3: Geofence Submission</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Verifying GPS coordinates against local branches.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-stretch bg-slate-950 p-4 rounded-xl border border-slate-850">
                  {selfiePreview && (
                    <img
                      src={selfiePreview}
                      alt="Selfie preview"
                      className="w-24 h-24 rounded-lg object-cover border border-slate-800"
                    />
                  )}
                  <div className="flex-1 flex flex-col justify-between py-1 text-center sm:text-left">
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Session Type</p>
                      <p className="text-sm font-semibold text-white mt-0.5 capitalize">
                        {attendanceType.replace('_', ' ')} — {workModeLabel(workMode)}
                      </p>
                    </div>
                    {gps && (
                      <p className="text-[11px] text-indigo-400 font-mono mt-2">
                        📍 Coordinates: {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} (±
                        {Math.round(gps.accuracy)}m)
                      </p>
                    )}
                  </div>
                </div>

                {offices.length > 1 && (
                  <div>
                    <label className="label">Branch Office Location</label>
                    <select
                      value={selectedOffice?.id || ''}
                      onChange={(e) =>
                        setSelectedOffice(offices.find((o) => o.id === parseInt(e.target.value)))
                      }
                      className="input bg-slate-800 text-sm"
                    >
                      {offices.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.branch_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <GeofenceStatus
                  distance={distance}
                  radius={selectedOffice?.radius_meters || 500}
                  loading={gpsLoading}
                  workMode={workMode}
                />

                {workMode !== 'office' && gps && (
                  <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 text-indigo-300 rounded-xl text-[11px] flex gap-2">
                    <Compass size={14} className="shrink-0 text-indigo-400 mt-0.5" />
                    Office radius geofencing not enforced for {workMode === 'wfh' ? 'WFH' : 'Field Work'}. Coordinates logged for validation.
                  </div>
                )}

                {gpsError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-between gap-3">
                    <span className="text-[11px] text-rose-300">{gpsError}</span>
                    <button
                      onClick={getGPS}
                      className="btn-secondary py-1 px-2.5 text-[10px] whitespace-nowrap"
                    >
                      Retry GPS
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSubmit}
                  disabled={loading || gpsLoading || !gps || isGeofenceBlocking}
                  className="btn-primary w-full justify-center py-3 text-sm font-bold shadow-lg shadow-indigo-600/30"
                >
                  {loading ? (
                    <Loader2 size={16} className="animate-spin text-white" />
                  ) : (
                    `Submit ${attendanceType === 'check_in' ? 'Check-In' : 'Check-Out'}`
                  )}
                </button>

                {isGeofenceBlocking && (
                  <p className="text-xs text-rose-400 text-center font-medium">
                    Geofence error: Must be within {selectedOffice.radius_meters}m range. You are currently{' '}
                    {Math.round(distance)}m away.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
