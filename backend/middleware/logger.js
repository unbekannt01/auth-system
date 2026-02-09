/**
 * REQUEST LOGGER MIDDLEWARE
 * Logs all incoming HTTP requests
 */

export const requestLogger = (req, res, next) => {
  const start = Date.now();

  // Log response when it's sent
  const originalSend = res.send;

  res.send = function (data) {
    const duration = Date.now() - start;
    const ip = req.ip || req.connection.remoteAddress;

    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.path} - Status: ${
        res.statusCode
      } - Duration: ${duration}ms - IP: ${ip}`
    );

    return originalSend.call(this, data);
  };

  next();
};

export default requestLogger;
