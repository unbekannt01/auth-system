import express from "express";
import User from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";
import AuditLog from "../models/AuditLog.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.js";
import {
  registerSchema,
  loginSchema,
  validateRequest,
} from "../utils/validation.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

/**
 * POST /api/auth/register
 * Register new user
 */
router.post("/register", validateRequest(registerSchema), async (req, res) => {
  try {
    const { email, username, password } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email or username already exists",
      });
    }

    const user = new User({
      email,
      username,
      password,
    });

    await user.save();

    // Log registration
    try {
      await AuditLog.create({
        userId: user._id,
        action: "User registered",
        resource: "/auth/register",
        method: "POST",
        statusCode: 201,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
      });
    } catch (auditError) {
      console.warn("[Audit Log Warning]", auditError.message);
    }

    const tokenPayload = {
      sub: user._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      username: user.username,
      isProfileComplete: user.isProfileComplete,
    };

    const accessTokenData = generateAccessToken(tokenPayload);
    const refreshTokenData = generateRefreshToken(tokenPayload);

    // Save refresh token to DB
    await RefreshToken.create({
      token: refreshTokenData.token,
      userRef: user._id, // ✅ ObjectId reference
      userId: user._id.toString(), // ✅ String version
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: {
        // Optional but recommended
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      },
    });

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        userId: user._id,
        email: user.email,
        username: user.username,
        accessToken: accessTokenData.token,
        refreshToken: refreshTokenData.token,
      },
    });
  } catch (error) {
    console.error("[Register Error]", error);
    res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
});

/**
 * POST /api/auth/login
 * Login user
 */
router.post("/login", validateRequest(loginSchema), async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;

    let user = await User.findOne({ email: emailOrUsername }).select(
      "+password",
    );
    if (!user) {
      user = await User.findOne({ username: emailOrUsername }).select(
        "+password",
      );
    }

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Account is inactive",
      });
    }

    // Log login
    try {
      await AuditLog.create({
        userId: user._id,
        action: "User logged in",
        resource: "/auth/login",
        method: "POST",
        statusCode: 200,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
      });
    } catch (auditError) {
      console.warn("[Audit Log Warning]", auditError.message);
    }

    const tokenPayload = {
      sub: user._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      username: user.username,
      isProfileComplete: user.isProfileComplete,
    };

    const accessTokenData = generateAccessToken(tokenPayload);
    const refreshTokenData = generateRefreshToken(tokenPayload);

    await RefreshToken.create({
      token: refreshTokenData.token,
      userRef: user._id, // ✅ ObjectId reference
      userId: user._id.toString(), // ✅ String version
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deviceInfo: {
        // Optional but recommended
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: "Login successful",
      data: {
        userId: user._id,
        email: user.email,
        username: user.username,
        isProfileComplete: user.isProfileComplete,
        accessToken: accessTokenData.token,
        refreshToken: refreshTokenData.token,
      },
    });
  } catch (error) {
    console.error("[Login Error]", error);
    res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
});

/**
 * POST /api/auth/refresh-token
 * Refresh access token
 */
router.post("/refresh-token", async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token is required",
      });
    }

    const decoded = verifyRefreshToken(refreshToken);
    const tokenRecord = await RefreshToken.findValidToken(refreshToken);

    if (!tokenRecord || tokenRecord.isRevoked) {
      return res.status(401).json({
        success: false,
        message: "Refresh token is invalid or revoked",
      });
    }

    const user = await User.findById(decoded.sub);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "User not found or inactive",
      });
    }

    const tokenPayload = {
      sub: user._id.toString(),
      userId: user._id.toString(),
      email: user.email,
      username: user.username,
      isProfileComplete: user.isProfileComplete,
    };

    const newAccessTokenData = generateAccessToken(tokenPayload);

    res.json({
      success: true,
      message: "Token refreshed",
      data: {
        accessToken: newAccessTokenData.token,
      },
    });
  } catch (error) {
    console.error("[Refresh Token Error]", error);
    res.status(401).json({
      success: false,
      message: "Token refresh failed",
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout user (revoke refresh token)
 */
router.post("/logout", authMiddleware, async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await RefreshToken.updateOne(
        { token: refreshToken },
        { isRevoked: true },
      );
    }

    // Log logout
    try {
      await AuditLog.create({
        userId: req.user._id,
        action: "User logged out",
        resource: "/auth/logout",
        method: "POST",
        statusCode: 200,
        ip: req.ip,
        userAgent: req.headers["user-agent"],
      });
    } catch (auditError) {
      console.warn("[Audit Log Warning]", auditError.message);
    }

    res.json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("[Logout Error]", error);
    res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
});

export default router;
