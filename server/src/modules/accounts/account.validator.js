function validateAccountStatus(body) {
  const errors = [];
  const status = typeof body.status === 'string' ? body.status.trim().toUpperCase() : '';

  if (!status) errors.push({ field: 'status', message: 'Vui lòng chọn trạng thái tài khoản.' });

  return { value: { status }, errors };
}

module.exports = { validateAccountStatus };
