import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  FileSpreadsheet,
  Calendar,
  Lock,
  Loader2,
  TrendingDown,
  Building,
  UserPlus,
  Coins,
  ShieldCheck,
  Download,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api/axiosInstance';

const REPORTS = [
  {
    id: 'payroll-summary',
    title: 'Monthly Payroll Summary',
    description: 'All employee earnings, deductions, and net pay for the month.',
    icon: Coins,
    iconColor: 'text-emerald-400 bg-emerald-500/10',
    endpoint: '/reports/payroll-summary',
    formats: ['pdf', 'excel'],
    params: ['month', 'year'],
  },
  {
    id: 'attendance-register',
    title: 'Attendance Register',
    description: 'Month-wise attendance records for all employees.',
    icon: FileCheckIcon,
    iconColor: 'text-indigo-400 bg-indigo-500/10',
    endpoint: '/reports/attendance-register',
    formats: ['excel'],
    params: ['month', 'year'],
  },
  {
    id: 'leave-balance',
    title: 'Leave Balance Sheet',
    description: 'Current leave balances and utilization for all employees.',
    icon: Calendar,
    iconColor: 'text-amber-400 bg-amber-500/10',
    endpoint: '/reports/leave-balance',
    formats: ['excel'],
    params: ['year'],
  },
  {
    id: 'epf-challan',
    title: 'EPF Challan (ECR)',
    description: 'EPF contribution data in ECR format for filing.',
    icon: Building,
    iconColor: 'text-violet-400 bg-violet-500/10',
    endpoint: '/reports/epf-challan',
    formats: ['excel'],
    params: ['month', 'year'],
  },
  {
    id: 'esi-challan',
    title: 'ESI Challan',
    description: 'ESI employee and employer contribution details.',
    icon: ShieldCheck,
    iconColor: 'text-teal-400 bg-teal-500/10',
    endpoint: '/reports/esi-challan',
    formats: ['excel'],
    params: ['month', 'year'],
  },
  {
    id: 'form16-summary',
    title: 'Form 16 Part B Summary',
    description: 'Annual TDS and salary breakdown for IT filing.',
    icon: FileText,
    iconColor: 'text-rose-400 bg-rose-500/10',
    endpoint: '/reports/form16-summary',
    formats: ['pdf'],
    params: ['year'],
  },
  {
    id: 'new-joiners',
    title: 'New Joiners Report',
    description: 'List of all new employees who joined in the selected month.',
    icon: UserPlus,
    iconColor: 'text-pink-400 bg-pink-500/10',
    endpoint: '/reports/new-joiners',
    formats: ['excel'],
    params: ['month', 'year'],
  },
  {
    id: 'attrition',
    title: 'Attrition Report',
    description: 'Employees who left or were terminated in the selected period.',
    icon: TrendingDown,
    iconColor: 'text-slate-400 bg-slate-500/10',
    endpoint: '/reports/attrition',
    formats: ['excel'],
    params: ['month', 'year'],
  },
];

function FileCheckIcon(props) {
  return <FileText {...props} />;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function ReportsPage() {
  const { user } = useAuth();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [downloading, setDownloading] = useState({});

  if (!['admin', 'hr_manager', 'manager'].includes(user?.role)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
          <Lock size={24} />
        </div>
        <h2 className="text-xl font-bold text-white">Access Denied</h2>
        <p className="text-sm text-slate-400 max-w-sm">
          Compliance and payroll reports are restricted to HR managers and administrators.
        </p>
      </div>
    );
  }

  const years = [];
  for (let y = now.getFullYear(); y >= 2020; y--) years.push(y);

  const downloadReport = async (report, format) => {
    const key = `${report.id}-${format}`;
    setDownloading((prev) => ({ ...prev, [key]: true }));
    try {
      const params = new URLSearchParams({ format });
      if (report.params.includes('month')) params.set('month', selectedMonth);
      if (report.params.includes('year')) params.set('year', selectedYear);

      const response = await api.get(`${report.endpoint}?${params.toString()}`, {
        responseType: 'blob',
      });

      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const mime =
        format === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const blob = new Blob([response.data], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.id}_${selectedYear}_${selectedMonth}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`${report.title} downloaded successfully!`);
    } catch (err) {
      toast.error('Download failed. Report might not be generated for this cycle.');
    } finally {
      setDownloading((prev) => ({ ...prev, [key]: false }));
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
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">System Reports</h1>
        <p className="text-sm text-slate-400 mt-1">
          Download operational records, compliance EPF spreadsheets, and attrition sheets.
        </p>
      </div>

      {/* Date Controls */}
      <div className="card p-5 border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="space-y-1">
            <label htmlFor="rep-month" className="label text-[10px] uppercase font-bold text-slate-500">Month</label>
            <select
              id="rep-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="input text-xs py-2 bg-slate-800 w-full sm:w-40"
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="rep-year" className="label text-[10px] uppercase font-bold text-slate-500">Year</label>
            <select
              id="rep-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="input text-xs py-2 bg-slate-800 w-full sm:w-28"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-850 px-4 py-3.5 rounded-xl text-xs text-slate-400 flex items-center gap-2 select-none self-center">
          <Calendar size={14} className="text-indigo-400" />
          Active Context: <strong className="text-white">{MONTHS[selectedMonth - 1]} {selectedYear}</strong>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {REPORTS.map((report) => {
          const ReportIcon = report.icon;
          return (
            <div
              key={report.id}
              className="card p-5 border-slate-800 flex flex-col justify-between gap-4 hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${report.iconColor}`}>
                  <ReportIcon size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-white text-sm">{report.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{report.description}</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-850 pt-3">
                {report.formats.includes('excel') && (
                  <button
                    onClick={() => downloadReport(report, 'excel')}
                    disabled={!!downloading[`${report.id}-excel`]}
                    className="btn-secondary text-[11px] py-1.5 px-3 border border-slate-800 hover:border-slate-700 flex items-center gap-1 bg-slate-850"
                  >
                    {downloading[`${report.id}-excel`] ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <FileSpreadsheet size={12} className="text-emerald-400" />
                    )}
                    Excel
                  </button>
                )}

                {report.formats.includes('pdf') && (
                  <button
                    onClick={() => downloadReport(report, 'pdf')}
                    disabled={!!downloading[`${report.id}-pdf`]}
                    className="btn-secondary text-[11px] py-1.5 px-3 border border-slate-800 hover:border-slate-700 flex items-center gap-1 bg-slate-850"
                  >
                    {downloading[`${report.id}-pdf`] ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Download size={12} className="text-rose-400" />
                    )}
                    PDF Summary
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer log note */}
      <p className="text-[10px] text-slate-500 text-center font-mono">
        🔒 All exports are archived in the audit logs. Active Authority:{' '}
        <span className="text-slate-400 font-bold">{user?.role?.toUpperCase()}</span>
      </p>
    </motion.div>
  );
}
