'use strict';

/**
 * Pure payroll calculation engine — no DB calls.
 * All amounts in INR (Indian Rupees).
 */

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const round2 = (n) => Math.round((parseFloat(n) || 0) * 100) / 100;

// ─── EARNINGS ────────────────────────────────────────────────────────────────

/**
 * Calculate monthly earnings given a salary structure and attendance.
 * @param {Object} structure - salary_structures DB row
 * @param {number} lopDays - Loss-of-pay days
 * @param {number} workingDays - Total working days in month
 */
const calculateEarnings = (structure, lopDays = 0, workingDays = 26) => {
  const basic = parseFloat(structure.basic_pay_monthly) || 0;
  const hra = parseFloat(structure.hra_monthly) || 0;
  const conveyance = parseFloat(structure.conveyance_allowance) || 1600;
  const medical = parseFloat(structure.medical_allowance) || 1250;
  const special = parseFloat(structure.special_allowance) || 0;
  const variablePct = parseFloat(structure.variable_pay_pct) || 0;
  const variable = round2(basic * variablePct / 100);

  const grossFull = round2(basic + hra + conveyance + medical + special + variable);

  // LOP deduction
  const lopDeduction = workingDays > 0
    ? round2((grossFull / workingDays) * lopDays)
    : 0;

  const gross = round2(grossFull - lopDeduction);

  return { basic, hra, conveyance, medical, special, variable, grossFull, lopDeduction, gross };
};

// ─── EPF ─────────────────────────────────────────────────────────────────────

/**
 * EPF: 12% of basic, capped at ₹1800/month (based on ₹15,000 ceiling)
 */
const calculateEPF = (basic) => {
  const cappedBasic = Math.min(parseFloat(basic) || 0, 15000);
  const employee = round2(cappedBasic * 0.12);
  const employer = round2(cappedBasic * 0.12);
  return { employee, employer };
};

// ─── ESI ─────────────────────────────────────────────────────────────────────

/**
 * ESI: only if gross ≤ ₹21,000.
 * Employee: 0.75%, Employer: 3.25%
 */
const calculateESI = (gross) => {
  const g = parseFloat(gross) || 0;
  if (g > 21000) return { employee: 0, employer: 0, applicable: false };
  return {
    employee: round2(g * 0.0075),
    employer: round2(g * 0.0325),
    applicable: true
  };
};

// ─── PROFESSIONAL TAX ────────────────────────────────────────────────────────

/**
 * Professional Tax — slab-based lookup.
 * @param {number} gross - Monthly gross salary
 * @param {Array} slabs - professional_tax_slabs rows for the state
 * @param {boolean} isFeb - Is it February?
 */
const calculateProfessionalTax = (gross, slabs = [], isFeb = false) => {
  const g = parseFloat(gross) || 0;
  if (!slabs || slabs.length === 0) return 0;

  const slab = slabs.find(s => {
    const min = parseFloat(s.min_salary) || 0;
    const max = s.max_salary ? parseFloat(s.max_salary) : Infinity;
    return g >= min && g <= max;
  });

  if (!slab) return 0;
  if (isFeb && slab.is_feb_exception) return parseFloat(slab.feb_tax) || 0;
  return parseFloat(slab.monthly_tax) || 0;
};

// ─── TDS ─────────────────────────────────────────────────────────────────────

/**
 * TDS — FY 2025-26 New Tax Regime.
 * Standard deduction: ₹75,000.
 * Rebate u/s 87A: ₹60,000 if taxable income ≤ ₹12,00,000.
 * @param {number} annualGross - Annual gross salary
 * @param {number} annualDeductions - Annual EPF + other deductions
 * @returns {number} Monthly TDS amount
 */
