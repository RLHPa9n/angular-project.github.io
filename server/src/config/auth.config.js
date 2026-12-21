// Cấu hình xác thực phía máy chủ (giá trị bí mật chỉ đọc từ biến môi trường, không lưu trong mã nguồn).
// Phiên đăng nhập dùng Firebase ID Token do Firebase Admin SDK xác minh (xem firebase-admin.js),
// vì vậy không còn khóa ký token riêng của máy chủ.

const parsedRounds = Number(process.env.BCRYPT_ROUNDS);
const bcryptRounds = Number.isFinite(parsedRounds) && parsedRounds >= 8 && parsedRounds <= 15 ? Math.floor(parsedRounds) : 10;

module.exports = {
  bcryptRounds
};
