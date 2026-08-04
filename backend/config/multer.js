const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const MAX_FILE_SIZE = (parseInt(process.env.MAX_FILE_SIZE_MB) || 5) * 1024 * 1024;

// Ensure upload directories exist
['uploads/photos', 'uploads/csv', 'uploads/selfies', 'uploads/leave-docs'].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Profile photo storage
const photoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/photos'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'photo-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const photoFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
};

exports.uploadPhoto = multer({
  storage: photoStorage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: photoFilter
});

// CSV storage
const csvStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/csv'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now();
    cb(null, 'import-' + uniqueSuffix + '.csv');
  }
});

const csvFilter = (req, file, cb) => {
  if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) cb(null, true);
  else cb(new Error('Only CSV files are allowed'), false);
};

exports.uploadCsv = multer({
  storage: csvStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB for CSVs
  fileFilter: csvFilter
});

// Selfie storage (for attendance check-in/check-out)
const selfieStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/selfies'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'selfie-' + uniqueSuffix + path.extname(file.originalname || '.jpg'));
  }
});

const selfieFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only image files allowed for selfies'), false);
};

exports.uploadSelfie = multer({
  storage: selfieStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: selfieFilter
});

// ─── Leave Document Storage ───────────────────────────────────────────────────
// Used for supporting documents when applying for leave types that require_document=TRUE
// (e.g., Sick Leave, Maternity Leave)

const leaveDocStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/leave-docs'),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '.pdf';
    cb(null, 'leave-doc-' + uniqueSuffix + ext);
  }
});

const leaveDocFilter = (req, file, cb) => {
  const allowedMimes = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.doc', '.docx'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only images (JPG, PNG, WebP), PDF, and Word documents are allowed for leave docs'), false);
  }
};

exports.uploadLeaveDoc = multer({
  storage: leaveDocStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: leaveDocFilter
});
