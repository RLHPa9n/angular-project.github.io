const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Kiểm tra dữ liệu đầu vào khi tạo phiếu mượn */
function validateBorrowing(body) {
  const errors = [];
  const push = (field, message) => errors.push({ field, message });

  const readerId = Number(body.readerId);
  const bookId = Number(body.bookId);
  const dueAt = str(body.dueAt);
  const note = str(body.note);

  if (!Number.isInteger(readerId) || readerId <= 0) push('readerId', 'Vui lòng chọn độc giả.');
  if (!Number.isInteger(bookId) || bookId <= 0) push('bookId', 'Vui lòng chọn sách.');

  if (!DATE_RE.test(dueAt) || Number.isNaN(Date.parse(dueAt))) {
    push('dueAt', 'Hạn trả phải là ngày hợp lệ (yyyy-mm-dd).');
  }

  if (note.length > 200) push('note', 'Ghi chú tối đa 200 ký tự.');

  return { value: { readerId, bookId, dueAt, note }, errors };
}

module.exports = { validateBorrowing };
