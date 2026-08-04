'use strict';
const crypto = require('crypto');

const ALGO = 'aes-256-cbc';
const KEY_HEX = process.env.ENCRYPTION_KEY; // 64 hex chars = 32 bytes

function getKey() {
  if (!KEY_HEX || KEY_HEX.length !== 64) {
    throw new Error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes)');
  }
  return Buffer.from(KEY_HEX, 'hex');
}

/**
 * Encrypts plaintext with AES-256-CBC.
 * Returns base64 string: iv(hex):ciphertext(base64)
 */
function encrypt(plaintext) {
  if (plaintext === null || plaintext === undefined || plaintext === '') return plaintext;
  const key = getKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  let encrypted = cipher.update(String(plaintext), 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return `${iv.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts AES-256-CBC ciphertext.
 * Input format: iv(hex):ciphertext(base64)
 */
function decrypt(ciphertext) {
  if (ciphertext === null || ciphertext === undefined || ciphertext === '') return ciphertext;
  if (!String(ciphertext).includes(':')) return ciphertext; // already plaintext (legacy)
  try {
    const key = getKey();
    const [ivHex, encrypted] = String(ciphertext).split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return '[ENCRYPTED]';
  }
}

/** Check if a value is already AES encrypted (iv:ciphertext format) */
function isEncrypted(value) {
  if (!value) return false;
  const parts = String(value).split(':');
  return parts.length === 2 && parts[0].length === 32;
}

module.exports = { encrypt, decrypt, isEncrypted };
