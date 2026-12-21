function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = Number(err && (err.status || err.statusCode)) || 500;
  const isServerError = status >= 500;
  const message = isServerError ? 'Lỗi máy chủ nội bộ.' : err.message || 'Yêu cầu không hợp lệ.';

  if (isServerError) {
    console.error('[server]', err);
  }

  return res.status(status).json({
    success: false,
    message,
    errors: err && Array.isArray(err.errors) ? err.errors : undefined
  });
}

module.exports = errorHandler;
