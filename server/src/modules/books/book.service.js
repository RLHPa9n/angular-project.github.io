const AppError = require('../../utils/app-error');
const { store, nextId } = require('../../data/store');

function list() {
  return store.books.map((book) => ({ ...book }));
}

function findById(bookId) {
  return store.books.find((book) => book.bookId === bookId);
}

function get(bookId) {
  const book = findById(bookId);
  if (!book) throw new AppError(404, 'Không tìm thấy sách.');
  return { ...book };
}

function assertUniqueIsbn(isbn, excludeId) {
  if (!isbn || isbn === 'Đang cập nhật') return;
  const duplicate = store.books.find((book) => book.bookId !== excludeId && book.isbn === isbn);
  if (duplicate) {
    throw new AppError(409, `ISBN ${isbn} đã tồn tại ở đầu sách "${duplicate.title}".`);
  }
}

function create(data) {
  assertUniqueIsbn(data.isbn);
  const book = {
    ...data,
    bookId: nextId(store.books, 'bookId'),
    available: data.quantity
  };
  store.books.push(book);
  return { ...book };
}

function update(bookId, data) {
  const existing = findById(bookId);
  if (!existing) throw new AppError(404, 'Không tìm thấy sách.');
  assertUniqueIsbn(data.isbn, bookId);

  const onLoan = existing.quantity - existing.available;
  if (data.quantity < onLoan) {
    throw new AppError(409, `Số lượng không thể nhỏ hơn ${onLoan} bản đang được mượn.`);
  }

  Object.assign(existing, data, {
    bookId,
    available: data.quantity - onLoan
  });
  return { ...existing };
}

function remove(bookId) {
  const index = store.books.findIndex((book) => book.bookId === bookId);
  if (index === -1) throw new AppError(404, 'Không tìm thấy sách.');

  const activeLoans = store.borrowings.filter((item) => item.bookId === bookId && !item.returnedAt).length;
  if (activeLoans > 0) {
    throw new AppError(409, `Không thể xóa: còn ${activeLoans} phiếu mượn chưa trả cuốn sách này.`);
  }

  store.books.splice(index, 1);
  return { bookId };
}

/** Cập nhật tồn kho khi cho mượn / nhận trả (dùng nội bộ bởi module borrowings) */
function adjustAvailable(bookId, delta) {
  const book = findById(bookId);
  if (!book) return false;
  const next = book.available + delta;
  if (next < 0 || next > book.quantity) return false;
  book.available = next;
  return true;
}

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  adjustAvailable
};
