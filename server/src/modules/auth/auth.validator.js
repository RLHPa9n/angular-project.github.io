const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Kiểm tra dữ liệu đăng nhập bằng email + mật khẩu */
function validateLogin(body) {
  const errors = [];
  const push = (field, message) => errors.push({ field, message });

  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email) push('email', 'Vui lòng nhập email.');
  else if (!EMAIL_RE.test(email) || email.length > 120) push('email', 'Email không đúng định dạng.');

  if (!password) push('password', 'Vui lòng nhập mật khẩu.');
  else if (password.length > 200) push('password', 'Mật khẩu quá dài.');

  return { value: { email, password }, errors };
}

/** Kiểm tra dữ liệu đăng ký tài khoản mới */
function validateRegister(body) {
  const errors = [];
  const push = (field, message) => errors.push({ field, message });

  const name = str(body.name);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name) push('name', 'Vui lòng nhập họ và tên.');
  else if (name.length < 2 || name.length > 80) push('name', 'Họ và tên cần từ 2 đến 80 ký tự.');

  if (!email) push('email', 'Vui lòng nhập email.');
  else if (!EMAIL_RE.test(email) || email.length > 120) push('email', 'Email không đúng định dạng.');

  if (!password) push('password', 'Vui lòng nhập mật khẩu.');
  else if (password.length < 6) push('password', 'Mật khẩu cần có ít nhất 6 ký tự.');
  else if (password.length > 128) push('password', 'Mật khẩu tối đa 128 ký tự.');

  return { value: { name, email, password }, errors };
}

/** Kiểm tra dữ liệu đăng nhập Google (chỉ nhận Firebase ID token do client gửi lên) */
function validateGoogle(body) {
  const errors = [];
  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';

  if (!idToken) errors.push({ field: 'idToken', message: 'Thiếu mã xác thực Google.' });
  else if (idToken.length > 4096) errors.push({ field: 'idToken', message: 'Mã xác thực Google không hợp lệ.' });

  return { value: { idToken }, errors };
}

module.exports = { validateLogin, validateRegister, validateGoogle };
