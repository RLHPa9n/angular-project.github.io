function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const isAppError = !!err && err.name === 'AppError';
  const rawStatus = Number(err && (err.status || err.statusCode));
  const status = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;

  // Chỉ lộ thông điệp/mã lỗi do hệ thống tự tạo (AppError) hoặc lỗi phía client (4xx);
  // lỗi không xác định luôn trả về thông điệp chung, không lộ chi tiết nội bộ.
  const expose = isAppError || status < 500;
  const message = (expose && err && err.message) || 'Lỗi máy chủ nội bộ.';

  if (status >= 500) {
    console.error('[server]', isAppError ? err.message : err);
  }

  return res.status(status).json({
    success: false,
    message,
    code: isAppError && typeof err.code === 'string' ? err.code : undefined,
    errors: err && Array.isArray(err.errors) ? err.errors : undefined
  });
}

module.exports = errorHandler;
