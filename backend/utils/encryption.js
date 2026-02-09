import crypto from 'crypto';

/**
 * ENCRYPTION UTILITY
 * AES-256-CBC encryption/decryption for QR code data
 * Hybrid approach: AES for symmetric encryption
 */

const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');

if (!process.env.ENCRYPTION_KEY) {
  console.warn(
    '[WARNING] ENCRYPTION_KEY not set in environment. Using random key. This should only be used in development.'
  );
}

/**
 * Encrypt data for QR code
 * @param {Object} data - Data to encrypt
 * @returns {Object} - {iv, encryptedData}
 */
export const encryptQRData = (data) => {
  try {
    const iv = crypto.randomBytes(16);
    const key = crypto.createHash('sha256').update(String(ENCRYPTION_KEY)).digest();

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return {
      iv: iv.toString('hex'),
      encryptedData: encrypted,
      timestamp: Date.now(),
    };
  } catch (error) {
    console.error('[Encryption Error]', error);
    throw new Error('Data encryption failed');
  }
};

/**
 * Decrypt QR code data
 * @param {String} encryptedData - Encrypted data hex string
 * @param {String} iv - Initialization vector hex string
 * @returns {Object} - Decrypted data
 */
export const decryptQRData = (encryptedData, iv) => {
  try {
    const key = crypto.createHash('sha256').update(String(ENCRYPTION_KEY)).digest();

    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(iv, 'hex'));

    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return JSON.parse(decrypted);
  } catch (error) {
    console.error('[Decryption Error]', error);
    throw new Error('Data decryption failed. Invalid or tampered data.');
  }
};

/**
 * Hash sensitive data (one-way)
 * @param {String} data - Data to hash
 * @returns {String} - SHA256 hash
 */
export const hashData = (data) => {
  return crypto.createHash('sha256').update(data).digest('hex');
};

/**
 * Generate secure random token
 * @param {Number} length - Token length in bytes
 * @returns {String} - Random token hex string
 */
export const generateSecureToken = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Verify data integrity using HMAC
 * @param {String} data - Original data
 * @param {String} signature - HMAC signature
 * @returns {Boolean} - True if signature matches
 */
export const verifySignature = (data, signature) => {
  try {
    const key = crypto.createHash('sha256').update(String(ENCRYPTION_KEY)).digest();
    const hmac = crypto.createHmac('sha256', key);
    hmac.update(data);
    const expectedSignature = hmac.digest('hex');
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
  } catch (error) {
    return false;
  }
};

/**
 * Create HMAC signature for data
 * @param {String} data - Data to sign
 * @returns {String} - HMAC signature hex string
 */
export const createSignature = (data) => {
  const key = crypto.createHash('sha256').update(String(ENCRYPTION_KEY)).digest();
  const hmac = crypto.createHmac('sha256', key);
  hmac.update(data);
  return hmac.digest('hex');
};

export default {
  encryptQRData,
  decryptQRData,
  hashData,
  generateSecureToken,
  verifySignature,
  createSignature,
};
