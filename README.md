# HR Payroll System — Employee Management Module

A complete full-stack Employee Management module built with **React**, **Node.js/Express**, **MySQL**, and **JWT authentication**.

---

## 🗂️ Project Structure

```
HR PAYROLL SYSTEM/
├── backend/          # Node.js + Express API (port 5000)
│   ├── config/       # DB pool, Multer file upload config
│   ├── controllers/  # Auth, Employee, Audit, Import/Export
│   ├── middleware/   # JWT auth, RBAC role guard
│   ├── routes/       # Express routers
│   ├── utils/        # Audit logger, Employee ID generator, CSV parser
│   ├── uploads/      # Profile photos + CSV uploads (auto-created)
│   ├── schema.sql    # Full MySQL schema
│   ├── seed.sql      # Default users + lookup data
│   ├── server.js     # App entry point
│   └── .env          # Environment config (pre-configured)
│
└── frontend/         # React + Vite app (port 5173)
    ├── src/
    │   ├── api/          # Axios instance with JWT interceptor
    │   ├── context/      # AuthContext (user + role state)
    │   ├── components/   # Reusable UI components
    │   │   ├── layout/   # Sidebar, Navbar, ProtectedRoute
    │   │   ├── ui/       # Modal, Pagination, Badge, Spinner
    │   │   ├── employees/# EmployeeForm, Directory, Detail
    │   │   ├── selfservice/ # SelfServicePortal
    │   │   ├── audit/    # AuditLog table
    │   │   └── import/   # BulkImport, ExportButtons
    │   ├── pages/        # Page-level components (routed)
    │   └── styles/       # Global CSS design system (dark theme)
    └── vite.config.js    # Dev server + API proxy to :5000
```

---

## ⚙️ Prerequisites

- **Node.js** v18+
- **MySQL** 8.0+ (running locally)
- **npm** v9+

---

## 🚀 Setup & Run Instructions

### 1. Database Setup

Your database `hr_payroll` is already configured with:
- **Host:** localhost
- **User:** root
- **Password:** root

If you need to re-run the schema:
```powershell
# From the backend folder:
Get-Content schema.sql | mysql -u root -proot hr_payroll
Get-Content seed.sql   | mysql -u root -proot hr_payroll
```

### 2. Backend

```powershell
cd "c:\HR PAYROLL SYSTEM\backend"
npm install          # Install dependencies (already done)
npm run dev          # Start with nodemon (auto-restart)
# OR
node server.js       # Start without auto-restart
```

Backend runs at: **http://localhost:5000**

### 3. Frontend

```powershell
cd "c:\HR PAYROLL SYSTEM\frontend"
npm install          # Install dependencies
npm run dev          # Start Vite dev server
```

Frontend runs at: **http://localhost:5173**

---

## 🔐 Default Login Credentials

| Role | Username | Password | Access Level |
|------|----------|----------|--------------|
| Admin | `admin` | `Admin@123` | Full access — all features |
| HR Manager | `hr_manager` | `HRManager@123` | Add/edit employees, run reports |
| Employee | *(link via DB)* | *(set via DB)* | View & update own profile only |

---

## 🌟 Features

### 1. Employee Registration
- Auto-generated Employee ID (`EMP-2026-00001`)
- Profile photo upload (JPEG/PNG/WebP, max 5MB)
- All required fields: Name, Email, Department, Designation, Date of Joining, Salary Grade, Bank Account, PAN, Emergency Contact

### 2. Employee Directory
- Searchable (name, ID, email, designation)
- Filterable by department and status
- Sortable columns
- Paginated (10 records/page)
- Export to **Excel** and **PDF**

### 3. Role-Based Access Control (RBAC)
- **Admin:** Full access — create, edit, archive, restore, audit logs
- **HR Manager:** Add/edit employees, run import/export, view audit trail
- **Employee:** View and update own profile only (phone, address, emergency contact)

### 4. Employee Self-Service Portal
- Employees can update: Phone, Address, Emergency Contact Name/Phone/Relationship
- All other fields locked (contact HR to change)

