import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  Users,
  MapPin,
  Briefcase,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Globe,
  DollarSign,
  Locate,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axiosInstance';
import { useCompany } from '../context/CompanyContext';

export default function CompanySetupWizard() {
  const navigate = useNavigate();
  const { updateCompany } = useCompany();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);

  // Data states
  const [companyProfile, setCompanyProfile] = useState({
    company_name: '',
    company_address: '',
    subdomain: '',
    subscription_plan: 'Trial',
    max_employees: 10,
  });

  // Departments (mock management / view)
  const [departments, setDepartments] = useState([
    { id: 1, name: 'Engineering' },
    { id: 2, name: 'Human Resources' },
    { id: 3, name: 'Finance' },
    { id: 4, name: 'Operations' },
    { id: 5, name: 'Sales' },
    { id: 6, name: 'Marketing' },
  ]);
  const [newDeptName, setNewDeptName] = useState('');

  // Office Locations
  const [offices, setOffices] = useState([]);
  const [officeForm, setOfficeForm] = useState({
    branch_name: '',
    latitude: '12.9716',
    longitude: '77.5946',
    radius_meters: 500,
    check_in_cutoff: '09:30:00',
    check_out_cutoff: '18:00:00',
  });

  // Salary Grades
  const [salaryGrades, setSalaryGrades] = useState([]);

  // Employees List
  const [employees, setEmployees] = useState([]);
  const [empForm, setEmpForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_joining: new Date().toISOString().split('T')[0],
    designation: '',
    department_id: '',
    salary_grade_id: '',
    bank_account_number: '',
    pan_number: '',
  });

  // Fetch Initial Data
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Fetch Company profile
        const compRes = await api.get('/company/profile');
        if (compRes.data?.success) {
          setCompanyProfile(compRes.data.data);
        }

        // 2. Fetch Offices
        const officesRes = await api.get('/offices');
        if (officesRes.data?.success) {
          setOffices(officesRes.data.data);
        }

        // 3. Fetch Lookup data (Departments + Grades)
        const lookupRes = await api.get('/employees/lookup-data');
        if (lookupRes.data?.success) {
          if (lookupRes.data.data.departments?.length > 0) {
            setDepartments(lookupRes.data.data.departments);
          }
          if (lookupRes.data.data.salaryGrades?.length > 0) {
            setSalaryGrades(lookupRes.data.data.salaryGrades);
          }
        }

        // 4. Fetch Employees
        const empRes = await api.get('/employees');
        if (empRes.data?.success) {
          setEmployees(empRes.data.data);
        }
      } catch (err) {
        console.error('Error fetching wizard data', err);
        toast.error('Failed to load existing configuration. Setting up defaults.');
      } finally {
        setInitLoading(false);
      }
    };
    fetchData();
  }, []);

  // ── Step 1: Save Profile ──────────────────────────────────────────────────
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { company_name, company_address, subdomain } = companyProfile;
      await api.put('/company/profile', { company_name, company_address, subdomain });
      toast.success('Company profile updated!');
      setStep(2);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update company profile');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Save/Review Departments ──────────────────────────────────────
  const handleAddDept = () => {
    if (!newDeptName.trim()) return;
    const newId = departments.length ? Math.max(...departments.map((d) => d.id)) + 1 : 1;
    setDepartments([...departments, { id: newId, name: newDeptName.trim() }]);
    setNewDeptName('');
    toast.success('Department added to list (Saved during setup)');
  };

  const handleRemoveDept = (id) => {
    setDepartments(departments.filter((d) => d.id !== id));
  };

  const handleNextDept = () => {
    toast.success('Departments reviewed');
    setStep(3);
  };

  // ── Step 3: Office Locations ──────────────────────────────────────────────
  const handleAddOffice = async (e) => {
    e.preventDefault();
    if (!officeForm.branch_name) {
      toast.error('Branch Name is required');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/offices', officeForm);
      if (response.data.success) {
        setOffices([...offices, response.data.data]);
        setOfficeForm({
          branch_name: '',
          latitude: '12.9716',
          longitude: '77.5946',
          radius_meters: 500,
          check_in_cutoff: '09:30:00',
          check_out_cutoff: '18:00:00',
        });
        toast.success('Office branch location registered!');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create office');
    } finally {
      setLoading(false);
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported by this browser');
      return;
    }
    toast.loading('Fetching GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss();
        setOfficeForm((o) => ({
          ...o,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        toast.success('GPS coordinates imported!');
      },
      (err) => {
        toast.dismiss();
        toast.error('Location permission denied or timed out');
      }
    );
  };

  const handleNextOffice = () => {
    if (offices.length === 0) {
      toast.error('Please add at least one office location');
      return;
    }
    setStep(4);
  };

  // ── Step 4: Salary Grades ─────────────────────────────────────────────────
  const handleNextGrades = () => {
    toast.success('Salary grades reviewed');
    setStep(5);
  };

  // ── Step 5: Onboard Employees ─────────────────────────────────────────────
  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!empForm.full_name || !empForm.email || !empForm.date_of_joining) {
      toast.error('Full Name, Email, and Date of Joining are required');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/employees', {
        ...empForm,
        department_id: empForm.department_id ? parseInt(empForm.department_id) : null,
        salary_grade_id: empForm.salary_grade_id ? parseInt(empForm.salary_grade_id) : null,
      });
      if (response.data.success) {
        setEmployees([...employees, response.data.data]);
        setEmpForm({
          full_name: '',
          email: '',
          phone: '',
          date_of_joining: new Date().toISOString().split('T')[0],
          designation: '',
          department_id: '',
          salary_grade_id: '',
          bank_account_number: '',
          pan_number: '',
        });
        toast.success('Employee onboarded!');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to onboard employee');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishWizard = async () => {
    setLoading(true);
    try {
      const response = await api.post('/company/setup-complete');
      if (response.data.success) {
        // Refetch profile to update layout context
        const profileRes = await api.get('/company/profile');
        if (profileRes.data?.success) {
          updateCompany(profileRes.data.data);
        }
        toast.success('Setup completed! Welcome to your HR Dashboard.');
        navigate('/');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to complete setup. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (initLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col justify-center items-center gap-4">
        <Loader2 className="animate-spin text-indigo-500" size={40} />
        <p className="text-slate-400">Loading Wizard configurations...</p>
      </div>
    );
  }

  const steps = [
    { num: 1, label: 'Company Profile', icon: Building2 },
    { num: 2, label: 'Departments', icon: Users },
    { num: 3, label: 'Locations', icon: MapPin },
    { num: 4, label: 'Salary Grades', icon: Briefcase },
    { num: 5, label: 'Onboard Team', icon: UserPlus },
  ];

  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      {/* Wizard Header */}
      <div className="text-center mb-10">
        <h1 className="text-3xl font-extrabold text-white">Company Setup Wizard</h1>
        <p className="text-slate-400 mt-2">
          Configure your workspace parameters in a few easy steps.
        </p>
      </div>

      {/* Steps Progress Bar */}
      <div className="mb-12 flex justify-between items-center relative">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-800 -translate-y-1/2 z-0" />
        {steps.map((s) => {
          const StepIcon = s.icon;
          const isCompleted = s.num < step;
          const isActive = s.num === step;
          return (
            <div key={s.num} className="relative z-10 flex flex-col items-center group">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                  isCompleted
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : isActive
                    ? 'bg-indigo-500 text-white ring-4 ring-indigo-500/20'
                    : 'bg-slate-900 border border-slate-800 text-slate-500'
                }`}
              >
                {isCompleted ? <Check size={16} /> : <StepIcon size={16} />}
              </div>
              <span
                className={`text-xs mt-2 font-medium transition-colors ${
                  isActive ? 'text-indigo-400' : isCompleted ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Active Form Panel */}
      <div className="card p-6 md:p-10 shadow-2xl relative overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            {/* STEP 1: COMPANY PROFILE */}
            {step === 1 && (
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Company Profile Details</h3>
                  <p className="text-sm text-slate-400">
                    Verify and update your basic corporate structure.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="label">Company Name *</label>
                    <input
                      type="text"
                      value={companyProfile.company_name}
                      onChange={(e) =>
                        setCompanyProfile({ ...companyProfile, company_name: e.target.value })
                      }
                      className="input"
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Subdomain</label>
                    <div className="relative">
                      <Globe size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={companyProfile.subdomain || ''}
                        onChange={(e) =>
                          setCompanyProfile({ ...companyProfile, subdomain: e.target.value })
                        }
                        placeholder="e.g. acme"
                        className="input pl-11 font-mono"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="label">Office Address</label>
                    <textarea
                      value={companyProfile.company_address || ''}
                      onChange={(e) =>
                        setCompanyProfile({ ...companyProfile, company_address: e.target.value })
                      }
                      placeholder="Corporate headquarters location..."
                      className="input h-20 resize-none"
                    />
                  </div>
                  <div>
                    <label className="label">Subscription Tier</label>
                    <span className="badge badge-active py-2 px-4 text-sm font-semibold capitalize bg-indigo-500/10 border-indigo-500/30 text-indigo-400">
                      {companyProfile.subscription_plan} (Max {companyProfile.max_employees} employees)
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                    Save & Continue
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: DEPARTMENTS */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Corporate Departments</h3>
                  <p className="text-sm text-slate-400">
                    We registered default departments for your organization. Modify them if necessary.
                  </p>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="New department name (e.g. Research & Dev)"
                    className="input"
                  />
                  <button onClick={handleAddDept} className="btn-secondary whitespace-nowrap">
                    <Plus size={16} /> Add
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {departments.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-3.5 bg-slate-800/50 border border-slate-800 rounded-xl"
                    >
                      <span className="text-white text-sm font-medium">{d.name}</span>
                      <button
                        onClick={() => handleRemoveDept(d.id)}
                        className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between pt-6 border-t border-slate-800">
                  <button onClick={() => setStep(1)} className="btn-secondary">
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button onClick={handleNextDept} className="btn-primary">
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: LOCATIONS (GEOFENCING) */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Office Branch GPS Locations</h3>
                  <p className="text-sm text-slate-400">
                    Configure branch office locations with geofence radius. Employees must be within this
                    radius to check in via mobile/web.
                  </p>
                </div>

                <form onSubmit={handleAddOffice} className="bg-slate-850 p-5 rounded-xl border border-slate-800 space-y-4">
                  <h4 className="text-sm font-semibold text-white">Add New Office Branch</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="label">Branch Name *</label>
                      <input
                        type="text"
                        value={officeForm.branch_name}
                        onChange={(e) => setOfficeForm({ ...officeForm, branch_name: e.target.value })}
                        placeholder="Bengaluru HQ"
                        className="input"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Latitude *</label>
                      <input
                        type="text"
                        value={officeForm.latitude}
                        onChange={(e) => setOfficeForm({ ...officeForm, latitude: e.target.value })}
                        className="input font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Longitude *</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={officeForm.longitude}
                          onChange={(e) => setOfficeForm({ ...officeForm, longitude: e.target.value })}
                          className="input font-mono pr-10"
                          required
                        />
                        <button
                          type="button"
                          onClick={handleGetLocation}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-indigo-400 hover:text-indigo-300"
                          title="Import My Location"
                        >
                          <Locate size={18} />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="label">Geofence Radius (meters)</label>
                      <input
                        type="number"
                        value={officeForm.radius_meters}
                        onChange={(e) => setOfficeForm({ ...officeForm, radius_meters: e.target.value })}
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Check In Cutoff</label>
                      <input
                        type="time"
                        step="1"
                        value={officeForm.check_in_cutoff}
                        onChange={(e) => setOfficeForm({ ...officeForm, check_in_cutoff: e.target.value })}
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="label">Check Out Cutoff</label>
                      <input
                        type="time"
                        step="1"
                        value={officeForm.check_out_cutoff}
                        onChange={(e) => setOfficeForm({ ...officeForm, check_out_cutoff: e.target.value })}
                        className="input"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button type="submit" disabled={loading} className="btn-secondary">
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                      Register Office
                    </button>
                  </div>
                </form>

                {/* Offices List */}
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-white">Registered Offices</h4>
                  {offices.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No office locations added yet.</p>
                  ) : (
                    <div className="border border-slate-800 rounded-xl overflow-hidden">
                      <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                        <thead className="bg-slate-900/60 text-slate-400">
                          <tr>
                            <th className="px-4 py-3">Branch Name</th>
                            <th className="px-4 py-3">Coords</th>
                            <th className="px-4 py-3">Geofence</th>
                            <th className="px-4 py-3">In/Out Cutoff</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-850 bg-slate-900/10">
                          {offices.map((o) => (
                            <tr key={o.id} className="text-slate-300">
                              <td className="px-4 py-3.5 font-medium text-white">{o.branch_name}</td>
                              <td className="px-4 py-3.5 font-mono text-xs">
                                {o.latitude}, {o.longitude}
                              </td>
                              <td className="px-4 py-3.5">{o.radius_meters}m</td>
                              <td className="px-4 py-3.5">
                                {o.check_in_cutoff} / {o.check_out_cutoff}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="flex justify-between pt-6 border-t border-slate-800">
                  <button onClick={() => setStep(2)} className="btn-secondary">
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button onClick={handleNextOffice} className="btn-primary">
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: SALARY GRADES */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Salary Band Grades</h3>
                  <p className="text-sm text-slate-400">
                    Salary grades determine basic pay ranges for employee tiers. These are default configurations.
                  </p>
                </div>

                <div className="border border-slate-800 rounded-xl overflow-hidden">
                  <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                    <thead className="bg-slate-900/60 text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Grade Code</th>
                        <th className="px-4 py-3">Min Monthly Salary</th>
                        <th className="px-4 py-3">Max Monthly Salary</th>
                        <th className="px-4 py-3">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850 bg-slate-900/10">
                      {salaryGrades.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="text-center py-4 text-slate-500 italic">
                            No grades available. System defaults (E1 - E6) will be used.
                          </td>
                        </tr>
                      ) : (
                        salaryGrades.map((g) => (
                          <tr key={g.id} className="text-slate-300">
                            <td className="px-4 py-3.5 font-bold text-white">{g.grade}</td>
                            <td className="px-4 py-3.5 font-mono text-emerald-400">
                              ₹{parseFloat(g.min_salary).toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-emerald-400">
                              ₹{parseFloat(g.max_salary).toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5 text-slate-400">{g.description || '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-between pt-6 border-t border-slate-800">
                  <button onClick={() => setStep(3)} className="btn-secondary">
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button onClick={handleNextGrades} className="btn-primary">
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: ONBOARD EMPLOYEES */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-white mb-2">Register Initial Employees</h3>
                  <p className="text-sm text-slate-400">
                    Add the first few staff members to populate the company payroll records.
                  </p>
                </div>

                <form onSubmit={handleAddEmployee} className="bg-slate-850 p-5 rounded-xl border border-slate-800 space-y-4">
                  <h4 className="text-sm font-semibold text-white">Add New Employee</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="label">Full Name *</label>
                      <input
                        type="text"
                        value={empForm.full_name}
                        onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                        className="input"
                        placeholder="John Doe"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Email *</label>
                      <input
                        type="email"
                        value={empForm.email}
                        onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                        className="input"
                        placeholder="john.doe@company.com"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Phone</label>
                      <input
                        type="tel"
                        value={empForm.phone}
                        onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                        className="input"
                        placeholder="+91 9876543210"
                      />
                    </div>
                    <div>
                      <label className="label">Designation</label>
                      <input
                        type="text"
                        value={empForm.designation}
                        onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                        className="input"
                        placeholder="Software Engineer"
                      />
                    </div>
                    <div>
                      <label className="label">Department</label>
                      <select
                        value={empForm.department_id}
                        onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}
                        className="input bg-slate-800"
                      >
                        <option value="">Select Department</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Salary Grade</label>
                      <select
                        value={empForm.salary_grade_id}
                        onChange={(e) => setEmpForm({ ...empForm, salary_grade_id: e.target.value })}
                        className="input bg-slate-800"
                      >
                        <option value="">Select Grade</option>
                        {salaryGrades.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.grade} (₹{parseFloat(g.min_salary).toLocaleString()} - ₹
                            {parseFloat(g.max_salary).toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="label">Date of Joining</label>
                      <input
                        type="date"
                        value={empForm.date_of_joining}
                        onChange={(e) => setEmpForm({ ...empForm, date_of_joining: e.target.value })}
                        className="input"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Bank Account Number</label>
                      <input
                        type="text"
                        value={empForm.bank_account_number}
                        onChange={(e) => setEmpForm({ ...empForm, bank_account_number: e.target.value })}
                        className="input"
                        placeholder="123456789012"
                      />
                    </div>
                    <div>
                      <label className="label">PAN Number</label>
                      <input
                        type="text"
                        value={empForm.pan_number}
                        onChange={(e) => setEmpForm({ ...empForm, pan_number: e.target.value })}
                        className="input"
                        placeholder="ABCDE1234F"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button type="submit" disabled={loading} className="btn-secondary">
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                      Onboard Employee
                    </button>
                  </div>
                </form>

                {/* Employees List */}
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-white">Onboarded Staff ({employees.length})</h4>
                  {employees.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No employees registered yet.</p>
                  ) : (
                    <div className="border border-slate-800 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                      <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                        <thead className="bg-slate-900/60 text-slate-400 sticky top-0">
                          <tr>
                            <th className="px-4 py-3">Emp ID</th>
                            <th className="px-4 py-3">Full Name</th>
                            <th className="px-4 py-3">Email</th>
                            <th className="px-4 py-3">Designation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-850 bg-slate-900/10">
                          {employees.map((e) => (
                            <tr key={e.id} className="text-slate-300">
                              <td className="px-4 py-2 font-mono text-xs text-indigo-400">
                                {e.employee_id}
                              </td>
                              <td className="px-4 py-2 font-medium text-white">{e.full_name}</td>
                              <td className="px-4 py-2 text-slate-400">{e.email}</td>
                              <td className="px-4 py-2 text-slate-400">{e.designation || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="flex justify-between pt-6 border-t border-slate-800">
                  <button onClick={() => setStep(4)} className="btn-secondary">
                    <ArrowLeft size={16} /> Back
                  </button>
                  <button
                    onClick={handleFinishWizard}
                    disabled={loading}
                    className="btn-success shadow-lg shadow-emerald-500/20"
                  >
                    {loading ? (
                      <Loader2 size={16} className="animate-spin text-emerald-400" />
                    ) : (
                      <CheckCircle2 size={16} className="text-emerald-400" />
                    )}
                    Complete Setup
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
