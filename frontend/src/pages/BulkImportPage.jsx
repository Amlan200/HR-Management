import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Upload,
  Download,
  Info,
  FileSpreadsheet,
  FileText,
  AlertCircle,
  CheckCircle,
  Loader2,
  Table,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';

const TEMPLATE_HEADERS = [
  'full_name',
  'email',
  'phone',
  'address',
  'department_name',
  'designation',
  'date_of_joining',
  'salary_grade_name',
  'bank_account_number',
  'pan_number',
  'emergency_contact_name',
  'emergency_contact_phone',
  'emergency_contact_relationship',
];

export default function BulkImportPage() {
  const [activeTab, setActiveTab] = useState('import');
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportFormat, setExportFormat] = useState('xlsx');
  const fileRef = useRef(null);

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) processFile(f);
  };

  const handleFileSelect = (e) => {
    const f = e.target.files[0];
    if (f) processFile(f);
  };

  const processFile = (f) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
    ];
    if (!allowed.includes(f.type) && !f.name.match(/\.(xlsx|xls|csv)$/i)) {
      toast.error('Format unsupported. Please upload Excel (.xlsx, .xls) or CSV files.');
      return;
    }
    setFile(f);
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: 'binary' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { defval: '' });
        setPreview(data.slice(0, 5));
        toast.success(`Parsed ${data.length} rows successfully.`);
      } catch (err) {
        toast.error('Failed to parse file contents.');
      }
    };
    reader.readAsBinaryString(f);
  };

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/employees/bulk-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data.data || res.data);
      toast.success('Onboarding process finished!');
    } catch (err) {
      setImportResult({
        success: false,
        error: err.response?.data?.message || 'Import failed. Check columns syntax.',
      });
      toast.error('Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    try {
      const ws = XLSX.utils.aoa_to_sheet([
        TEMPLATE_HEADERS,
        [
          'John Doe',
          'john@company.com',
          '+91 9876543210',
          '123 Corporate Road, Tech Park, Bengaluru',
          'Engineering',
          'Software Engineer',
          '2026-01-15',
          'E1',
          '12345678901',
          'ABCDE1234F',
          'Jane Doe',
          '+91 9876543211',
          'Spouse',
        ],
      ]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Employees');
      XLSX.writeFile(wb, 'employee_onboarding_template.xlsx');
      toast.success('Template downloaded.');
    } catch {
      toast.error('Could not generate sheet template.');
    }
  };

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const res = await api.get('/employees?limit=10000&status=');
      const employees = res.data.data || res.data || [];

      if (exportFormat === 'xlsx' || exportFormat === 'csv') {
        const rows = employees.map((e) => ({
          'Employee ID': e.employee_id,
          'Full Name': e.full_name,
          'Email': e.email,
          'Phone': e.phone || '',
          'Department': e.department_name || '',
          'Designation': e.designation || '',
          'Date of Joining': e.date_of_joining ? e.date_of_joining.split('T')[0] : '',
          'Salary Grade': e.salary_grade_name || '',
          'Status': e.status,
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Employees');
        XLSX.writeFile(wb, `employees_export_${dateTag()}.${exportFormat}`);
        toast.success(`Exported as ${exportFormat.toUpperCase()}!`);
      } else if (exportFormat === 'pdf') {
        const doc = new jsPDF({ orientation: 'landscape' });
        doc.setFontSize(16);
        doc.text('Employee Directory Report', 14, 16);
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);
        autoTable(doc, {
          startY: 28,
          head: [['ID', 'Full Name', 'Email', 'Department', 'Designation', 'Joined', 'Status']],
          body: employees.map((e) => [
            e.employee_id || '',
            e.full_name || '',
            e.email || '',
            e.department_name || '',
            e.designation || '',
            e.date_of_joining ? e.date_of_joining.split('T')[0] : '',
            e.status || '',
          ]),
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [241, 245, 249] },
          theme: 'striped',
        });
        doc.save(`employees_export_${dateTag()}.pdf`);
        toast.success('Exported as PDF!');
      }
    } catch (err) {
      toast.error('Export failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setExportLoading(false);
    }
  };

  const dateTag = () => new Date().toISOString().split('T')[0];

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
        <h1 className="text-2xl font-bold text-white tracking-tight">Onboarding &amp; Export</h1>
        <p className="text-sm text-slate-400 mt-1">
          Bulk import rosters via spreadsheets or export employee metrics registers.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'import', label: 'Bulk Import', icon: Upload },
          { key: 'export', label: 'Export Database', icon: Download },
        ].map((t) => {
          const TabIcon = t.icon;
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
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
        {activeTab === 'import' && (
          <div className="space-y-6">
            {/* Guide Card */}
            <div className="card p-5 border-indigo-500/20 bg-indigo-500/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Info size={16} className="text-indigo-400" /> Onboarding Instructions
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed max-w-lg">
                  To import, download our template spreadsheet, populate the rows matching designated column
                  codes exactly, and drag the completed file below.
                </p>
              </div>
              <button onClick={downloadTemplate} className="btn-primary text-xs py-2 shrink-0">
                <Download size={12} /> Excel Template
              </button>
            </div>

            {/* Required column badges */}
            <div className="card p-4 border-slate-800">
              <h4 className="text-xs font-bold text-slate-500 mb-2.5 uppercase tracking-wider">Required Column Codes</h4>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {TEMPLATE_HEADERS.map((h) => (
                  <span key={h} className="bg-slate-900 border border-slate-850 px-2 py-0.5 rounded text-indigo-400">
                    {h}
                  </span>
                ))}
              </div>
            </div>

            {/* Drag drop zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleFileDrop}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-indigo-500 bg-indigo-500/5 scale-[0.99]'
                  : 'border-slate-800 bg-slate-900/10 hover:border-slate-700'
              }`}
            >
              <Upload size={36} className="mx-auto text-slate-500 mb-3" />
              {file ? (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">{file.name}</p>
                  <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB — click to replace</p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">Drag &amp; drop file here, or click to browse</p>
                  <p className="text-xs text-slate-500">Supports .xlsx, .xls, .csv</p>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>

            {/* Preview table */}
            {preview.length > 0 && (
              <div className="card border-slate-800 overflow-hidden space-y-4">
                <div className="p-5 border-b border-slate-850 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-white">Previewing First 5 Rows</h3>
                    <p className="text-xs text-slate-500">Review structure alignment before running DB write.</p>
                  </div>
                  <button onClick={handleImport} disabled={importing} className="btn-primary text-xs py-2">
                    {importing ? <Loader2 size={12} className="animate-spin" /> : null}
                    Start Import
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-xs text-slate-400">
                    <thead className="bg-slate-950 text-slate-500 uppercase font-semibold">
                      <tr>
                        {Object.keys(preview[0] || {}).map((col) => (
                          <th key={col} className="px-4 py-2.5">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {preview.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/10">
                          {Object.values(row).map((val, colIdx) => (
                            <td key={colIdx} className="px-4 py-2 text-slate-300 font-medium truncate max-w-xs">
                              {String(val)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Import results feedback */}
            {importResult && (
              <div
                className={`p-4 rounded-xl border ${
                  importResult.error
                    ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                }`}
              >
                {importResult.error ? (
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <AlertCircle size={14} /> {importResult.error}
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    <p className="font-bold flex items-center gap-1.5">
                      <CheckCircle size={14} className="text-emerald-400" /> Onboarding Complete
                    </p>
                    <p>Successfully imported: <strong className="text-white">{importResult.success_count || importResult.imported}</strong> profiles.</p>
                    {importResult.error_count > 0 && (
                      <div className="text-rose-400 space-y-1 border-t border-rose-950/20 pt-2 mt-2">
                        <p className="font-bold">Errors encountered ({importResult.error_count} rows failed):</p>
                        {importResult.errors?.slice(0, 3).map((e, i) => (
                          <p key={i} className="text-[11px]">
                            • Row {e.row}: {e.message}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'export' && (
          <div className="card p-6 border-slate-800 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white">Export Directory</h3>
              <p className="text-xs text-slate-400 mt-1">Download complete employee registry data in selected format.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { value: 'xlsx', title: 'Excel Format', icon: FileSpreadsheet, desc: 'Excel spreadsheet with headers' },
                { value: 'csv', title: 'CSV Flat', icon: Table, desc: 'Universal raw CSV encoding' },
                { value: 'pdf', title: 'PDF Landscape', icon: FileText, desc: 'Print-ready report structure' },
              ].map((fmt) => {
                const FmtIcon = fmt.icon;
                const isSelected = exportFormat === fmt.value;
                return (
                  <div
                    key={fmt.value}
                    onClick={() => setExportFormat(fmt.value)}
                    className={`border rounded-2xl p-5 text-center cursor-pointer transition-all select-none ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/5 ring-2 ring-indigo-500/20'
                        : 'border-slate-800 bg-slate-900/20 hover:border-slate-750'
                    }`}
                  >
                    <FmtIcon size={24} className={`mx-auto mb-2 ${isSelected ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <p className="text-xs font-bold text-white">{fmt.title}</p>
                    <p className="text-[10px] text-slate-500 mt-1">{fmt.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-slate-950 rounded-xl border border-slate-850 text-xs text-slate-500 flex gap-2">
              <Info size={16} className="shrink-0 text-slate-600 mt-0.5" />
              Sensitive payroll data (bank account detail, PAN number) is omitted from directory export files to prevent info leakage.
            </div>

            <button
              onClick={handleExport}
              disabled={exportLoading}
              className="btn-primary py-2.5 text-xs w-full justify-center"
            >
              {exportLoading ? (
                <Loader2 size={12} className="animate-spin text-white" />
              ) : (
                <Download size={12} />
              )}
              Export Roster Database
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
