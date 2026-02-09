import joi from 'joi';

/**
 * VALIDATION SCHEMAS
 * Using Joi for comprehensive input validation
 */

// Custom password validation rules
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const passwordSchema = joi
  .string()
  .required()
  .min(8)
  .max(128)
  .pattern(passwordRegex)
  .messages({
    'string.pattern.base':
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)',
    'string.min': 'Password must be at least 8 characters long',
    'string.max': 'Password must not exceed 128 characters',
    'any.required': 'Password is required',
  });

// ============================================
// AUTH VALIDATION SCHEMAS
// ============================================

export const registerSchema = joi.object({
  username: joi
    .string()
    .required()
    .alphanum()
    .min(3)
    .max(30)
    .messages({
      'string.alphanum': 'Username can only contain letters, numbers, underscore, and hyphen',
      'string.min': 'Username must be at least 3 characters',
      'string.max': 'Username must not exceed 30 characters',
      'any.required': 'Username is required',
    }),

  email: joi
    .string()
    .required()
    .email()
    .messages({
      'string.email': 'Invalid email format',
      'any.required': 'Email is required',
    }),

  password: passwordSchema,

  confirmPassword: joi
    .string()
    .required()
    .valid(joi.ref('password'))
    .messages({
      'any.only': 'Passwords do not match',
      'any.required': 'Confirm password is required',
    }),
});

export const loginSchema = joi.object({
  emailOrUsername: joi
    .string()
    .required()
    .messages({
      'any.required': 'Email or username is required',
    }),

  password: joi
    .string()
    .required()
    .messages({
      'any.required': 'Password is required',
    }),
});

export const refreshTokenSchema = joi.object({
  refreshToken: joi
    .string()
    .required()
    .messages({
      'any.required': 'Refresh token is required',
    }),
});

// ============================================
// PROFILE VALIDATION SCHEMAS
// ============================================

export const profileSchema = joi.object({
  firstName: joi
    .string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .messages({
      'string.min': 'First name must be at least 2 characters',
      'string.max': 'First name must not exceed 50 characters',
      'any.required': 'First name is required',
    }),

  lastName: joi
    .string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .messages({
      'string.min': 'Last name must be at least 2 characters',
      'string.max': 'Last name must not exceed 50 characters',
      'any.required': 'Last name is required',
    }),

  address: joi
    .string()
    .required()
    .trim()
    .max(200)
    .messages({
      'string.max': 'Address must not exceed 200 characters',
      'any.required': 'Address is required',
    }),

  mobileNumber: joi
    .string()
    .required()
    .pattern(/^[0-9\-\+\(\)]{10,20}$/)
    .messages({
      'string.pattern.base': 'Invalid mobile number format',
      'any.required': 'Mobile number is required',
    }),

  dateOfBirth: joi
    .date()
    .required()
    .max('now')
    .custom((value, helpers) => {
      const age = new Date().getFullYear() - value.getFullYear();
      if (age < 13) {
        return helpers.error('any.only');
      }
      return value;
    })
    .messages({
      'date.max': 'Date of birth cannot be in the future',
      'any.only': 'User must be at least 13 years old',
      'any.required': 'Date of birth is required',
    }),
});

// ============================================
// QR VALIDATION SCHEMAS
// ============================================

export const qrConfigUpdateSchema = joi.object({
  selectedFields: joi.object({
    firstName: joi.boolean(),
    lastName: joi.boolean(),
    email: joi.boolean(),
    mobileNumber: joi.boolean(),
    dateOfBirth: joi.boolean(),
    address: joi.boolean(),
    userId: joi.boolean(),
  }),
});

export const qrScanSchema = joi.object({
  encryptedData: joi
    .string()
    .required()
    .hex()
    .messages({
      'string.hex': 'Invalid encrypted data format',
      'any.required': 'Encrypted data is required',
    }),

  iv: joi
    .string()
    .required()
    .hex()
    .length(32)
    .messages({
      'string.hex': 'Invalid IV format',
      'string.length': 'IV must be 32 characters (16 bytes in hex)',
      'any.required': 'IV is required',
    }),
});

// ============================================
// VALIDATION MIDDLEWARE
// ============================================

/**
 * Validate request body against schema
 */
export const validateRequest = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: messages,
      });
    }

    // Replace req.body with validated data
    req.body = value;
    next();
  };
};

export default {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  profileSchema,
  qrConfigUpdateSchema,
  qrScanSchema,
  validateRequest,
};
