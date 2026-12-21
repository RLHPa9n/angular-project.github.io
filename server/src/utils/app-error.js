class AppError extends Error {
  /**
   * @param {number} status Mã HTTP
   * @param {string} message Thông điệp an toàn để hiển thị cho người dùng
   * @param {Array<{field: string, message: string}>|null} [errors] Lỗi theo từng trường (validate)
   * @param {string|null} [code] Mã lỗi nghiệp vụ để frontend ánh xạ thông điệp
   */
  constructor(status, message, errors, code) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.errors = errors || null;
    this.code = code || null;
  }
}

module.exports = AppError;
