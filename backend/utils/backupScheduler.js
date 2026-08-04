'use strict';
const cron = require('node-cron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const { logEvent } = require('./auditLogger');

const BACKUP_DIR = path.join(__dirname, '..', process.env.BACKUP_DIR || 'backups');
const KEEP_DAYS = parseInt(process.env.BACKUP_KEEP_DAYS) || 30;

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function getBackupFileName() {
  const now = new Date();
  const ts = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `hr_payroll_backup_${ts}.sql`;
}

function deleteOldBackups() {
  const cutoff = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  const files = fs.readdirSync(BACKUP_DIR);
  let deleted = 0;
  for (const file of files) {
    if (!file.startsWith('hr_payroll_backup_')) continue;
    const filePath = path.join(BACKUP_DIR, file);
    const stat = fs.statSync(filePath);
    if (stat.mtimeMs < cutoff) {
      fs.unlinkSync(filePath);
      deleted++;
    }
  }
  if (deleted > 0) console.log(`🗑️  Deleted ${deleted} old backup(s)`);
}

function runBackup() {
  ensureBackupDir();
  const fileName = getBackupFileName();
  const filePath = path.join(BACKUP_DIR, fileName);

  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '3306';
  const user = process.env.DB_USER || 'root';
  const pass = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'hr_payroll';

  // Use MYSQL_PWD env var to avoid password in process list
  const cmd = `mysqldump --host=${host} --port=${port} --user=${user} --single-transaction --routines --triggers ${dbName} > "${filePath}"`;
  const env = { ...process.env, MYSQL_PWD: pass };

  console.log(`📦 Starting DB backup: ${fileName}`);

  exec(cmd, { env }, async (err, stdout, stderr) => {
    if (err) {
      console.error('❌ Backup failed:', err.message);
      await logEvent({ action: 'BACKUP_CREATED', tableName: 'system', recordId: null, newValues: { status: 'FAILED', error: err.message } });
      return;
    }
    const stat = fs.statSync(filePath);
    console.log(`✅ Backup complete: ${fileName} (${(stat.size / 1024).toFixed(1)} KB)`);
    await logEvent({
      action: 'BACKUP_CREATED', tableName: 'system', recordId: null,
      newValues: { file: fileName, sizeKB: (stat.size / 1024).toFixed(1) }
    });
    deleteOldBackups();
  });
}

function startBackupScheduler() {
  ensureBackupDir();
  // Run daily at 2:00 AM
  cron.schedule('0 2 * * *', () => {
    console.log('⏰ Cron triggered: running daily backup');
    runBackup();
  }, { timezone: 'Asia/Kolkata' });
  console.log('📅 Daily backup scheduler started (runs at 2:00 AM IST)');
}

module.exports = { startBackupScheduler, runBackup };
