import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { CompanyProvider } from './context/CompanyContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EmployeesPage from './pages/EmployeesPage';
import EmployeeDetailPage from './pages/EmployeeDetailPage';
import SelfServicePage from './pages/SelfServicePage';
import AuditLogPage from './pages/AuditLogPage';
import BulkImportPage from './pages/BulkImportPage';
import AttendancePage from './pages/AttendancePage';
import AdminAttendancePage from './pages/AdminAttendancePage';
import AttendanceReportPage from './pages/AttendanceReportPage';
import CorrectionPage from './pages/CorrectionPage';
import PayrollPage from './pages/PayrollPage';
import LeavePage from './pages/LeavePage';
import LeaveAdminPage from './pages/LeaveAdminPage';
import ReportsPage from './pages/ReportsPage';
import CompanyRegisterPage from './pages/CompanyRegisterPage';
import CompanySetupWizard from './pages/CompanySetupWizard';
import SuperAdminLoginPage from './pages/superadmin/SuperAdminLoginPage';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';

export default function App() {
  return (
    <CompanyProvider>
      <AuthProvider>
        <BrowserRouter>
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<CompanyRegisterPage />} />
              <Route path="/superadmin/login" element={<SuperAdminLoginPage />} />
              <Route path="/superadmin" element={<SuperAdminDashboard />} />
              <Route path="/" element={<ProtectedRoute />}>
                <Route index element={<DashboardPage />} />
                <Route path="setup" element={<CompanySetupWizard />} />
                <Route path="employees" element={<ProtectedRoute roles={['admin', 'hr_manager']} />}>
                  <Route index element={<EmployeesPage />} />
                  <Route path=":id" element={<EmployeeDetailPage />} />
                </Route>
                <Route path="self-service" element={<SelfServicePage />} />
                <Route path="import" element={<ProtectedRoute roles={['admin', 'hr_manager']} />}>
                  <Route index element={<BulkImportPage />} />
                </Route>
                <Route path="attendance" element={<AttendancePage />} />
                <Route path="attendance/correction" element={<CorrectionPage />} />
                <Route
                  path="attendance/admin"
                  element={<ProtectedRoute roles={['admin', 'hr_manager']} />}
                >
                  <Route index element={<AdminAttendancePage />} />
                </Route>
                <Route
                  path="attendance/reports"
                  element={<ProtectedRoute roles={['admin', 'hr_manager']} />}
                >
                  <Route index element={<AttendanceReportPage />} />
                </Route>
                <Route path="payroll" element={<ProtectedRoute roles={['admin', 'hr_manager']} />}>
                  <Route index element={<PayrollPage />} />
                </Route>
                <Route path="leave" element={<LeavePage />} />
                <Route
                  path="leave/admin"
                  element={<ProtectedRoute roles={['admin', 'hr_manager']} />}
                >
                  <Route index element={<LeaveAdminPage />} />
                </Route>
                <Route path="audit" element={<ProtectedRoute roles={['admin']} />}>
                  <Route index element={<AuditLogPage />} />
                </Route>
                <Route path="reports" element={<ProtectedRoute roles={['admin', 'hr_manager']} />}>
                  <Route index element={<ReportsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AnimatePresence>
        </BrowserRouter>
      </AuthProvider>
    </CompanyProvider>
  );
}
