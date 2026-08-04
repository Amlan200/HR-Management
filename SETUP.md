# 🚀 HR Payroll System — Setup & Deployment Guide

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | ≥ 18.x | [nodejs.org](https://nodejs.org) |
| MySQL | ≥ 8.0 | Required for database |
| mysqldump | bundled with MySQL | Must be on PATH for backups |
| npm | ≥ 9.x | Comes with Node.js |
| Git | any | For cloning |

---

## 1. Database Setup

```sql
-- Run in MySQL Workbench or mysql CLI
CREATE DATABASE IF NOT EXISTS hr_payroll CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### Apply base schema:
```bash
mysql -u root -p hr_payroll < backend/schema.sql
```

### Apply security migration:
```bash
mysql -u root -p hr_payroll < backend/migrations/security_migration.sql
```

### Seed initial data (optional demo data):
```bash
mysql -u root -p hr_payroll < backend/seed.sql
```

---

## 2. Backend Setup

```bash
cd backend
npm install
```

### Configure environment:
```bash
# Copy and edit the example file
cp .env.example .env
```

Edit `.env` and set:
- `DB_PASSWORD` — your MySQL root password
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` — for 2FA OTP emails (Gmail App Password recommended)
- `ENCRYPTION_KEY` — generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `JWT_SECRET`, `JWT_REFRESH_SECRET` — generate with same command

### Start backend:
```bash
# Development (with nodemon auto-restart)
npm run dev

# Production
npm start
```

Backend runs on: `http://localhost:5000`

---

## 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on: `http://localhost:5173`

---

## 4. Email (2FA OTP) Configuration

2FA OTP is sent via email to `admin` and `hr_manager` users on login.

### Option A: Gmail App Password (recommended for testing)
1. Go to Google Account → Security → 2-Step Verification → App passwords
2. Generate an App Password for "Mail"
3. Set in `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your.email@gmail.com
   SMTP_PASS=your-16-char-app-password
   ```

### Option B: Development (Ethereal)
Leave SMTP fields empty in `.env` — the system automatically uses Ethereal (a fake SMTP).
OTP preview URL is printed to the backend console: `📧 OTP Preview URL: https://ethereal.email/message/...`

---

## 5. Database Backup

Backups run **automatically every day at 2:00 AM IST**.

- Backup location: `backend/backups/`
- Format: `hr_payroll_backup_YYYY-MM-DDTHH-MM-SS.sql`
- Retention: last 30 days (older backups auto-deleted)
- Logged in `audit_logs` table

### Manual backup trigger (for testing):
```bash
cd backend
node -e "require('./utils/backupScheduler').runBackup()"
```

### Ensure mysqldump is on PATH:
```bash
# Test:
mysqldump --version
# If not found on Windows, add MySQL bin to PATH:
# C:\Program Files\MySQL\MySQL Server 8.0\bin
```

---

## 6. Security Configuration Checklist (Pre-Production)

1. **Generate fresh secrets** — never use the default `.env` values:
   ```bash
   node -e "const c=require('crypto'); console.log('KEY:',c.randomBytes(32).toString('hex')); console.log('JWT:',c.randomBytes(32).toString('hex')); console.log('REFRESH:',c.randomBytes(32).toString('hex'));"
   ```

2. **Set `NODE_ENV=production`** — enables secure cookies for refresh token

3. **Enable HTTPS** — use nginx reverse proxy with Let's Encrypt SSL:
   ```nginx
   server {
     listen 443 ssl;
     server_name your-domain.com;
     ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
     ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

     location /api {
       proxy_pass http://localhost:5000;
       proxy_set_header X-Forwarded-For $remote_addr;
     }

     location / {
       root /path/to/frontend/dist;
       try_files $uri $uri/ /index.html;
     }
   }
   ```

4. **Build frontend** for production:
   ```bash
   cd frontend
   npm run build
   # Output in frontend/dist/
   ```

5. **Use PM2** for backend process management:
   ```bash
   npm install -g pm2
   cd backend
   pm2 start server.js --name hr-payroll-backend
   pm2 save
   pm2 startup
   ```

---

## 7. Default Admin Account

After running `seed.sql`, default admin credentials:
- **Username:** `admin`
- **Password:** `Admin@123`

> ⚠️ **Change this immediately** after first login via Profile → Change Password.

Admin and HR Manager users will be prompted for 2FA OTP on every login.

---

## 8. Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL user | `root` |
| `DB_PASSWORD` | MySQL password | `yourpassword` |
| `DB_NAME` | Database name | `hr_payroll` |
| `JWT_SECRET` | Access token signing key (64 hex chars) | `e324a6...` |
| `JWT_REFRESH_SECRET` | Refresh token signing key (64 hex chars) | `ec0845...` |
| `JWT_EXPIRES_IN` | Access token lifetime | `15m` |
| `REFRESH_TOKEN_EXPIRES_IN` | Refresh token lifetime | `7d` |
| `ENCRYPTION_KEY` | AES-256 key (64 hex chars) | `afb048...` |
| `PORT` | Backend port | `5000` |
| `NODE_ENV` | Environment | `development` / `production` |
| `FRONTEND_URL` | Allowed CORS origin | `http://localhost:5173` |
| `SMTP_HOST` | Email server host | `smtp.gmail.com` |
| `SMTP_PORT` | Email server port | `587` |
| `SMTP_USER` | Email username | `you@gmail.com` |
| `SMTP_PASS` | Email password/app-password | `xxxx xxxx xxxx xxxx` |
| `BACKUP_DIR` | Backup output directory | `backups` |
| `BACKUP_KEEP_DAYS` | Days to retain backups | `30` |
| `OFFICE_LAT` | Office GPS latitude | `28.6139` |
| `OFFICE_LNG` | Office GPS longitude | `77.2090` |
| `OFFICE_RADIUS_METERS` | GPS geofence radius | `500` |

---

## 9. API Endpoints Summary

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login (returns 2FA flag for admin/hr) |
| POST | `/api/auth/verify-2fa` | Verify OTP and get tokens |
| POST | `/api/auth/refresh` | Refresh access token (uses HttpOnly cookie) |
| POST | `/api/auth/logout` | Logout (revokes refresh token) |
| GET | `/api/auth/me` | Get current user profile |
| POST | `/api/auth/change-password` | Change password |

### Dashboard
| Method | Endpoint | Access |
|--------|----------|--------|
| GET | `/api/dashboard/summary` | All roles |
| GET | `/api/dashboard/dept-headcount` | Admin, HR |
| GET | `/api/dashboard/payroll-trend` | Admin, HR |
| GET | `/api/dashboard/attendance-heatmap` | Admin, HR |
| GET | `/api/dashboard/leave-utilization` | Admin, HR |

### Reports (query params: month, year, format=pdf/excel)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reports/payroll-summary` | Monthly payroll (PDF + Excel) |
| GET | `/api/reports/attendance-register` | Attendance register (Excel) |
| GET | `/api/reports/leave-balance` | Leave balance sheet (Excel) |
| GET | `/api/reports/epf-challan` | EPF ECR challan (Excel) |
| GET | `/api/reports/esi-challan` | ESI challan (Excel) |
| GET | `/api/reports/form16-summary` | Form 16 Part B (PDF) |
| GET | `/api/reports/new-joiners` | New joiners report (Excel) |
| GET | `/api/reports/attrition` | Attrition report (Excel) |

---

## 10. Troubleshooting

### "OTP not received"
- Check backend console for `📧 OTP Preview URL` (Ethereal fallback in dev)
- Verify SMTP credentials in `.env`
- Check spam/junk folder

### "Backup failed"
- Ensure `mysqldump` is on system PATH
- Check DB credentials in `.env`
- Ensure `backend/backups/` directory is writable

### "Token expired" on every request
- Check system clock sync (NTP)
- Verify `JWT_EXPIRES_IN=15m` is set correctly

### "CORS error in browser"
- Ensure `FRONTEND_URL` in `.env` matches exact URL including port

### Account locked
- Unlock via MySQL: `UPDATE users SET failed_login_attempts=0, locked_until=NULL WHERE username='admin';`
