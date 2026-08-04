'use strict';
const express = require('express');
const router = express.Router();
const pc = require('../controllers/payrollController');
const auth = require('../middleware/authMiddleware');
const tenantMiddleware = require('../middleware/tenantMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');

// All payroll routes require authentication + tenant context
router.use(auth, tenantMiddleware);

// ─── PAYROLL SUMMARY ──────────────────────────────────────────────────────────
router.get('/summary',
  authorize('admin', 'hr_manager'),
  pc.getPayrollSummary
);

// ─── SALARY STRUCTURES ────────────────────────────────────────────────────────
// List all active structures (paginated)
router.get('/structures',
  authorize('admin', 'hr_manager'),
  pc.getAllSalaryStructures
);

// Get salary history for a specific employee
router.get('/structures/:employeeId',
  authorize('admin', 'hr_manager'),
  pc.getSalaryStructures
);

// Create a new salary structure for an employee
router.post('/structures',
  authorize('admin', 'hr_manager'),
  pc.upsertSalaryStructure
);

// ─── PROFESSIONAL TAX SLABS ───────────────────────────────────────────────────
router.get('/pt-slabs',
  authorize('admin', 'hr_manager'),
  pc.getPtSlabs
);

router.post('/pt-slabs',
  authorize('admin'),
  pc.upsertPtSlab
);

// ─── PAYROLL RUNS ─────────────────────────────────────────────────────────────
// List all payroll runs
router.get('/runs',
  authorize('admin', 'hr_manager'),
  pc.getPayrollRuns
);

// Create a new payroll run
router.post('/runs',
  authorize('admin', 'hr_manager'),
  pc.createPayrollRun
);

// Get a specific payroll run with approval history
router.get('/runs/:runId',
  authorize('admin', 'hr_manager'),
  pc.getPayrollRun
);

// Process payroll (SSE streaming endpoint)
router.post('/runs/:runId/process',
  authorize('admin', 'hr_manager'),
  pc.processPayroll
);

// Approval workflow: submit | approve | reject | disburse
router.post('/runs/:runId/action',
  authorize('admin', 'hr_manager'),
  pc.approvePayroll
);

// Get payslips for a run
router.get('/runs/:runId/payslips',
  authorize('admin', 'hr_manager', 'employee'),
  pc.getPayslips
);

// Download bank transfer Excel sheet
router.get('/runs/:runId/bank-sheet',
  authorize('admin', 'hr_manager'),
  pc.getBankSheet
);

// ─── INDIVIDUAL PAYSLIP ───────────────────────────────────────────────────────
// Download payslip PDF
router.get('/payslips/:id/pdf',
  authorize('admin', 'hr_manager', 'employee'),
  pc.downloadPayslip
);

module.exports = router;
