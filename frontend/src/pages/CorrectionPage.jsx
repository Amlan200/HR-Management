import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Clock,
  FileText,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle,
  Inbox,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';

export default function CorrectionPage() {
  const [form, setForm] = useState({
    attendance_date: new Date().toISOString().split('T')[0],
    attendance_type: 'check_in',
    reason: '',
  });
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    fetchCorrections();
  }, []);

  const fetchCorrections = async () => {
    setFetching(true);
    try {
      const res = await api.get('/corrections/my');
      setCorrections(res.data.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch request history.');
    } finally {
      setFetching(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.reason.trim()) {
      toast.error('Please enter a reason for the request.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/corrections', form);
      toast.success('Correction request submitted!');
      setForm((f) => ({ ...f, reason: '' }));
      fetchCorrections();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit request.');
    } finally {
      setLoading(false);
    }
  };

  const statusBadges = {
    pending: (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400">
        Pending
      </span>
    ),
    approved: (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-450">
        Approved
      </span>
    ),
    rejected: (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-500/10 text-rose-450">
        Rejected
      </span>
    ),
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      className="space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white font-sans font-bold">Attendance Correction</h2>
        <p className="text-sm text-slate-400">
          Missed marking check-in or check-out? Submit correction requests for review.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form */}
        <div className="card p-6 lg:col-span-1 space-y-4">
          <div>
            <h3 className="font-semibold text-white">New Request</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Submit detail correction for any single attendance log
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Date</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={form.attendance_date}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setForm((f) => ({ ...f, attendance_date: e.target.value }))}
                  required
                  className="bg-slate-950 border border-slate-800 rounded-xl text-sm pl-10 pr-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 w-full"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Type</label>
              <div className="relative">
                <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  value={form.attendance_type}
                  onChange={(e) => setForm((f) => ({ ...f, attendance_type: e.target.value }))}
                  className="bg-slate-950 border border-slate-800 rounded-xl text-sm pl-10 pr-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 w-full appearance-none"
                >
                  <option value="check_in">Check In</option>
                  <option value="check_out">Check Out</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Reason</label>
              <textarea
                rows={4}
                value={form.reason}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                placeholder="Explain the reason for correction..."
                required
                className="bg-slate-950 border border-slate-800 rounded-xl text-sm px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 w-full resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center py-2.5 hover:scale-102"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Request...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Request
                </>
              )}
            </button>
          </form>
        </div>

        {/* History */}
        <div className="card lg:col-span-2 overflow-hidden flex flex-col min-h-[300px]">
          <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/40">
            <h3 className="font-semibold text-white">Request History</h3>
            <p className="text-xs text-slate-400">View and track status of your submitted corrections</p>
          </div>

          <div className="flex-1">
            {fetching ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-450 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                <span className="text-xs">Loading requests...</span>
              </div>
            ) : corrections.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-550 gap-3">
                <Inbox className="w-8 h-8 text-slate-700" />
                <span className="text-sm">No correction requests found</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-850 bg-slate-950/40">
                      <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Date</th>
                      <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Type</th>
                      <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Reason</th>
                      <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Status</th>
                      <th className="p-4 text-xs font-semibold text-slate-350 uppercase tracking-wider">Review Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {corrections.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="p-4 text-sm text-white">
                          {new Date(c.attendance_date).toLocaleDateString()}
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                              c.attendance_type === 'check_in'
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : 'bg-amber-500/10 text-amber-400'
                            }`}
                          >
                            {c.attendance_type === 'check_in' ? 'Check In' : 'Check Out'}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-slate-400 max-w-[200px] truncate" title={c.reason}>
                          {c.reason}
                        </td>
                        <td className="p-4">{statusBadges[c.status] || c.status}</td>
                        <td className="p-4 text-xs text-slate-550 max-w-[150px] truncate" title={c.review_note}>
                          {c.review_note || <span className="text-slate-700">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
