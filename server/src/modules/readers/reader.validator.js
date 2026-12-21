const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{9,10}$/;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Kiểm tra dữ liệu đầu vào của độc giả */
function validateReader(body) {
  const errors = [];
  const push = (field, message) => errors.push({ field, message });

  const name = str(body.name);
  const email = str(body.email).toLowerCase();
  const phone = str(body.phone);
  const status = body.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE';
  const note = str(body.note);

  if (!name) push('name', 'Vui lòng nhập họ và tên độc giả.');
  else if (name.length < 2 || name.length > 80) push('name', 'Họ và tên cần từ 2 đến 80 ký tự.');

  if (!email) push('email', 'Vui lòng nhập email.');
  else if (!EMAIL_RE.test(email) || email.length > 120) push('email', 'Email không đúng định dạng.');

  if (phone && !PHONE_RE.test(phone)) {
    push('phone', 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng 0.');
  }

  if (note.length > 200) push('note', 'Ghi chú tối đa 200 ký tự.');

  return { value: { name, email, phone, status, note }, errors };
}

module.exports = { validateReader };