### 5. Audit Logs
- Every CREATE / UPDATE / DELETE / RESTORE action is logged
- Records: who changed it, what fields changed, old value → new value, timestamp, IP address
- Filterable by action type, username, date range
- JSON diff viewer in detail modal

### 6. Soft Delete / Archive
- Archiving sets `deleted_at` timestamp — record is never deleted
- Archived employees are hidden from directory but viewable in Archived tab
- Admins can restore archived employees

### 7. Bulk CSV Import
- Drag-and-drop CSV upload
- Template download included
- Row-by-row error reporting (bad rows highlighted with error messages)
- Valid rows imported even if some fail

### 8. Export
- **Excel (.xlsx):** Styled with header colors, alternating row colors
- **PDF:** Formatted table with company branding

---

## 🌐 API Reference

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | Public | Login → returns JWT |
| GET | `/api/auth/me` | JWT | Get current user + linked employee |
| PUT | `/api/auth/change-password` | JWT | Change password |

### Employees
| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/employees` | Admin, HR | List with search/filter/pagination |
| POST | `/api/employees` | Admin, HR | Create employee (multipart/form-data) |
| GET | `/api/employees/:id` | Admin, HR, Own | Get employee by ID |
| PUT | `/api/employees/:id` | Admin, HR | Full update |
| PATCH | `/api/employees/:id/self` | Own | Self-service update |
| DELETE | `/api/employees/:id` | Admin | Soft delete (archive) |
| GET | `/api/employees/archived` | Admin | List archived employees |
| POST | `/api/employees/:id/restore` | Admin | Restore archived employee |
| GET | `/api/employees/lookup-data` | JWT | Departments + salary grades |

### Import / Export
| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| POST | `/api/import/csv` | Admin, HR | Bulk import CSV |
| GET | `/api/import/template` | Admin, HR | Download CSV template |
| GET | `/api/export/excel` | Admin, HR | Export Excel (.xlsx) |
| GET | `/api/export/pdf` | Admin, HR | Export PDF |

### Audit
| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/audit` | Admin | All audit logs (paginated) |
| GET | `/api/audit/employee/:id` | Admin, HR | Audit logs for one employee |

---

## 🗃️ Database Schema

```
departments         → id, name, description
salary_grades       → id, grade, min_salary, max_salary, description
employees           → id, employee_id, full_name, email, phone, address,
                      department_id, designation, date_of_joining,
                      salary_grade_id, bank_account_number, pan_number,
                      emergency_contact_*, profile_photo, status, deleted_at
users               → id, username, email, password_hash, role, employee_id, is_active
audit_logs          → id, table_name, record_id, action, old_values (JSON),
                      new_values (JSON), changed_fields (JSON),
                      performed_by_username, ip_address, created_at
```

---

## 🔒 Security Notes

- Passwords hashed with **bcrypt** (12 rounds)
- JWT tokens expire after **8 hours**
- Rate limiting on `/api/auth/login` (10 req / 15 min)
- File uploads validated by MIME type
- All SQL queries use **parameterized statements** (no SQL injection)
- CORS restricted to frontend origin only

---

## 🧩 CSV Import Template

Download from the app or use this format:
```
full_name,email,phone,department,designation,date_of_joining,salary_grade,bank_account_number,pan_number,emergency_contact_name,emergency_contact_phone,emergency_contact_relationship
John Doe,john@company.com,9876543210,Engineering,Software Engineer,2024-01-15,G3,1234567890,ABCDE1234F,Jane Doe,9876543211,Spouse
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6, React Hook Form |
| Styling | Vanilla CSS — dark premium theme, glassmorphism |
| HTTP Client | Axios with JWT interceptor |
| Backend | Node.js, Express 4 |
| Database | MySQL 8 via mysql2 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| File Upload | Multer |
| CSV Parsing | csv-parse |
| Excel Export | ExcelJS |
| PDF Export | PDFKit |
| Security | Helmet, CORS, express-rate-limit |
