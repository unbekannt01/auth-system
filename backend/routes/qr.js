import express from 'express';
import QRCode from 'qrcode';
import Profile from '../models/Profile.js';
import QRConfig from '../models/QRConfig.js';
import AuditLog from '../models/AuditLog.js';
import { encryptQRData, decryptQRData, createSignature, verifySignature } from '../utils/encryption.js';
import { authMiddleware, requireCompleteProfile } from '../middleware/auth.js';
import { validateRequest, qrConfigUpdateSchema, qrScanSchema } from '../utils/validation.js';

const router = express.Router();

/**
 * GENERATE QR CODE
 * GET /api/qr/generate
 * 
 * Generates encrypted QR code with user data
 * Respects user's field selection preferences
 */
router.get('/generate', authMiddleware, requireCompleteProfile, async (req, res) => {
  try {
    const userRef = req.user._id;
    const userId = req.user.userId;

    // Get user profile and QR configuration
    const [profile, qrConfig] = await Promise.all([
      Profile.findOne({ userRef }),
      QRConfig.findOne({ userId }),
    ]);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found',
      });
    }

    // Build data object with selected fields
    const selectedFields = qrConfig?.getSelectedFieldsArray() || [
      'firstName',
      'lastName',
      'userId',
    ];

    const qrData = {};

    // Add selected fields only
    if (selectedFields.includes('firstName')) qrData.firstName = profile.firstName;
    if (selectedFields.includes('lastName')) qrData.lastName = profile.lastName;
    if (selectedFields.includes('email')) qrData.email = req.user.email;
    if (selectedFields.includes('mobileNumber')) qrData.mobileNumber = profile.mobileNumber;
    if (selectedFields.includes('dateOfBirth')) qrData.dateOfBirth = profile.dateOfBirth;
    if (selectedFields.includes('address')) qrData.address = profile.address;
    if (selectedFields.includes('userId')) qrData.userId = userId;

    // Add metadata
    qrData.version = '1';
    qrData.generatedAt = new Date().toISOString();
    qrData.signature = createSignature(JSON.stringify(qrData));

    // Encrypt data
    const encryptedPayload = encryptQRData(qrData);

    // Create QR code payload
    const qrPayload = {
      data: encryptedPayload.encryptedData,
      iv: encryptedPayload.iv,
      v: '1', // Version
    };

    // Generate QR code as data URL
    const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload), {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      quality: 0.95,
      margin: 1,
      width: 300,
    });

    // Update generation count
    if (qrConfig) {
      await qrConfig.incrementGenerationCount();
    }

    // Audit: QR generated
    await AuditLog.logAction({
      userId: userId,
      userRef: userRef,
      action: 'QR_GENERATED',
      status: 'SUCCESS',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: {
        selectedFields,
      },
    });

    res.status(200).json({
      success: true,
      message: 'QR code generated successfully',
      data: {
        qrCodeDataUrl,
        encryptedData: encryptedPayload.encryptedData,
        iv: encryptedPayload.iv,
        selectedFields,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('[Generate QR Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to generate QR code',
    });
  }
});

/**
 * GET QR CONFIGURATION
 * GET /api/qr/config
 * 
 * Returns current user's QR field preferences
 */
router.get('/config', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    let qrConfig = await QRConfig.findOne({ userId });

    if (!qrConfig) {
      // Create default config if doesn't exist
      qrConfig = new QRConfig({
        userId,
        userRef: req.user._id,
        selectedFields: {
          firstName: true,
          lastName: true,
          email: false,
          mobileNumber: true,
          dateOfBirth: false,
          address: false,
          userId: true,
        },
      });

      await qrConfig.save();
    }

    res.status(200).json({
      success: true,
      data: {
        selectedFields: qrConfig.selectedFields,
        encryptionEnabled: qrConfig.encryptionEnabled,
        generationCount: qrConfig.generationCount,
        lastGeneratedAt: qrConfig.lastGeneratedAt,
      },
    });
  } catch (error) {
    console.error('[Get QR Config Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch QR configuration',
    });
  }
});

/**
 * UPDATE QR CONFIGURATION
 * PUT /api/qr/config
 * 
 * Updates which fields are included in QR code
 */
router.put('/config', authMiddleware, validateRequest(qrConfigUpdateSchema), async (req, res) => {
  try {
    const userId = req.user.userId;
    const { selectedFields } = req.body;

    let qrConfig = await QRConfig.findOne({ userId });

    if (!qrConfig) {
      qrConfig = new QRConfig({
        userId,
        userRef: req.user._id,
        selectedFields,
      });
    } else {
      qrConfig.selectedFields = { ...qrConfig.selectedFields, ...selectedFields };
    }

    await qrConfig.save();

    // Audit: QR config updated
    await AuditLog.logAction({
      userId: userId,
      userRef: req.user._id,
      action: 'QR_CONFIG_UPDATED',
      status: 'SUCCESS',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      metadata: { selectedFields },
    });

    res.status(200).json({
      success: true,
      message: 'QR configuration updated',
      data: {
        selectedFields: qrConfig.selectedFields,
      },
    });
  } catch (error) {
    console.error('[Update QR Config Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to update QR configuration',
    });
  }
});

/**
 * SCAN AND DECODE QR
 * POST /api/qr/scan
 * 
 * Decrypts and validates QR code data
 * Only returns approved fields
 */
router.post('/scan', validateRequest(qrScanSchema), async (req, res) => {
  try {
    const { encryptedData, iv } = req.body;

    // Decrypt data
    const decryptedData = decryptQRData(encryptedData, iv);

    // Verify signature
    const dataWithoutSignature = { ...decryptedData };
    const signature = dataWithoutSignature.signature;
    delete dataWithoutSignature.signature;

    if (!verifySignature(JSON.stringify(dataWithoutSignature), signature)) {
      return res.status(400).json({
        success: false,
        message: 'QR code data integrity check failed',
        code: 'INVALID_SIGNATURE',
      });
    }

    // Fetch user profile to verify data
    const userId = decryptedData.userId;
    const profile = await Profile.findOne({ userId });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found',
      });
    }

    // Prepare safe response data (only what was in QR)
    const safeData = {};

    if (decryptedData.firstName) safeData.firstName = decryptedData.firstName;
    if (decryptedData.lastName) safeData.lastName = decryptedData.lastName;
    if (decryptedData.email) safeData.email = decryptedData.email;
    if (decryptedData.mobileNumber) safeData.mobileNumber = decryptedData.mobileNumber;
    if (decryptedData.userId) safeData.userId = decryptedData.userId;
    if (decryptedData.dateOfBirth) safeData.dateOfBirth = decryptedData.dateOfBirth;
    if (decryptedData.address) safeData.address = decryptedData.address;

    // Audit: QR scanned
    await AuditLog.logAction({
      userId: userId,
      action: 'QR_SCANNED',
      status: 'SUCCESS',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      success: true,
      message: 'QR code decoded successfully',
      data: safeData,
      metadata: {
        generatedAt: decryptedData.generatedAt,
        version: decryptedData.version,
      },
    });
  } catch (error) {
    console.error('[QR Scan Error]', error);

    res.status(400).json({
      success: false,
      message: error.message || 'Failed to decode QR code',
      code: 'QR_DECODE_ERROR',
    });
  }
});

export default router;
