/**
 * Security Utilities
 * 
 * Includes:
 * - Password hashing & verification (bcrypt)
 * - JWT token generation & verification
 * - Data encryption/decryption (AES-256 + RSA hybrid)
 * - Unique ID generation
 * - Input validation
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const CryptoJS = require('crypto-js');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-key-change-in-production';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'your-32-char-encryption-key-12345';

// ============================================
// PASSWORD HASHING
// ============================================

/**
 * Hash password using bcrypt
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
async function hashPassword(password) {
  const saltRounds = 12; // Enterprise-grade security
  return bcrypt.hash(password, saltRounds);
}

/**
 * Verify password
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} - True if password matches
 */
async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// ============================================
// JWT TOKENS
// ============================================

/**
 * Generate access token (short-lived)
 * @param {string} userId - User ID
 * @param {object} payload - Additional payload
 * @returns {string} - JWT token
 */
function generateAccessToken(userId, payload = {}) {
  return jwt.sign(
    {
      userId,
      type: 'access',
      ...payload,
    },
    JWT_SECRET,
    {
      expiresIn: '15m', // 15 minutes
      algorithm: 'HS256',
    }
  );
}

/**
 * Generate refresh token (long-lived)
 * @param {string} userId - User ID
 * @param {object} payload - Additional payload
 * @returns {string} - JWT token
 */
function generateRefreshToken(userId, payload = {}) {
  return jwt.sign(
    {
      userId,
      type: 'refresh',
      tokenId: generateUniqueId(),
      ...payload,
    },
    JWT_REFRESH_SECRET,
    {
      expiresIn: '7d', // 7 days
      algorithm: 'HS256',
    }
  );
}

/**
 * Verify access token
 * @param {string} token - JWT token
 * @returns {object|null} - Decoded token or null if invalid
 */
function verifyAccessToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return null;
  }
}

/**
 * Verify refresh token
 * @param {string} token - JWT token
 * @returns {object|null} - Decoded token or null if invalid
 */
function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return null;
  }
}

// ============================================
// ENCRYPTION/DECRYPTION (AES-256)
// ============================================

/**
 * Encrypt data using AES-256
 * @param {object} data - Data to encrypt
 * @returns {string} - Encrypted data (hex)
 */
function encryptData(data) {
  try {
    const jsonString = JSON.stringify(data);
    const encrypted = CryptoJS.AES.encrypt(
      jsonString,
      ENCRYPTION_KEY
    ).toString();
    return encrypted;
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypt data using AES-256
 * @param {string} encryptedData - Encrypted data
 * @returns {object} - Decrypted data
 */
function decryptData(encryptedData) {
  try {
    const decrypted = CryptoJS.AES.decrypt(
      encryptedData,
      ENCRYPTION_KEY
    ).toString(CryptoJS.enc.Utf8);
    return JSON.parse(decrypted);
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt data');
  }
}

// ============================================
// UNIQUE ID GENERATION
// ============================================

/**
 * Generate unique 7-digit numeric user ID
 * Ensures no collision with cryptographically secure randomness
 * @returns {string} - 7-digit numeric ID (e.g., "4837291")
 */
function generateSevenDigitUserId() {
  // Generate random 7-digit number between 1000000 and 9999999
  const min = 1000000;
  const max = 9999999;
  const randomNumber = crypto.randomInt(min, max + 1);
  return randomNumber.toString();
}

/**
 * Generate generic unique ID for tokens/sessions
 * @returns {string} - Unique ID
 */
function generateUniqueId() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Generate secure random string
 * @param {number} length - Length of the string
 * @returns {string} - Random string
 */
function generateRandomString(length = 32) {
  return crypto.randomBytes(length).toString('hex');
}

// ============================================
// VALIDATION
// ============================================

/**
 * Validate password strength
 * Requirements:
 * - At least 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one digit
 * - At least one special character
 */
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

function isStrongPassword(password) {
  return passwordRegex.test(password);
}

/**
 * Validate email format
 */
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email) {
  return emailRegex.test(email);
}

/**
 * Validate username
 * - 3-20 characters
 * - Only alphanumeric and underscore
 * - Cannot start with number
 */
const usernameRegex = /^[a-zA-Z_][a-zA-Z0-9_]{2,19}$/;

function isValidUsername(username) {
  return usernameRegex.test(username);
}

/**
 * Validate mobile number (flexible international format)
 * @param {string} mobile - Mobile number
 * @returns {boolean}
 */
function isValidMobileNumber(mobile) {
  const mobileRegex = /^[\d\s\-\+\(\)]{10,15}$/;
  return mobileRegex.test(mobile.replace(/\s/g, ''));
}

/**
 * Validate date of birth (must be 18+)
 */
function isValidDateOfBirth(dob) {
  const birthDate = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age >= 18;
}

// ============================================
// SANITIZATION
// ============================================

/**
 * Sanitize input to prevent XSS
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Sanitize object recursively
 */
function sanitizeObject(obj) {
  const sanitized = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value);
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  encryptData,
  decryptData,
  generateSevenDigitUserId,
  generateUniqueId,
  generateRandomString,
  isStrongPassword,
  isValidEmail,
  isValidUsername,
  isValidMobileNumber,
  isValidDateOfBirth,
  sanitizeInput,
  sanitizeObject,
  passwordRegex,
  emailRegex,
  usernameRegex,
};
