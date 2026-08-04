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
