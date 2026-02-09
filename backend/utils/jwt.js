import jwt from "jsonwebtoken";

/**
 * JWT UTILITY
 * Handles token generation, verification, and refresh flow
 */

const ACCESS_TOKEN_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_TOKEN_EXPIRY = process.env.JWT_ACCESS_EXPIRY || "15m";
const REFRESH_TOKEN_EXPIRY = process.env.JWT_REFRESH_EXPIRY || "7d";

// Debug log - Remove after fixing
console.log('[JWT] Secrets loaded:', {
  ACCESS_TOKEN_SECRET: ACCESS_TOKEN_SECRET ? 'LOADED' : 'MISSING',
  REFRESH_TOKEN_SECRET: REFRESH_TOKEN_SECRET ? 'LOADED' : 'MISSING',
});

// Safety check
if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
  console.error('[JWT] ERROR: Secrets not loaded properly!');
  console.error('[JWT] JWT_ACCESS_SECRET:', ACCESS_TOKEN_SECRET);
  console.error('[JWT] JWT_REFRESH_SECRET:', REFRESH_TOKEN_SECRET);
}

/**
 * Generate Access Token (short-lived)
 * @param {Object} payload - Token payload
 * @returns {Object} - {token, expiresIn}
 */
export const generateAccessToken = (payload) => {
  try {
    if (!ACCESS_TOKEN_SECRET) {
      throw new Error('JWT_ACCESS_SECRET is not defined');
    }
    
    const token = jwt.sign(payload, ACCESS_TOKEN_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
      algorithm: "HS256",
    });

    // Calculate expiry timestamp
    const decoded = jwt.decode(token);
    const expiresIn = decoded.exp * 1000; // Convert to milliseconds

    return {
      token,
      expiresIn,
      expiresAt: new Date(expiresIn),
    };
  } catch (error) {
    console.error("[JWT Error]", error);
    throw new Error("Failed to generate access token");
  }
};

/**
 * Generate Refresh Token (long-lived)
 * @param {Object} payload - Token payload
 * @returns {Object} - {token, expiresIn}
 */
export const generateRefreshToken = (payload) => {
  try {
    if (!REFRESH_TOKEN_SECRET) {
      throw new Error('JWT_REFRESH_SECRET is not defined');
    }
    
    const token = jwt.sign(payload, REFRESH_TOKEN_SECRET, {
      expiresIn: REFRESH_TOKEN_EXPIRY,
      algorithm: "HS256",
    });

    // Calculate expiry timestamp
    const decoded = jwt.decode(token);
    const expiresIn = decoded.exp * 1000; // Convert to milliseconds

    return {
      token,
      expiresIn,
      expiresAt: new Date(expiresIn),
    };
  } catch (error) {
    console.error("[JWT Error]", error);
    throw new Error("Failed to generate refresh token");
  }
};

/**
 * Generate both access and refresh tokens
 * @param {Object} payload - Token payload
 * @returns {Object} - {accessToken, refreshToken, accessTokenExpiry, refreshTokenExpiry}
 */
export const generateTokenPair = (payload) => {
  const accessTokenData = generateAccessToken(payload);
  const refreshTokenData = generateRefreshToken(payload);

  return {
    accessToken: accessTokenData.token,
    refreshToken: refreshTokenData.token,
    accessTokenExpiresAt: accessTokenData.expiresAt,
    refreshTokenExpiresAt: refreshTokenData.expiresAt,
  };
};

/**
 * Verify Access Token
 * @param {String} token - Token to verify
 * @returns {Object} - Decoded token payload
 */
export const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    return decoded;
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new Error("Access token has expired");
    }
    if (error.name === "JsonWebTokenError") {
      throw new Error("Invalid access token");
    }
    throw error;
  }
};

/**
 * Verify Refresh Token
 * @param {String} token - Token to verify
 * @returns {Object} - Decoded token payload
 */
export const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, REFRESH_TOKEN_SECRET, {
      algorithms: ["HS256"],
    });
    return decoded;
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new Error("Refresh token has expired");
    }
    if (error.name === "JsonWebTokenError") {
      throw new Error("Invalid refresh token");
    }
    throw error;
  }
};

/**
 * Decode token without verification (for inspection)
 * @param {String} token - Token to decode
 * @returns {Object} - Decoded token
 */
export const decodeToken = (token) => {
  return jwt.decode(token, { complete: true });
};

/**
 * Extract token from Authorization header
 * @param {String} authHeader - Authorization header value
 * @returns {String|null} - Token or null
 */
export const extractTokenFromHeader = (authHeader) => {
  if (!authHeader) return null;

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return null;
  }

  return parts[1];
};

/**
 * Create token payload
 * @param {Object} user - User object
 * @returns {Object} - Token payload
 */
export const createTokenPayload = (user) => {
  return {
    sub: user._id.toString(), // Subject: unique identifier
    userId: user.userId,
    email: user.email,
    username: user.username,
    isProfileComplete: user.isProfileComplete,
    iat: Math.floor(Date.now() / 1000), // Issued at
  };
};

export default {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  extractTokenFromHeader,
  createTokenPayload,
};