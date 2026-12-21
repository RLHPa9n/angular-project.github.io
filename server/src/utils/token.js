const crypto = require('crypto');
const AppError = require('./app-error');
const { tokenSecret, tokenTtlSeconds } = require('../config/auth.config');

/**
 * Token phiên dạng chuỗi có chữ ký HMAC-SHA256: "<payload base64url>.<chữ ký base64url>".
 * Payload chỉ chứa định danh người dùng + thời hạn; vai trò/trạng thái luôn được đọc lại
 * từ kho dữ liệu ở middleware nên token không thể bị dùng để nâng quyền.
 */

// Danh sách token đã đăng xuất (jti -> thời điểm hết hạn, ms). Bị xóa khi hết hạn.
const revoked = new Map();

function sign(body) {
  return crypto.createHmac('sha256', tokenSecret).update(body).digest('base64url');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function pruneRevoked(nowMs = Date.now()) {
  for (const [jti, expiresAt] of revoked) {
    if (expiresAt <= nowMs) revoked.delete(jti);
  }
}

function signToken(userId) {
  pruneRevoked();

  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    iat: issuedAt,
    exp: issuedAt + tokenTtlSeconds,
    jti: crypto.randomBytes(12).toString('hex')
  };

  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return {
    token: `${body}.${sign(body)}`,
    expiresAt: new Date(payload.exp * 1000).toISOString()
  };
}

function invalidToken(message = 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.') {
  return new AppError(401, message, null, 'INVALID_TOKEN');
}

function verifyToken(token) {
  if (typeof token !== 'string' || token.length === 0 || token.length > 4096) {
    throw invalidToken();
  }

  const parts = token.split('.');
  if (parts.length !== 2) throw invalidToken();

  const [body, signature] = parts;
  if (!safeEqual(sign(body), signature)) throw invalidToken();

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    throw invalidToken();
  }

  if (!payload || typeof payload.sub !== 'number' || typeof payload.exp !== 'number') {
    throw invalidToken();
  }

  if (payload.exp * 1000 <= Date.now()) {
    throw new AppError(401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', null, 'TOKEN_EXPIRED');
  }

  pruneRevoked();
  if (payload.jti && revoked.has(payload.jti)) {
    throw new AppError(401, 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.', null, 'TOKEN_REVOKED');
  }

  return payload;
}

function revokeToken(token) {
  try {
    const payload = verifyToken(token);
    if (payload.jti) revoked.set(payload.jti, payload.exp * 1000);
  } catch {
    // Token đã hết hạn/không hợp lệ thì không cần thu hồi
  }
}

module.exports = { signToken, verifyToken, revokeToken };
