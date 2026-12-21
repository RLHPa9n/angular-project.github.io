const crypto = require('crypto');

// Cấu hình xác thực phía máy chủ (giá trị bí mật chỉ đọc từ biến môi trường, không lưu trong mã nguồn).

const providedSecret = (process.env.AUTH_TOKEN_SECRET || '').trim();

// Nếu chưa cấu hình AUTH_TOKEN_SECRET, sinh khóa ngẫu nhiên cho phiên chạy hiện tại.
// Token sẽ mất hiệu lực khi khởi động lại server (an toàn hơn là dùng khóa cố định trong mã nguồn).
const tokenSecret = providedSecret || crypto.randomBytes(48).toString('hex');

const parsedTtl = Number(process.env.AUTH_TOKEN_TTL_SECONDS);
const tokenTtlSeconds = Number.isFinite(parsedTtl) && parsedTtl > 0 ? Math.floor(parsedTtl) : 60 * 60 * 8;

const parsedRounds = Number(process.env.BCRYPT_ROUNDS);
const bcryptRounds = Number.isFinite(parsedRounds) && parsedRounds >= 8 && parsedRounds <= 15 ? Math.floor(parsedRounds) : 10;

module.exports = {
  tokenSecret,
  tokenTtlSeconds,
  bcryptRounds,
  usesEphemeralSecret: !providedSecret
};
