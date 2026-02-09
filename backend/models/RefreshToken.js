import mongoose from 'mongoose';

/**
 * RefreshToken Schema
 * Stores refresh tokens for device-based session management
 * TTL index ensures automatic cleanup of expired tokens
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    userRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userId: {
      type: String,
      required: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    deviceInfo: {
      userAgent: String,
      ipAddress: String,
      deviceName: String,
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: Date,
    revokeReason: String,
  },
  {
    timestamps: true,
    collection: 'refresh_tokens',
  }
);

// ============================================
// INDEXES
// ============================================

// TTL index: Automatically delete expired tokens after 7 days
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Quick lookups
refreshTokenSchema.index({ token: 1 });
refreshTokenSchema.index({ userRef: 1 });
refreshTokenSchema.index({ userId: 1 });
refreshTokenSchema.index({ isRevoked: 1 });

// ============================================
// STATICS
// ============================================

/**
 * Create a new refresh token entry
 */
refreshTokenSchema.statics.createToken = async function (data) {
  const token = new this({
    userRef: data.userRef,
    userId: data.userId,
    token: data.token,
    deviceInfo: {
      userAgent: data.userAgent,
      ipAddress: data.ipAddress,
      deviceName: data.deviceName || 'Unknown Device',
    },
    expiresAt: data.expiresAt,
  });

  await token.save();
  return token;
};

/**
 * Find valid refresh token
 */
refreshTokenSchema.statics.findValidToken = async function (token) {
  return await this.findOne({
    token,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  });
};

/**
 * Revoke a refresh token
 */
refreshTokenSchema.statics.revokeToken = async function (token, reason = 'Manual revocation') {
  return await this.updateOne(
    { token },
    {
      isRevoked: true,
      revokedAt: new Date(),
      revokeReason: reason,
    }
  );
};

/**
 * Revoke all tokens for a user
 */
refreshTokenSchema.statics.revokeUserTokens = async function (userId, reason = 'User logout') {
  return await this.updateMany(
    { userId, isRevoked: false },
    {
      isRevoked: true,
      revokedAt: new Date(),
      revokeReason: reason,
    }
  );
};

/**
 * Get active sessions for a user
 */
refreshTokenSchema.statics.getUserActiveSessions = async function (userId) {
  return await this.find({
    userId,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
};

const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

export default RefreshToken;