const calculateTDS = (annualGross, annualDeductions = 0) => {
  const gross = parseFloat(annualGross) || 0;
  const standardDeduction = 75000;
  const taxableIncome = Math.max(0, gross - standardDeduction - annualDeductions);

  let tax = 0;
  const slabs = [
    { min: 0,        max: 400000,  rate: 0 },
    { min: 400001,   max: 800000,  rate: 0.05 },
    { min: 800001,   max: 1200000, rate: 0.10 },
    { min: 1200001,  max: 1600000, rate: 0.15 },
    { min: 1600001,  max: 2000000, rate: 0.20 },
    { min: 2000001,  max: 2400000, rate: 0.25 },
    { min: 2400001,  max: Infinity,rate: 0.30 },
  ];

  for (const slab of slabs) {
    if (taxableIncome <= 0) break;
    if (taxableIncome > slab.min) {
      const taxableInSlab = Math.min(taxableIncome, slab.max) - slab.min;
      tax += taxableInSlab * slab.rate;
    }
  }

  // Surcharge (10% if income > 50L, 15% if > 1Cr)
  if (taxableIncome > 10000000) tax += tax * 0.15;
  else if (taxableIncome > 5000000) tax += tax * 0.10;

  // Health and Education Cess: 4%
  tax += tax * 0.04;

  // Rebate u/s 87A: if taxable ≤ 12L, rebate = min(tax, 60000)
  if (taxableIncome <= 1200000) {
    tax = Math.max(0, tax - Math.min(tax, 60000));
  }

  // Monthly TDS
  return round2(tax / 12);
};

// ─── FULL PAYSLIP CALCULATION ─────────────────────────────────────────────────

/**
 * Compute a complete payslip for one employee.
 * @param {Object} structure - salary_structures DB row
 * @param {number} presentDays - Days present
 * @param {number} workingDays - Total working days in month
 * @param {Array} ptSlabs - professional_tax_slabs for state
 * @param {number} month - Month number (1-12)
 */
const computePayslip = (structure, presentDays, workingDays = 26, ptSlabs = [], month = new Date().getMonth() + 1) => {
  const absent = Math.max(0, workingDays - presentDays);
  const lop = absent; // LOP = absent days (no paid leave configured)

  const earnings = calculateEarnings(structure, lop, workingDays);
  const epf = calculateEPF(earnings.basic);
  const esi = calculateESI(earnings.gross);
  const isFeb = month === 2;
  const pt = calculateProfessionalTax(earnings.gross, ptSlabs, isFeb);

  // TDS: annualize current month gross × 12
  const annualGross = earnings.gross * 12;
  const annualEpf = epf.employee * 12;
  const monthlyTds = calculateTDS(annualGross, annualEpf);

  const totalDeductions = round2(epf.employee + esi.employee + pt + monthlyTds);
  const netSalary = round2(earnings.gross - totalDeductions);

  return {
    working_days: workingDays,
    present_days: presentDays,
    absent_days: absent,
    lop_days: lop,
    basic_pay: earnings.basic,
    hra: earnings.hra,
    conveyance_allowance: earnings.conveyance,
    medical_allowance: earnings.medical,
    special_allowance: earnings.special,
    variable_pay: earnings.variable,
    gross_salary: earnings.gross,
    lop_deduction: earnings.lopDeduction,
    epf_employee: epf.employee,
    esi_employee: esi.employee,
    professional_tax: pt,
    tds: monthlyTds,
    total_deductions: totalDeductions,
    net_salary: netSalary,
    employer_epf: epf.employer,
    employer_esi: esi.employer,
  };
};

// ─── NUMBER TO WORDS ─────────────────────────────────────────────────────────

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const toWords = (n) => {
  if (n === 0) return 'Zero';
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + toWords(n % 100) : '');
  if (n < 100000) return toWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + toWords(n % 1000) : '');
  if (n < 10000000) return toWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + toWords(n % 100000) : '');
  return toWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + toWords(n % 10000000) : '');
};

const numberToWords = (amount) => {
  const n = Math.round(parseFloat(amount) || 0);
  if (n === 0) return 'Zero Rupees Only';
  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);
  let result = toWords(rupees) + ' Rupees';
  if (paise > 0) result += ' and ' + toWords(paise) + ' Paise';
  return result + ' Only';
};

module.exports = {
  calculateEarnings,
  calculateEPF,
  calculateESI,
  calculateProfessionalTax,
  calculateTDS,
  computePayslip,
  numberToWords,
  round2
};
