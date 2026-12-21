const AppError = require('../../utils/app-error');
const { store, nextId, todayIso, addDaysIso } = require('../../data/store');
const bookService = require('../books/book.service');

const MAX_ACTIVE_PER_READER = 3;
const MAX_RENEWALS = 2;
const MAX_LOAN_DAYS = 60;
const RENEW_DAYS = 7;

function list() {
  return store.borrowings.map((item) => ({ ...item }));
}

function findById(borrowingId) {
  return store.borrowings.find((item) => item.borrowingId === borrowingId);
}

function get(borrowingId) {
  const borrowing = findById(borrowingId);
  if (!borrowing) throw new AppError(404, 'Không tìm thấy phiếu mượn.');
  return { ...borrowing };
}

function create(data) {
  const today = todayIso();

  const reader = store.readers.find((item) => item.readerId === data.readerId);
  if (!reader) throw new AppError(404, 'Không tìm thấy độc giả.');
  if (reader.status !== 'ACTIVE') {
    throw new AppError(409, `Thẻ của ${reader.name} đang tạm khóa, không thể mượn sách.`);
  }

  const book = store.books.find((item) => item.bookId === data.bookId);
  if (!book) throw new AppError(404, 'Không tìm thấy sách.');
  if (book.available <= 0) {
    throw new AppError(409, `"${book.title}" đã hết trong kho, không thể cho mượn.`);
  }

  if (data.dueAt <= today) {
    throw new AppError(422, 'Hạn trả phải sau ngày mượn (hôm nay).');
  }
  if (data.dueAt > addDaysIso(today, MAX_LOAN_DAYS)) {
    throw new AppError(422, `Hạn trả tối đa ${MAX_LOAN_DAYS} ngày kể từ hôm nay.`);
  }

  const activeOfReader = store.borrowings.filter(
    (item) => item.readerId === reader.readerId && !item.returnedAt
  );
  if (activeOfReader.length >= MAX_ACTIVE_PER_READER) {
    throw new AppError(409, `Mỗi độc giả chỉ được mượn tối đa ${MAX_ACTIVE_PER_READER} cuốn cùng lúc.`);
  }
  if (activeOfReader.some((item) => item.bookId === book.bookId)) {
    throw new AppError(409, 'Độc giả đang mượn cuốn sách này, hãy trả trước khi mượn lại.');
  }

  if (!bookService.adjustAvailable(book.bookId, -1)) {
    throw new AppError(409, 'Không thể cập nhật tồn kho sách.');
  }

  const borrowing = {
    borrowingId: nextId(store.borrowings, 'borrowingId'),
    readerId: reader.readerId,
    readerName: reader.name,
    bookId: book.bookId,
    bookTitle: book.title,
    borrowedAt: today,
    dueAt: data.dueAt,
    returnedAt: null,
    renewCount: 0,
    note: data.note
  };

  store.borrowings.push(borrowing);
  return { ...borrowing };
}

function markReturned(borrowingId) {
  const borrowing = findById(borrowingId);
  if (!borrowing) throw new AppError(404, 'Không tìm thấy phiếu mượn.');
  if (borrowing.returnedAt) throw new AppError(409, 'Phiếu này đã được trả trước đó.');

  borrowing.returnedAt = todayIso();
  bookService.adjustAvailable(borrowing.bookId, 1);
  return { ...borrowing };
}

function renew(borrowingId) {
  const borrowing = findById(borrowingId);
  if (!borrowing) throw new AppError(404, 'Không tìm thấy phiếu mượn.');
  if (borrowing.returnedAt) throw new AppError(409, 'Phiếu này đã được trả, không thể gia hạn.');
  if (borrowing.dueAt < todayIso()) {
    throw new AppError(409, 'Phiếu đã quá hạn, không thể gia hạn — hãy trả sách.');
  }
  if (borrowing.renewCount >= MAX_RENEWALS) {
    throw new AppError(409, `Mỗi phiếu chỉ được gia hạn tối đa ${MAX_RENEWALS} lần.`);
  }

  borrowing.dueAt = addDaysIso(borrowing.dueAt, RENEW_DAYS);
  borrowing.renewCount += 1;
  return { ...borrowing };
}

function remove(borrowingId) {
  const index = store.borrowings.findIndex((item) => item.borrowingId === borrowingId);
  if (index === -1) throw new AppError(404, 'Không tìm thấy phiếu mượn.');

  const borrowing = store.borrowings[index];
  if (!borrowing.returnedAt) {
    bookService.adjustAvailable(borrowing.bookId, 1);
  }

  store.borrowings.splice(index, 1);
  return { borrowingId };
}

module.exports = {
  list,
  get,
  create,
  markReturned,
  renew,
  remove
};
