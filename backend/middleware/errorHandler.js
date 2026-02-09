/**
 * GLOBAL ERROR HANDLER MIDDLEWARE
 * Centralizes error handling and response formatting
 */

export const errorHandler = (err, req, res, next) => {
  console.error('[Error Handler]', {
    message: err.message,
    stack: err.stack,
    statusCode: err.statusCode || 500,
  });

  const statusCode = err.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Don't leak sensitive error information in production
  const message = isDevelopment ? err.message : 'Internal server error';
  const stack = isDevelopment ? err.stack : undefined;

  res.status(statusCode).json({
    success: false,
    message,
    ...(isDevelopment && { stack }),
    code: err.code || 'INTERNAL_ERROR',
  });
};

export default errorHandler;
