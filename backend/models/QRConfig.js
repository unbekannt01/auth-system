import mongoose from 'mongoose';

/**
 * QRConfig Schema
 * Stores user's QR code configurations and preferences
 * Defines which data fields to include in generated QR codes
 */
const qrConfigSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
    },
    userRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    selectedFields: {
      firstName: {
        type: Boolean,
        default: true,
      },
      lastName: {
        type: Boolean,
        default: true,
      },
      email: {
        type: Boolean,
        default: false,
      },
      mobileNumber: {
        type: Boolean,
        default: true,
      },
      dateOfBirth: {
        type: Boolean,
        default: false,
      },
      address: {
        type: Boolean,
        default: false,
      },
      userId: {
        type: Boolean,
        default: true,
      },
    },
    encryptionEnabled: {
      type: Boolean,
      default: true,
    },
    encryptionKeyVersion: {
      type: Number,
      default: 1,
    },
    qrVersion: {
      type: String,
      default: '1',
    },
    lastGeneratedAt: Date,
    generationCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'qr_configs',
  }
);

// ============================================
// INDEXES
// ============================================

qrConfigSchema.index({ userId: 1 });
qrConfigSchema.index({ userRef: 1 });

// ============================================
// METHODS
// ============================================

/**
 * Get selected fields as array
 */
qrConfigSchema.methods.getSelectedFieldsArray = function () {
  return Object.keys(this.selectedFields).filter((key) => this.selectedFields[key]);
};

/**
 * Update field selection
 */
qrConfigSchema.methods.updateFieldSelection = async function (fieldName, value) {
  if (this.selectedFields.hasOwnProperty(fieldName)) {
    this.selectedFields[fieldName] = value;
    this.lastGeneratedAt = new Date();
    await this.save();
    return true;
  }
  return false;
};

/**
 * Increment generation count
 */
qrConfigSchema.methods.incrementGenerationCount = async function () {
  this.generationCount += 1;
  this.lastGeneratedAt = new Date();
  await this.save();
};

/**
 * Get all selected field names for data inclusion
 */
qrConfigSchema.methods.getFieldsForQR = function () {
  return this.getSelectedFieldsArray();
};

const QRConfig = mongoose.model('QRConfig', qrConfigSchema);

export default QRConfig;
