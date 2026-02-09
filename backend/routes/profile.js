import express from 'express';
import Profile from '../models/Profile.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { authMiddleware } from '../middleware/auth.js';
import { profileSchema, validateRequest } from '../utils/validation.js';

const router = express.Router();

/**
 * GET /api/profile/me
 * Get current user profile
 */
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user._id });

    res.json({
      success: true,
      data: profile || null,
    });
  } catch (error) {
    console.error('[Get Profile Error]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile',
    });
  }
});

/**
 * POST /api/profile/complete
 * Complete user profile (mandatory on first login)
 */
router.post('/complete', authMiddleware, validateRequest(profileSchema), async (req, res) => {
  try {
    let profile = await Profile.findOne({ userId: req.user._id });

    if (!profile) {
      profile = new Profile({
        userId: req.user._id,
        ...req.body,
      });
    } else {
      Object.assign(profile, req.body);
    }

    // Generate unique userId
    if (!req.user.userId) {
      req.user.userId = `USR_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      await User.findByIdAndUpdate(req.user._id, { userId: req.user.userId });
    }

    profile.updatedAt = new Date();
    await profile.save();

    // Mark profile as complete
    await User.findByIdAndUpdate(req.user._id, { isProfileComplete: true });

    // Log audit event
    try {
      await AuditLog.create({
        userId: req.user._id,
        action: 'User profile completed',
        resource: '/profile/complete',
        method: 'POST',
        statusCode: 201,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      });
    } catch (auditError) {
      console.warn('[Audit Log Warning]', auditError.message);
      // Don't fail the request if audit logging fails
    }

    res.status(201).json({
      success: true,
      message: 'Profile completed successfully',
      data: profile,
    });
  } catch (error) {
    console.error('[Complete Profile Error]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete profile',
    });
  }
});

/**
 * PUT /api/profile/update
 * Update user profile
 */
router.put('/update', authMiddleware, validateRequest(profileSchema), async (req, res) => {
  try {
    const profile = await Profile.findOneAndUpdate({ userId: req.user._id }, req.body, {
      new: true,
      runValidators: true,
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found',
      });
    }

    // Log audit event
    try {
      await AuditLog.create({
        userId: req.user._id,
        action: 'User profile updated',
        resource: '/profile/update',
        method: 'PUT',
        statusCode: 200,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      });
    } catch (auditError) {
      console.warn('[Audit Log Warning]', auditError.message);
      // Don't fail the request if audit logging fails
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: profile,
    });
  } catch (error) {
    console.error('[Update Profile Error]', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
    });
  }
});

export default router;
