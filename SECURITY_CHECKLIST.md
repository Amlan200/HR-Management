# 🔒 Security Checklist — HR Payroll System

## Authentication & Session Management
- [x] JWT access tokens (15-minute expiry) — short-lived, limits exposure window
- [x] Refresh tokens (7-day expiry) stored in HttpOnly cookies — XSS-proof
- [x] Refresh token rotation — new token issued on every refresh, old revoked
- [x] Refresh tokens stored as SHA-256 hashes in DB — not reversible if leaked
- [x] Auto-logout after 30 minutes of inactivity (frontend timer + event listeners)
- [x] Two-Factor Authentication (2FA) via 6-digit OTP email for admin/hr_manager
- [x] OTP expires in 5 minutes
- [x] Max 3 OTP attempts before 30-minute OTP lock
- [x] Logout clears refresh token from DB and cookie
- [x] Server-side user active status checked on every request

## Brute-Force Protection
- [x] 5 failed login attempts → account locked for 30 minutes
- [x] Lock state stored in DB (not in-memory — survives restarts)
- [x] Login attempt limiter: max 20 attempts per 15-minute window per IP
- [x] Account lockout remaining time shown to user

## Password Security
- [x] bcrypt with salt rounds = 12 for all passwords
- [x] Old password verified before allowing password change
- [x] Minimum 8 characters enforced on change
- [x] Password change events logged in audit_logs

## Data Encryption
- [x] AES-256-CBC encryption for sensitive fields: bank_account_number, pan_number
- [x] IV (initialization vector) is unique per encryption — prevents pattern analysis
- [x] Encryption key stored in environment variable (never in code or DB)
- [x] Decryption gracefully handles legacy plaintext values
- [x] Encrypted values prefixed with IV hex for portability

## API Security
- [x] Global rate limiter: 100 requests per minute per IP (express-rate-limit)
- [x] CORS configured for frontend domain only (no wildcard *)
- [x] Helmet.js applied — sets 14+ security HTTP headers
- [x] Input validation + sanitization on all endpoints (express-validator)
- [x] Parameterized queries throughout — no raw string SQL construction
- [x] RBAC middleware — role checked on every protected route
- [x] File upload: MIME type validated server-side (not just extension)
- [x] File upload: max 5MB enforced
- [x] File upload: UUID rename — original filename never exposed
- [x] Upload directory outside web root (or access controlled)

## Audit Logging
- [x] Events logged: LOGIN, LOGOUT, LOGIN_FAILED, 2FA_SENT, 2FA_VERIFIED, 2FA_FAILED
- [x] Events logged: CREATE, UPDATE, DELETE, RESTORE, PASSWORD_CHANGE
- [x] Events logged: ACCOUNT_LOCKED, PAYROLL_RUN, REPORT_DOWNLOAD, BACKUP_CREATED
- [x] Each log entry contains: user ID, username, role, action, table, record ID, timestamp, IP, user-agent
- [x] No DELETE or UPDATE API for audit_logs — append-only
- [x] Audit log export to Excel for compliance

## Database Security
- [x] MySQL with parameterized queries (mysql2 with prepared statements)
- [x] Soft deletes — data never permanently removed unless intentional
- [x] Refresh tokens auto-expire and are cleaned up per-user (max 5 sessions)
- [x] Sensitive columns widened to accommodate encrypted ciphertext

## Infrastructure
- [x] Daily automated backup at 2:00 AM IST using node-cron + mysqldump
- [x] Backup retention: last 30 days (auto-delete older backups)
- [x] Backup events logged in audit_logs
- [x] Backups stored outside public web root (backups/ directory)
- [x] Trust proxy configured for correct IP detection behind reverse proxy

## Frontend Security
- [x] Tokens stored in localStorage (access) + HttpOnly cookie (refresh)
- [x] Automatic silent token refresh on 401 TOKEN_EXPIRED response
- [x] Inactivity auto-logout — user redirected with reason indicator
- [x] Role-based route protection on frontend (ProtectedRoute component)
- [x] HTTPS enforced in production (NODE_ENV=production sets secure cookie flag)

## Items To Configure For Production
- [ ] Set `NODE_ENV=production` in .env
- [ ] Configure real SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS)
- [ ] Enable HTTPS / SSL certificate (nginx reverse proxy recommended)
- [ ] Change ENCRYPTION_KEY before migrating data (generate fresh key)
- [ ] Rotate JWT_SECRET and JWT_REFRESH_SECRET in production
- [ ] Configure BACKUP_DIR to a secure, backed-up storage location
- [ ] Add `mysqldump` to system PATH for backup scheduler
- [ ] Review and restrict DB user permissions (GRANT only needed privileges)
- [ ] Enable MySQL SSL connections for production
- [ ] Configure firewall: only expose ports 80, 443 externally

---
*Last updated: June 2026 | Version: 1.0*
