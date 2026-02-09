import mongoose from 'mongoose';

/**
 * Profile Schema
 * Stores user profile information after mandatory registration
 */
const profileSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'User ID is required'],
      unique: true,
    },
    userRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      minlength: [2, 'First name must be at least 2 characters'],
      maxlength: [50, 'First name must not exceed 50 characters'],
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      minlength: [2, 'Last name must be at least 2 characters'],
      maxlength: [50, 'Last name must not exceed 50 characters'],
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [200, 'Address must not exceed 200 characters'],
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      match: [/^[0-9\-\+\(\)]{10,20}$/, 'Invalid mobile number format'],
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
      validate: {
        validator: function (value) {
          // User must be at least 13 years old
          const age = new Date().getFullYear() - value.getFullYear();
          return age >= 13;
        },
        message: 'User must be at least 13 years old',
      },
    },
    profileCompletedAt: {
      type: Date,
      default: Date.now,
    },
    lastUpdatedAt: Date,
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'profiles',
  }
);

// ============================================
// INDEXES
// ============================================

profileSchema.index({ userId: 1 });
profileSchema.index({ userRef: 1 });
profileSchema.index({ createdAt: -1 });

// ============================================
// MIDDLEWARE
// ============================================

/**
 * Update lastUpdatedAt before saving
 */
profileSchema.pre('save', function (next) {
  this.lastUpdatedAt = new Date();
  next();
});

// ============================================
// METHODS
// ============================================

/**
 * Get user's full name
 */
profileSchema.methods.getFullName = function () {
  return `${this.firstName} ${this.lastName}`;
};

/**
 * Get age from date of birth
 */
profileSchema.methods.getAge = function () {
  const today = new Date();
  let age = today.getFullYear() - this.dateOfBirth.getFullYear();
  const monthDiff = today.getMonth() - this.dateOfBirth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < this.dateOfBirth.getDate())) {
    age--;
  }

  return age;
};

/**
 * Get public profile data (safe to share)
 */
profileSchema.methods.getPublicProfile = function () {
  return {
    userId: this.userId,
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: this.getFullName(),
    address: this.address,
    mobileNumber: this.mobileNumber,
    dateOfBirth: this.dateOfBirth,
    age: this.getAge(),
    isVerified: this.isVerified,
  };
};

const Profile = mongoose.model('Profile', profileSchema);

export default Profile;
