import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';

/**
 * User Schema
 * Stores core user authentication data
 * Security: Password is hashed before storage
 */
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      // Removed minlength, maxlength, and regex validation
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      // Removed email format validation
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      // Removed minlength validation
      select: false, // Don't include password by default in queries
    },
    userId: {
      type: String,
      default: null,
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    loginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: Date,
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

// ============================================
// INDEXES
// ============================================

userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ lockUntil: 1 }, { sparse: true });

// ============================================
// VIRTUAL FIELDS
// ============================================

userSchema.virtual('isAccountLocked').get(function () {
  return this.lockUntil && this.lockUntil > Date.now();
});

// ============================================
// MIDDLEWARE/HOOKS
// ============================================

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    const salt = await bcryptjs.genSalt(12);
    this.password = await bcryptjs.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// ============================================
// METHODS
// ============================================

userSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    if (!this.password) {
      throw new Error('Password not found in user document');
    }
    const isMatch = await bcryptjs.compare(candidatePassword, this.password);
    return isMatch;
  } catch (error) {
    console.error('[Password Compare Error]', error.message);
    return false;
  }
};

userSchema.methods.changedPasswordAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = Math.floor(this.passwordChangedAt.getTime() / 1000);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

userSchema.methods.recordLoginAttempt = async function () {
  const MAX_ATTEMPTS = 5;
  const LOCK_TIME = 15 * 60 * 1000;

  this.loginAttempts += 1;

  if (this.loginAttempts >= MAX_ATTEMPTS) {
    this.lockUntil = new Date(Date.now() + LOCK_TIME);
  }

  await this.save();
};

userSchema.methods.resetLoginAttempts = async function () {
  this.loginAttempts = 0;
  this.lockUntil = undefined;
  this.lastLoginAt = new Date();
  await this.save();
};

userSchema.statics.generateUniqueUserId = async function () {
  let userId;
  let isUnique = false;

  while (!isUnique) {
    userId = String(Math.floor(Math.random() * 9000000) + 1000000);
    
    const existingUser = await this.findOne({ userId });
    if (!existingUser) {
      isUnique = true;
    }
  }

  return userId;
};

const User = mongoose.model('User', userSchema);

export default User;
