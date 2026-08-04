import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  CheckCircle2,
  Clock,
  TrendingDown,
  Home,
  Briefcase,
  Building,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';

export default function AttendanceReportPage() {
  const [reportType, setReportType] = useState('daily');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/attendance/report?type=${reportType}&date=${date}`);
      setData(res.data.data || []);
      setStats(res.data.stats || null);
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate attendance report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [reportType, date]);

  const exportExcel = () => {
    const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    window.open(`${backendUrl}/attendance/report/export/excel?type=${reportType}&date=${date}`, '_blank');
    toast.success('Excel export started!');
  };

  const exportPdf = () => {
    const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    window.open(`${backendUrl}/attendance/report/export/pdf?type=${reportType}&date=${date}`, '_blank');
    toast.success('PDF export started!');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white font-sans">Attendance Reports</h2>
          <p className="text-sm text-slate-400">
            Monitor check-ins, early departures, and daily/weekly/monthly statistics
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={exportExcel} className="btn-secondary text-xs">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Excel Export
          </button>
          <button onClick={exportPdf} className="btn-secondary text-xs">
            <FileText className="w-4 h-4 text-rose-450" />
            PDF Export
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="card p-5 bg-slate-900/50 flex flex-col md:flex-row items-center gap-4 justify-between">
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 self-start md:self-auto">
          {['daily', 'weekly', 'monthly'].map((type) => (
            <button
              key={type}
              onClick={() => setReportType(type)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-205 ${
                reportType === type
                  ? 'bg-indigo-650 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:flex-none">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl text-sm pl-10 pr-4 py-2 text-white focus:outline-none focus:border-indigo-500 w-full"
            />
          </div>
          <button
            onClick={fetchReport}
            disabled={loading}
            className="btn-primary"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Filter className="w-4 h-4" />}
            Filter
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card p-5 hover:border-slate-800 transition-colors">
            <div className="flex justify-between items-start mb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-450">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{stats.total_present}</p>
            <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">Total Present</p>
          </div>

          <div className="card p-5 hover:border-slate-800 transition-colors">
            <div className="flex justify-between items-start mb-3">
              <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center text-warning">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{stats.total_late}</p>
            <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">Late Arrivals</p>
          </div>

          <div className="card p-5 hover:border-slate-800 transition-colors">
            <div className="flex justify-between items-start mb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-450">
                <TrendingDown className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">{stats.total_early}</p>
            <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">Early Departures</p>
          </div>

          <div className="card p-5 hover:border-slate-800 transition-colors">
            <div className="flex justify-between items-start mb-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                <Home className="w-5 h-5" />
              </div>
            </div>
            <p className="text-2xl font-bold text-white">
              {stats.total_wfh !== undefined ? stats.total_wfh : 0}
            </p>
            <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">WFH Sessions</p>
          </div>
        </div>
      )}

      {/* Table Section */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            <p className="text-sm">Fetching attendance records...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-850 bg-slate-950/50">
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Employee</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Department</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Date</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Check In</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Check Out</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Work Mode</th>
                  <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {data.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-500 text-sm">
                      <div className="flex flex-col items-center gap-2">
                        <AlertCircle className="w-6 h-6 text-slate-600" />
                        <span>No records found for the selected dates.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  data.map((row, i) => (
                    <tr key={i} className="hover:bg-slate-800/20 transition-colors">
                      <td className="p-4">
                        <div className="font-semibold text-white">{row.full_name}</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">{row.emp_code}</div>
                      </td>
                      <td className="p-4 text-sm text-slate-300">{row.department || '—'}</td>
                      <td className="p-4 text-sm text-slate-300">
                        {row.attendance_date ? new Date(row.attendance_date).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-4 text-sm text-slate-300 font-mono">{row.check_in_time || '—'}</td>
                      <td className="p-4 text-sm text-slate-300 font-mono">{row.check_out_time || '—'}</td>
                      <td className="p-4 text-sm">
                        {row.work_mode === 'wfh' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400">
                            <Home className="w-3.5 h-3.5" />
                            WFH
                          </span>
                        )}
                        {row.work_mode === 'field' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400">
                            <Briefcase className="w-3.5 h-3.5" />
                            Field
                          </span>
                        )}
                        {(!row.work_mode || row.work_mode === 'office') && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400">
                            <Building className="w-3.5 h-3.5" />
                            Office
                          </span>
                        )}
                      </td>
                      <td className="p-4 space-y-1">
                        <div className="flex flex-wrap gap-1.5">
                          {row.is_late ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400">
                              Late
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400">
                              On Time
                            </span>
                          )}
                          {row.is_early_departure && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-500/10 text-rose-450">
                              Early Departure
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
