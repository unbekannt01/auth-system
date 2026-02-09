import { verifyAccessToken, extractTokenFromHeader } from '../utils/jwt.js';
import User from '../models/User.js';

/**
 * AUTHENTICATION MIDDLEWARE
 * Verifies JWT token and attaches user to request
 */

/**
 * Verify JWT Access Token
 */
export const authMiddleware = async (req, res, next) => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authorization token is missing',
        code: 'NO_TOKEN',
      });
    }

    // Verify token
    const decoded = verifyAccessToken(token);

    // Fetch user from database
    const user = await User.findById(decoded.sub);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or account is inactive',
        code: 'USER_NOT_FOUND',
      });
    }

    // Check if password was changed after token issued
    if (user.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({
        success: false,
        message: 'Password recently changed. Please login again.',
        code: 'PASSWORD_CHANGED',
      });
    }

    // Attach user and decoded token to request
    req.user = user;
    req.decoded = decoded;

    next();
  } catch (error) {
    console.error('[Auth Middleware Error]', error);

    if (error.message.includes('expired')) {
      return res.status(401).json({
        success: false,
        message: 'Token has expired',
        code: 'TOKEN_EXPIRED',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token',
      code: 'INVALID_TOKEN',
    });
  }
};

/**
 * Verify profile is complete
 */
export const requireCompleteProfile = (req, res, next) => {
  if (!req.user.isProfileComplete) {
    return res.status(403).json({
      success: false,
      message: 'Profile completion is required',
      code: 'INCOMPLETE_PROFILE',
    });
  }
  next();
};

/**
 * Verify user has generated userId
 */
export const requireUserId = (req, res, next) => {
  if (!req.user.userId) {
    return res.status(403).json({
      success: false,
      message: 'User ID not generated',
      code: 'NO_USER_ID',
    });
  }
  next();
};

/**
 * Optional authentication (doesn't fail if no token)
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return next();
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);

    if (user && user.isActive) {
      req.user = user;
      req.decoded = decoded;
    }

    next();
  } catch (error) {
    // Silently fail for optional auth
    next();
  }
};

export default {
  authMiddleware,
  requireCompleteProfile,
  requireUserId,
  optionalAuth,
};
