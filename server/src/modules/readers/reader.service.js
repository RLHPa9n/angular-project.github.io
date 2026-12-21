const AppError = require('../../utils/app-error');
const { store, nextId, todayIso } = require('../../data/store');

function list() {
  return store.readers.map((reader) => ({ ...reader }));
}

function findById(readerId) {
  return store.readers.find((reader) => reader.readerId === readerId);
}

function get(readerId) {
  const reader = findById(readerId);
  if (!reader) throw new AppError(404, 'Không tìm thấy độc giả.');
  return { ...reader };
}

function assertUniqueEmail(email, excludeId) {
  const target = email.toLowerCase();
  const duplicate = store.readers.find(
    (reader) => reader.readerId !== excludeId && reader.email.toLowerCase() === target
  );
  if (duplicate) {
    throw new AppError(409, `Email ${email} đã được dùng cho độc giả "${duplicate.name}".`);
  }
}

function create(data) {
  assertUniqueEmail(data.email);
  const readerId = nextId(store.readers, 'readerId');
  const reader = {
    ...data,
    readerId,
    cardNumber: `DG-${String(readerId).padStart(4, '0')}`,
    joinedAt: todayIso()
  };
  store.readers.push(reader);
  return { ...reader };
}

function update(readerId, data) {
  const existing = findById(readerId);
  if (!existing) throw new AppError(404, 'Không tìm thấy độc giả.');
  assertUniqueEmail(data.email, readerId);
  Object.assign(existing, data, { readerId });
  return { ...existing };
}

function remove(readerId) {
  const index = store.readers.findIndex((reader) => reader.readerId === readerId);
  if (index === -1) throw new AppError(404, 'Không tìm thấy độc giả.');

  const activeLoans = store.borrowings.filter((item) => item.readerId === readerId && !item.returnedAt).length;
  if (activeLoans > 0) {
    throw new AppError(409, `Không thể xóa: độc giả còn ${activeLoans} phiếu mượn chưa trả.`);
  }

  store.readers.splice(index, 1);
  return { readerId };
}

module.exports = {
  list,
  get,
  create,
  update,
  remove
};
