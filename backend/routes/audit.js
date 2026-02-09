import express from 'express';
import AuditLog from '../models/AuditLog.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET USER AUDIT LOGS
 * GET /api/audit/my-logs
 * 
 * Returns current user's audit trail
 */
router.get('/my-logs', authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const { limit = 50, page = 1 } = req.query;

    const skip = (page - 1) * limit;

    const logs = await AuditLog.getUserLogs(userId, Number(limit), skip);
    const total = await AuditLog.countDocuments({ userId });

    res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('[Get Audit Logs Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch audit logs',
    });
  }
});

/**
 * GET FAILED LOGIN ATTEMPTS
 * GET /api/audit/failed-logins
 * 
 * Returns failed login attempts in the last N minutes
 */
router.get('/failed-logins', authMiddleware, async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const { minutes = 60 } = req.query;

    const attempts = await AuditLog.getFailedLoginAttempts(userId, Number(minutes));

    res.status(200).json({
      success: true,
      data: {
        attempts,
        totalAttempts: attempts.length,
        timeRange: `${minutes} minutes`,
      },
    });
  } catch (error) {
    console.error('[Get Failed Logins Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch failed login attempts',
    });
  }
});

/**
 * GET SECURITY EVENTS
 * GET /api/audit/security-events
 * 
 * Returns high-severity security events
 * Admin/superuser only in production
 */
router.get('/security-events', authMiddleware, async (req, res) => {
  try {
    const { severity = 'HIGH', limit = 100 } = req.query;

    const events = await AuditLog.getSecurityAlerts(severity, Number(limit));

    res.status(200).json({
      success: true,
      data: events,
      severity,
    });
  } catch (error) {
    console.error('[Get Security Events Error]', error);

    res.status(500).json({
      success: false,
      message: 'Failed to fetch security events',
    });
  }
});

export default router;
