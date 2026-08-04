import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Banknote,
  Users,
  Coins,
  Calendar,
  ChevronDown,
  ChevronUp,
  Play,
  CheckCircle,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Settings,
  Scale,
  Loader2,
  Lock,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import Badge from '../components/ui/Badge';

const STATUS_COLORS = {
  draft: 'inactive',
  pending_approval: 'pending',
  approved: 'active',
  disbursed: 'admin',
};

const fmt = (n) => '₹' + parseFloat(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

export default function PayrollPage() {
  const [tab, setTab] = useState('runs');
  const [runs, setRuns] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newMonth, setNewMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [createLoading, setCreateLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [runsRes, sumRes] = await Promise.all([
        api.get('/payroll/runs'),
        api.get('/payroll/summary'),
      ]);
      setRuns(runsRes.data.data || []);
      setSummary(sumRes.data.data || null);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load payroll parameters.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateRun = async () => {
    setCreateLoading(true);
    try {
      const res = await api.post('/payroll/runs', { run_month: newMonth });
      toast.success(`Payroll run initialized for ${newMonth}!`);
      fetchData();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to create payroll run');
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Payroll Processing</h1>
        <p className="text-sm text-slate-400 mt-1">
          Execute runs, review employee salary structures, and manage tax parameters.
        </p>
      </div>

      {/* Summary Stat Grid */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Runs', value: summary.total_runs || 0, icon: Calendar, color: 'text-indigo-400' },
            { label: 'Employee-Months', value: summary.total_employee_months || 0, icon: Users, color: 'text-emerald-400' },
            { label: 'Total Disbursed', value: fmt(summary.disbursed_amount), icon: Banknote, color: 'text-violet-400', isLarge: true },
            { label: 'Last Completed Slot', value: summary.last_run_month || '—', icon: Coins, color: 'text-amber-400' },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={i} className="card p-5 flex items-center justify-between border-slate-800">
                <div>
                  <p className="text-xs font-semibold text-slate-400">{item.label}</p>
                  <p className={`text-2xl font-black mt-1 ${item.color} ${item.isLarge ? 'text-lg sm:text-2xl' : ''}`}>
                    {item.value}
                  </p>
                </div>
                <div className="w-11 h-11 bg-slate-800/60 rounded-xl flex items-center justify-center text-slate-500 border border-slate-800">
                  <Icon size={20} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'runs', label: 'Payroll Runs', icon: Calendar },
          { key: 'structures', label: 'Salary Structures', icon: Settings },
          { key: 'pt', label: 'Professional Tax Slabs', icon: Scale },
        ].map((t) => {
          const TabIcon = t.icon;
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <TabIcon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {tab === 'runs' && (
          <div className="space-y-6">
            {/* Create new payroll run card */}
            <div className="card p-5 border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">Initialize New Payroll Month</h3>
                <p className="text-xs text-slate-500">Generate draft payroll for a monthly work cycle.</p>
              </div>

              <div className="flex gap-2 shrink-0">
                <input
                  type="month"
                  value={newMonth}
                  onChange={(e) => setNewMonth(e.target.value)}
                  className="input text-xs py-2 w-auto bg-slate-800"
                />
                <button onClick={handleCreateRun} disabled={createLoading} className="btn-primary text-xs py-2">
                  {createLoading ? <Loader2 size={12} className="animate-spin text-white" /> : <Plus size={12} />}
                  Create Run
                </button>
              </div>
            </div>

            {/* Runs list */}
            {loading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="animate-spin text-indigo-500" size={32} />
              </div>
            ) : (
              <div className="space-y-4">
                {runs.map((run) => (
                  <PayrollRunCard key={run.id} run={run} onRefresh={fetchData} />
                ))}
                {runs.length === 0 && (
                  <div className="text-center py-20 text-slate-500 card border-slate-850">
                    No runs records. Execute new payroll month above.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'structures' && <SalaryStructuresTab />}
        {tab === 'pt' && <ProfessionalTaxTab />}
      </div>
    </motion.div>
  );
}

// ─── PAYROLL RUN CARD ─────────────────────────────────────────────────────────
function PayrollRunCard({ run, onRefresh }) {
  const [expanded, setExpanded] = useState(false);
  const [payslips, setPayslips] = useState([]);
  const [loadingPayslips, setLoadingPayslips] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [search, setSearch] = useState('');
  const eventSourceRef = useRef(null);

  const fetchPayslips = async () => {
    setLoadingPayslips(true);
    try {
      const res = await api.get(`/payroll/runs/${run.id}/payslips?limit=100`);
      setPayslips(res.data.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoadingPayslips(false);
  };

  const handleExpand = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) fetchPayslips();
  };

  const runPayroll = () => {
    setProcessing(true);
    setProgress({ processed: 0, total: 0, failed: 0, errors: [] });

    const token = localStorage.getItem('hr_token'); // Match authContext
    const es = new EventSource(
      `http://localhost:5000/api/payroll/runs/${run.id}/process?token=${token}`
    );
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      const data = JSON.parse(e.data);
      setProgress(data);
      if (data.type === 'complete' || data.type === 'error') {
        es.close();
        setProcessing(false);
        onRefresh();
        fetchPayslips();
        if (data.type === 'complete') toast.success('Payroll run calculation completed successfully!');
        else toast.error('Payroll calculation aborted due to errors.');
      }
    };
    es.onerror = () => {
      es.close();
      setProcessing(false);
      toast.error('SSE connection lost.');
    };
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) eventSourceRef.current.close();
    };
  }, []);

  const handleAction = async (action, note = '') => {
    try {
      // Endpoint is POST /runs/:runId/action
      await api.post(`/payroll/runs/${run.id}/action`, { action, note });
      toast.success(`Payroll ${action}d successfully!`);
      onRefresh();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Action execution failed.');
    }
  };

  const downloadBankSheet = () => {
    window.open(`http://localhost:5000/api/payroll/runs/${run.id}/bank-sheet`, '_blank');
  };

  const filteredPayslips = payslips.filter(
    (p) =>
      !search ||
      p.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.emp_code?.includes(search)
  );

  const statusLabel = {
    draft: '📝 Draft',
    pending_approval: '⏳ Pending Approval',
    approved: '✅ Approved',
    disbursed: '💸 Disbursed',
  };

  return (
    <div className={`card overflow-hidden border-slate-800 ${run.locked_at ? 'border-indigo-500/20' : ''}`}>
      {/* Summary header click */}
      <div
        className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-900/60 select-none transition-colors"
        onClick={handleExpand}
      >
        <div className="flex items-center gap-3">
          <span className="text-lg font-black text-white">{run.run_month}</span>
          <Badge type={STATUS_COLORS[run.status]} label={statusLabel[run.status] || run.status} />
          {run.locked_at && (
            <span className="badge badge-inactive text-[10px] font-semibold flex items-center gap-1">
              <Lock size={10} /> Locked
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
          <span>👥 {run.total_employees || 0} employees</span>
          <span>Gross: <strong className="text-slate-200">{fmt(run.total_gross)}</strong></span>
          <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold px-2 py-0.5 rounded">
            Net: {fmt(run.total_net)}
          </span>
          <span>{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="border-t border-slate-850 overflow-hidden"
          >
            <div className="p-5 space-y-6">
              {/* Action buttons bar */}
              <div className="flex flex-wrap gap-2 pt-1">
                {!run.locked_at && (
                  <button
                    className="btn-primary text-xs py-2"
                    onClick={runPayroll}
                    disabled={processing}
                  >
                    <Play size={12} /> {processing ? 'Calculating...' : 'Run Payroll'}
                  </button>
                )}

                {run.status === 'draft' && !processing && (
                  <button
                    className="btn-secondary text-xs py-2"
                    onClick={() => handleAction('submit')}
                  >
                    📤 Submit for Approval
                  </button>
                )}

                {run.status === 'pending_approval' && (
                  <>
                    <button
                      className="btn-success text-xs py-2"
                      onClick={() => handleAction('approve')}
                    >
                      <CheckCircle size={12} className="text-emerald-400" /> Approve
                    </button>
                    <button
                      className="btn-danger text-xs py-2"
                      onClick={() => handleAction('reject', 'Revisions requested')}
                    >
                      ❌ Reject
                    </button>
                  </>
                )}

                {run.status === 'approved' && (
                  <button
                    className="btn-secondary text-xs py-2"
                    onClick={() => handleAction('disburse')}
                  >
                    💸 Disburse Payroll
                  </button>
                )}

                {(run.status === 'approved' || run.status === 'disbursed') && (
                  <button
                    className="btn-secondary text-xs py-2 border border-slate-700 hover:border-slate-500"
                    onClick={downloadBankSheet}
                  >
                    <FileSpreadsheet size={12} className="text-indigo-400" /> Bank Sheet
                  </button>
                )}
              </div>

              {/* Progress Panel */}
              {progress && (
                <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="flex items-center gap-1.5">
                      {progress.type === 'complete' ? (
                        <span className="text-emerald-400">Complete</span>
                      ) : progress.type === 'error' ? (
                        <span className="text-rose-400">Error</span>
                      ) : (
                        <>
                          <Loader2 size={12} className="animate-spin text-indigo-400" />
                          Processing {progress.processed || 0} / {progress.total || '...'}
                        </>
                      )}
                    </span>
                    {progress.failed > 0 && (
                      <span className="text-rose-400 font-bold">{progress.failed} errors</span>
                    )}
                  </div>

                  {progress.total > 0 && (
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.round(
                            ((progress.processed || 0) / progress.total) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  )}

                  {progress.current && <p className="text-[10px] text-slate-500">Active ID: {progress.current}</p>}

                  {progress.type === 'complete' && (
                    <div className="text-[11px] text-emerald-400 flex gap-4 font-mono font-bold">
                      <span>✓ {progress.processed} processed</span>
                      <span>Total Net: {fmt(progress.totalNet)}</span>
                    </div>
                  )}

                  {progress.errors?.length > 0 && (
                    <details className="text-[10px] text-rose-300 font-mono space-y-1">
                      <summary className="cursor-pointer font-bold hover:text-white">
                        Review logs ({progress.errors.length})
                      </summary>
                      <ul className="pl-4 list-disc space-y-1 pt-1 max-h-24 overflow-y-auto">
                        {progress.errors.map((e, idx) => (
                          <li key={idx}>
                            <strong>{e.employee}</strong>: {e.error}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}

              {/* Payslips lists */}
              {loadingPayslips ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="animate-spin text-indigo-500" />
                </div>
              ) : payslips.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Filter payslips..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input text-xs pl-9 py-1.5"
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 self-center">
                      Showing {filteredPayslips.length} of {payslips.length} slips
                    </span>
                  </div>

                  <div className="border border-slate-850 rounded-xl overflow-hidden">
                    <table className="min-w-full divide-y divide-slate-850 text-left text-xs">
                      <thead className="bg-slate-950 text-slate-400 font-semibold">
                        <tr>
                          <th className="px-4 py-3">Employee</th>
                          <th className="px-4 py-3">Dept</th>
                          <th className="px-4 py-3">Attendance</th>
                          <th className="px-4 py-3">Gross</th>
                          <th className="px-4 py-3">Deductions</th>
                          <th className="px-4 py-3">Net Pay</th>
                          <th className="px-4 py-3 text-right">Payslip</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850 text-slate-300">
                        {filteredPayslips.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-900/40">
                            <td className="px-4 py-3">
                              <p className="font-bold text-white leading-tight">{p.full_name}</p>
                              <p className="text-[10px] text-slate-500 font-mono mt-0.5">{p.emp_code}</p>
                            </td>
                            <td className="px-4 py-3">{p.department_name || '—'}</td>
                            <td className="px-4 py-3 font-mono">
                              {p.present_days} / {p.working_days}d
                            </td>
                            <td className="px-4 py-3 font-mono">{fmt(p.gross_salary)}</td>
                            <td className="px-4 py-3 font-mono text-rose-400">
                              -{fmt(p.total_deductions)}
                            </td>
                            <td className="px-4 py-3 font-bold text-emerald-400 font-mono">
                              {fmt(p.net_salary)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <a
                                href={`http://localhost:5000/api/payroll/payslips/${p.id}/pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary py-1 px-2.5 text-[10px] inline-flex items-center gap-1 border border-slate-700"
                              >
                                <FileText size={10} /> PDF
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-500 text-xs italic">
                  No calculated payslips in this run. Click "Run Payroll" to compute.
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── SALARY STRUCTURES TAB ────────────────────────────────────────────────────
function SalaryStructuresTab() {
  const [structures, setStructures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    employee_id: '',
    effective_from: new Date().toISOString().split('T')[0],
    ctc_annual: '',
    basic_pay_monthly: '',
    hra_monthly: '',
    conveyance_allowance: 1600,
    medical_allowance: 1250,
    special_allowance: 0,
    variable_pay_pct: 0,
    city_type: 'metro',
  });
  const [search, setSearch] = useState('');

  const fetchStructures = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll/structures?search=${search}`);
      setStructures(res.data.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [search]);

  const fetchEmployees = async () => {
    try {
      const res = await api.get('/employees?limit=200');
      setEmployees(res.data.data || res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchStructures();
    fetchEmployees();
  }, []);

  const handleBasicChange = (basic) => {
    const b = parseFloat(basic) || 0;
    const hra = form.city_type === 'metro' ? b * 0.5 : b * 0.4;
    const totalFixed =
      b + hra + parseFloat(form.conveyance_allowance) + parseFloat(form.medical_allowance);
    const ctcMonthly = parseFloat(form.ctc_annual) / 12 || 0;
    const special = Math.max(0, ctcMonthly - totalFixed);
    setForm((f) => ({
      ...f,
      basic_pay_monthly: basic,
      hra_monthly: Math.round(hra),
      special_allowance: Math.round(special),
    }));
  };

  const handleCtcChange = (ctc) => {
    const monthly = (parseFloat(ctc) || 0) / 12;
    const basic = Math.round(monthly * 0.4); // 40% of monthly CTC as basic
    const hra = form.city_type === 'metro' ? Math.round(basic * 0.5) : Math.round(basic * 0.4);
    const fixed = basic + hra + parseFloat(form.conveyance_allowance) + parseFloat(form.medical_allowance);
    const special = Math.max(0, Math.round(monthly - fixed));
    setForm((f) => ({
      ...f,
      ctc_annual: ctc,
      basic_pay_monthly: basic,
      hra_monthly: hra,
      special_allowance: special,
    }));
  };

  const handleCityChange = (city) => {
    const basic = parseFloat(form.basic_pay_monthly) || 0;
    const hra = city === 'metro' ? Math.round(basic * 0.5) : Math.round(basic * 0.4);
    setForm((f) => ({ ...f, city_type: city, hra_monthly: hra }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.employee_id || !form.ctc_annual) {
      toast.error('Employee and CTC parameters are required');
      return;
    }
    try {
      await api.post('/payroll/structures', form);
      toast.success('Salary structure configured successfully!');
      setShowForm(false);
      fetchStructures();
      setForm({
        employee_id: '',
        effective_from: new Date().toISOString().split('T')[0],
        ctc_annual: '',
        basic_pay_monthly: '',
        hra_monthly: '',
        conveyance_allowance: 1600,
        medical_allowance: 1250,
        special_allowance: 0,
        variable_pay_pct: 0,
        city_type: 'metro',
      });
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save salary structure.');
    }
  };

  const grossMonthly = (s) =>
    parseFloat(s.basic_pay_monthly || 0) +
    parseFloat(s.hra_monthly || 0) +
    parseFloat(s.conveyance_allowance || 0) +
    parseFloat(s.medical_allowance || 0) +
    parseFloat(s.special_allowance || 0);

  return (
    <div className="space-y-6">
      {/* Filters row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex gap-2">
          <input
            type="text"
            className="input text-xs py-2 w-48 bg-slate-800"
            placeholder="Search employee..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button onClick={fetchStructures} className="btn-secondary text-xs py-2">
            Search
          </button>
        </div>
        <button onClick={() => setShowForm((s) => !s)} className="btn-primary text-xs py-2">
          {showForm ? '✕ Close' : <><Plus size={12} /> Configure Structure</>}
        </button>
      </div>

      {/* Structure form */}
      {showForm && (
        <form onSubmit={handleSave} className="card p-6 border-slate-800 space-y-6">
          <h3 className="text-sm font-bold text-white">Salary Configurator</h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label text-xs">Employee *</label>
              <select
                className="input text-xs py-2 bg-slate-800"
                value={form.employee_id}
                onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))}
                required
              >
                <option value="">Select Employee...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} ({e.employee_id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-xs">Effective From</label>
              <input
                type="date"
                className="input text-xs py-2"
                value={form.effective_from}
                onChange={(e) => setForm((f) => ({ ...f, effective_from: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="label text-xs">City Class</label>
              <select
                className="input text-xs py-2 bg-slate-800"
                value={form.city_type}
                onChange={(e) => handleCityChange(e.target.value)}
              >
                <option value="metro">Metro (HRA 50% basic)</option>
                <option value="non_metro">Non-Metro (HRA 40% basic)</option>
              </select>
            </div>
            <div>
              <label className="label text-xs">Annual CTC (INR) *</label>
              <input
                type="number"
                className="input text-xs py-2"
                value={form.ctc_annual}
                onChange={(e) => handleCtcChange(e.target.value)}
                placeholder="600000"
                required
              />
            </div>
            <div>
              <label className="label text-xs">Basic Pay/Month</label>
              <input
                type="number"
                className="input text-xs py-2 font-mono"
                value={form.basic_pay_monthly}
                onChange={(e) => handleBasicChange(e.target.value)}
              />
            </div>
            <div>
              <label className="label text-xs">HRA/Month</label>
              <input
                type="number"
                className="input text-xs py-2 font-mono"
                value={form.hra_monthly}
                onChange={(e) => setForm((f) => ({ ...f, hra_monthly: e.target.value }))}
              />
            </div>
            <div>
              <label className="label text-xs">Conveyance Allowance</label>
              <input
                type="number"
                className="input text-xs py-2 font-mono"
                value={form.conveyance_allowance}
                onChange={(e) => setForm((f) => ({ ...f, conveyance_allowance: e.target.value }))}
              />
            </div>
            <div>
              <label className="label text-xs">Medical Allowance</label>
              <input
                type="number"
                className="input text-xs py-2 font-mono"
                value={form.medical_allowance}
                onChange={(e) => setForm((f) => ({ ...f, medical_allowance: e.target.value }))}
              />
            </div>
            <div>
              <label className="label text-xs">Special Allowance</label>
              <input
                type="number"
                className="input text-xs py-2 font-mono"
                value={form.special_allowance}
                onChange={(e) => setForm((f) => ({ ...f, special_allowance: e.target.value }))}
              />
            </div>
          </div>

          {form.basic_pay_monthly > 0 && (
            <div className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-3">
              <h4 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
                <TrendingUp size={14} /> Monthly Salary Breakdown Preview
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-500">Basic Pay</span>
                  <p className="font-semibold text-white font-mono mt-0.5">₹{parseFloat(form.basic_pay_monthly).toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-slate-500">HRA</span>
                  <p className="font-semibold text-white font-mono mt-0.5">₹{parseFloat(form.hra_monthly).toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-slate-500">Allowances</span>
                  <p className="font-semibold text-white font-mono mt-0.5">₹{(parseFloat(form.conveyance_allowance) + parseFloat(form.medical_allowance)).toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-slate-500">Special</span>
                  <p className="font-semibold text-white font-mono mt-0.5">₹{parseFloat(form.special_allowance).toLocaleString()}</p>
                </div>
                <div className="md:col-span-2 pt-2 border-t border-slate-900">
                  <span className="text-slate-500">Gross Monthly Pay</span>
                  <p className="text-sm font-bold text-emerald-400 font-mono mt-0.5">
                    ₹{grossMonthly(form).toLocaleString()}
                  </p>
                </div>
                <div className="md:col-span-2 pt-2 border-t border-slate-900">
                  <span className="text-slate-500">EPF Deductions (12%)</span>
                  <p className="text-sm font-bold text-rose-400 font-mono mt-0.5">
                    -₹{Math.round(Math.min(parseFloat(form.basic_pay_monthly), 15000) * 0.12).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-800">
            <button type="submit" className="btn-primary text-xs py-2 px-5">
              Save Configuration
            </button>
          </div>
        </form>
      )}

      {/* Structures list */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
          </div>
        ) : structures.length === 0 ? (
          <div className="py-20 text-center text-slate-500">
            No salary configurations found. Configure one above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-850 text-left text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs font-semibold uppercase">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Department</th>
                  <th className="px-6 py-4">Effective Date</th>
                  <th className="px-6 py-4">CTC Annual</th>
                  <th className="px-6 py-4">Basic</th>
                  <th className="px-6 py-4">HRA</th>
                  <th className="px-6 py-4">Gross/Month</th>
                  <th className="px-6 py-4">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-slate-300">
                {structures.map((s) => (
                  <tr key={s.id} className="table-row-hover">
                    <td className="px-6 py-4">
                      <p className="font-bold text-white leading-tight">{s.full_name}</p>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">{s.emp_code}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-400">{s.department_name || '—'}</td>
                    <td className="px-6 py-4 text-xs font-mono text-slate-500">
                      {new Date(s.effective_from).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-6 py-4 font-mono">{fmt(s.ctc_annual)}</td>
                    <td className="px-6 py-4 font-mono">{fmt(s.basic_pay_monthly)}</td>
                    <td className="px-6 py-4 font-mono">{fmt(s.hra_monthly)}</td>
                    <td className="px-6 py-4 font-bold text-white font-mono">{fmt(grossMonthly(s))}</td>
                    <td className="px-6 py-4 text-xs font-semibold capitalize text-indigo-400">
                      {s.city_type}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PROFESSIONAL TAX TAB ─────────────────────────────────────────────────────
function ProfessionalTaxTab() {
  const [slabs, setSlabs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/payroll/pt-slabs')
      .then((r) => {
        setSlabs(r.data.data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const stateGroups = slabs.reduce((acc, s) => {
    if (!acc[s.state]) acc[s.state] = [];
    acc[s.state].push(s);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-base font-bold text-white">Professional Tax Config</h3>
        <p className="text-xs text-slate-500">State specific tax brackets computed during monthly salary deduction.</p>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Object.entries(stateGroups).map(([state, stateSlabs]) => (
            <div key={state} className="card p-5 border-slate-800 space-y-4">
              <h4 className="font-bold text-indigo-400 border-b border-slate-850 pb-2 flex items-center gap-2">
                🏛 {state}
              </h4>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs text-slate-300">
                  <thead>
                    <tr className="text-slate-500 uppercase font-semibold">
                      <th className="pb-3">Min Salary</th>
                      <th className="pb-3">Max Salary</th>
                      <th className="pb-3">Tax/Month</th>
                      <th className="pb-3">Feb exception</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850">
                    {stateSlabs.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-900/30">
                        <td className="py-2.5 font-mono">₹{parseFloat(s.min_salary).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 font-mono">
                          {s.max_salary >= 999999999
                            ? 'No limit'
                            : '₹' + parseFloat(s.max_salary).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 font-semibold text-white font-mono">
                          ₹{parseFloat(s.monthly_tax).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 font-mono">
                          {s.is_feb_exception
                            ? '₹' + parseFloat(s.feb_tax).toLocaleString('en-IN')
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {Object.keys(stateGroups).length === 0 && (
            <div className="text-center py-12 text-slate-500 italic col-span-2">
              No tax slabs configured in database.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
