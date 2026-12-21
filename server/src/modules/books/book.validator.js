const ISBN_RE = /^[0-9-]{3,17}$/;

function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** Kiểm tra dữ liệu đầu vào của sách, trả về { value, errors } */
function validateBook(body) {
  const errors = [];
  const push = (field, message) => errors.push({ field, message });

  const title = str(body.title);
  const author = str(body.author);
  const category = str(body.category) || 'Chưa phân loại';
  const isbn = str(body.isbn);
  const publisher = str(body.publisher) || 'Đang cập nhật';
  const publishYear = Number(body.publishYear);
  const quantity = Number(body.quantity);
  const description = str(body.description);

  if (!title) push('title', 'Vui lòng nhập tên sách.');
  else if (title.length < 2 || title.length > 120) push('title', 'Tên sách cần từ 2 đến 120 ký tự.');

  if (!author) push('author', 'Vui lòng nhập tác giả.');
  else if (author.length > 80) push('author', 'Tác giả tối đa 80 ký tự.');

  if (category.length > 60) push('category', 'Thể loại tối đa 60 ký tự.');
  if (publisher.length > 100) push('publisher', 'Nhà xuất bản tối đa 100 ký tự.');

  if (isbn && isbn !== 'Đang cập nhật' && !ISBN_RE.test(isbn)) {
    push('isbn', 'ISBN chỉ gồm chữ số và dấu gạch, dài 3–17 ký tự.');
  }

  if (!Number.isInteger(publishYear) || publishYear < 1900 || publishYear > 2100) {
    push('publishYear', 'Năm xuất bản phải là số nguyên trong khoảng 1900–2100.');
  }

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    push('quantity', 'Số lượng là số nguyên từ 1 đến 9999.');
  }

  if (description.length > 600) push('description', 'Mô tả tối đa 600 ký tự.');

  return {
    value: {
      title,
      author,
      category,
      isbn: isbn || 'Đang cập nhật',
      publisher,
      publishYear,
      quantity,
      description
    },
    errors
  };
}

module.exports = { validateBook };
