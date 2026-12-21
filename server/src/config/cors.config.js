const DEFAULT_ORIGINS = 'http://localhost:4200,http://127.0.0.1:4200';

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

// Chỉ cho phép các origin được khai báo rõ ràng; không bao giờ chấp nhận wildcard '*'.
const allowedOrigins = (process.env.CORS_ORIGINS || DEFAULT_ORIGINS)
  .split(',')
  .map(normalizeOrigin)
  .filter((origin) => origin && origin !== '*');

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    const error = new Error(`Origin ${origin} không được phép truy cập API.`);
    error.status = 403;
    return callback(error);
  }
};

module.exports = corsOptions;
module.exports.allowedOrigins = allowedOrigins;
