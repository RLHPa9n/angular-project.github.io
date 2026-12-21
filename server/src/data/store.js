// Kho dữ liệu trong bộ nhớ cho NodeJS API (demo).
// Dữ liệu mẫu giống hệt seed của phía Angular để hai bên đồng bộ khi khởi động.

const bcrypt = require('bcryptjs');
const { bcryptRounds } = require('../config/auth.config');

function pad(value) {
  return String(value).padStart(2, '0');
}

function toIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayIso() {
  return toIso(new Date());
}

function addDaysIso(iso, days) {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

function isoOffset(days) {
  return addDaysIso(todayIso(), days);
}

function nextId(list, key) {
  return list.reduce((max, item) => Math.max(max, Number(item[key]) || 0), 0) + 1;
}

const store = {
  books: [],
  readers: [],
  borrowings: [],
  users: []
};

function seedBooks() {
  return [
    {
      bookId: 1,
      title: 'Đắc Nhân Tâm',
      author: 'Dale Carnegie',
      isbn: '9786041234567',
      category: 'Kỹ năng sống',
      publisher: 'NXB Tổng Hợp',
      publishYear: 2020,
      quantity: 8,
      available: 7,
      description: 'Nghệ thuật giao tiếp và ứng xử.'
    },
    {
      bookId: 2,
      title: 'Nhà Giả Kim',
      author: 'Paulo Coelho',
      isbn: '9780062315007',
      category: 'Tiểu thuyết',
      publisher: 'NXB Văn Học',
      publishYear: 2019,
      quantity: 6,
      available: 5,
      description: 'Hành trình theo đuổi ước mơ.'
    },
    {
      bookId: 3,
      title: 'Clean Code',
      author: 'Robert C. Martin',
      isbn: '9780132350884',
      category: 'Công nghệ',
      publisher: 'Prentice Hall',
      publishYear: 2008,
      quantity: 4,
      available: 0,
      description: 'Các nguyên tắc viết mã nguồn sạch.'
    },
    {
      bookId: 4,
      title: 'Tuổi Trẻ Đáng Giá Bao Nhiêu',
      author: 'Rosie Nguyễn',
      isbn: '9786045678901',
      category: 'Kỹ năng sống',
      publisher: 'NXB Hội Nhà Văn',
      publishYear: 2018,
      quantity: 5,
      available: 4,
      description: 'Chia sẻ về học tập và phát triển bản thân.'
    },
    {
      bookId: 5,
      title: 'Lập Trình Java Cơ Bản',
      author: 'Nguyễn Văn A',
      isbn: '9786043456789',
      category: 'Công nghệ',
      publisher: 'NXB Giáo Dục',
      publishYear: 2022,
      quantity: 4,
      available: 4,
      description: 'Giáo trình lập trình Java.'
    },
    {
      bookId: 6,
      title: 'Sapiens: Lược Sử Loài Người',
      author: 'Yuval Noah Harari',
      isbn: '9786047890123',
      category: 'Lịch sử',
      publisher: 'NXB Tri Thức',
      publishYear: 2017,
      quantity: 3,
      available: 3,
      description: 'Hành trình tiến hóa của nhân loại qua các cuộc cách mạng lớn.'
    },
    {
      bookId: 7,
      title: 'Nhà Lãnh Đạo Không Chức Danh',
      author: 'Robin Sharma',
      isbn: '9786042345678',
      category: 'Kỹ năng sống',
      publisher: 'NXB Lao Động',
      publishYear: 2019,
      quantity: 2,
      available: 1,
      description: 'Bài học về tinh thần dẫn dắt và trách nhiệm cá nhân.'
    },
    {
      bookId: 8,
      title: 'Rừng Na Uy',
      author: 'Haruki Murakami',
      isbn: '9786046789012',
      category: 'Tiểu thuyết',
      publisher: 'NXB Hội Nhà Văn',
      publishYear: 2018,
      quantity: 2,
      available: 2,
      description: 'Câu chuyện tuổi trẻ, tình yêu và những ám ảnh.'
    }
  ];
}

function seedReaders() {
  return [
    {
      readerId: 1,
      cardNumber: 'DG-0001',
      name: 'Nguyễn Minh Anh',
      email: 'minhanh.nguyen@email.com',
      phone: '0901234567',
      joinedAt: isoOffset(-400),
      status: 'ACTIVE',
      note: 'Thành viên thân thiết, thường mượn sách kỹ năng sống.'
    },
    {
      readerId: 2,
      cardNumber: 'DG-0002',
      name: 'Trần Gia Huy',
      email: 'giahuy.tran@email.com',
      phone: '0912345678',
      joinedAt: isoOffset(-320),
      status: 'ACTIVE',
      note: ''
    },
    {
      readerId: 3,
      cardNumber: 'DG-0003',
      name: 'Lê Khánh Linh',
      email: 'khanhlinh.le@email.com',
      phone: '0938123456',
      joinedAt: isoOffset(-250),
      status: 'ACTIVE',
      note: ''
    },
    {
      readerId: 4,
      cardNumber: 'DG-0004',
      name: 'Phạm Quốc Bảo',
      email: 'quocbao.pham@email.com',
      phone: '0945678901',
      joinedAt: isoOffset(-180),
      status: 'LOCKED',
      note: 'Tạm khóa do có sách quá hạn chưa trả.'
    },
    {
      readerId: 5,
      cardNumber: 'DG-0005',
      name: 'Hoàng Thu Trang',
      email: 'thutrang.hoang@email.com',
      phone: '0967345123',
      joinedAt: isoOffset(-150),
      status: 'LOCKED',
      note: 'Tạm khóa do có sách quá hạn chưa trả.'
    },
    {
      readerId: 6,
      cardNumber: 'DG-0006',
      name: 'Đỗ Anh Tuấn',
      email: 'anhtuan.do@email.com',
      phone: '0978123456',
      joinedAt: isoOffset(-120),
      status: 'ACTIVE',
      note: ''
    },
    {
      readerId: 7,
      cardNumber: 'DG-0007',
      name: 'Vũ Ngọc Mai',
      email: 'ngocmai.vu@email.com',
      phone: '0987654321',
      joinedAt: isoOffset(-90),
      status: 'ACTIVE',
      note: ''
    },
    {
      readerId: 8,
      cardNumber: 'DG-0008',
      name: 'Bùi Thanh Tùng',
      email: 'thanhtung.bui@email.com',
      phone: '0909876543',
      joinedAt: isoOffset(-45),
      status: 'ACTIVE',
      note: ''
    }
  ];
}

function seedBorrowings() {
  const rows = [
    [1, 'Nguyễn Minh Anh', 1, 1, 'Đắc Nhân Tâm', -1, 13, null, 0, ''],
    [2, 'Trần Gia Huy', 2, 2, 'Nhà Giả Kim', -1, 13, null, 0, ''],
    [3, 'Lê Khánh Linh', 3, 4, 'Tuổi Trẻ Đáng Giá Bao Nhiêu', -10, 4, null, 0, ''],
    [4, 'Phạm Quốc Bảo', 4, 3, 'Clean Code', -18, -4, null, 0, 'Quá hạn, cần liên hệ độc giả.'],
    [5, 'Hoàng Thu Trang', 5, 3, 'Clean Code', -20, -6, null, 1, 'Đã gia hạn 1 lần.'],
    [6, 'Đỗ Anh Tuấn', 6, 3, 'Clean Code', -15, -1, null, 0, ''],
    [7, 'Vũ Ngọc Mai', 7, 3, 'Clean Code', -2, 12, null, 0, ''],
    [8, 'Bùi Thanh Tùng', 8, 5, 'Lập Trình Java Cơ Bản', -3, 11, -1, 0, ''],
    [9, 'Nguyễn Minh Anh', 1, 6, 'Sapiens: Lược Sử Loài Người', -2, 12, -1, 0, ''],
    [10, 'Trần Gia Huy', 2, 7, 'Nhà Lãnh Đạo Không Chức Danh', -5, 9, -3, 0, ''],
    [11, 'Lê Khánh Linh', 3, 5, 'Lập Trình Java Cơ Bản', -4, 10, -2, 0, ''],
    [12, 'Phạm Quốc Bảo', 4, 8, 'Rừng Na Uy', -6, 8, -4, 0, ''],
    [13, 'Đỗ Anh Tuấn', 6, 7, 'Nhà Lãnh Đạo Không Chức Danh', 0, 14, null, 0, '']
  ];

  return rows.map(
    ([borrowingId, readerName, readerId, bookId, bookTitle, borrowOffset, dueOffset, returnedOffset, renewCount, note]) => ({
      borrowingId,
      readerId,
      readerName,
      bookId,
      bookTitle,
      borrowedAt: isoOffset(borrowOffset),
      dueAt: isoOffset(dueOffset),
      returnedAt: returnedOffset === null ? null : isoOffset(returnedOffset),
      renewCount,
      note
    })
  );
}

/**
 * Tài khoản mẫu cho hệ thống xác thực.
 * - Mật khẩu chỉ lưu dạng băm bcrypt (không bao giờ lưu/ghi log mật khẩu gốc).
 * - Tài khoản Google không có mật khẩu cục bộ (passwordHash = null): danh tính do Firebase xác thực,
 *   còn quyền truy cập do trạng thái phê duyệt bên dưới quyết định.
 * - Mật khẩu mẫu chỉ dùng cho môi trường phát triển/demo, xem README để biết danh sách đăng nhập thử.
 */
function seedUsers() {
  const now = new Date().toISOString();
  const rows = [
    // [name, email, password, role, status, provider, note]
    ['Quản trị viên', 'admin@bookspace.vn', 'Admin@123', 'ADMIN', 'APPROVED', 'password', 'Tài khoản quản trị mẫu.'],
    ['Độc giả mẫu', 'reader@bookspace.vn', 'Reader@123', 'READER', 'APPROVED', 'password', 'Độc giả đã được duyệt.'],
    ['Người dùng chờ duyệt', 'pending@bookspace.vn', 'Pending@123', 'READER', 'PENDING', 'password', 'Đang chờ quản trị viên phê duyệt.'],
    ['Người dùng bị từ chối', 'rejected@bookspace.vn', 'Rejected@123', 'READER', 'REJECTED', 'password', 'Yêu cầu truy cập bị từ chối.'],
    ['Người dùng bị khóa', 'disabled@bookspace.vn', 'Disabled@123', 'READER', 'DISABLED', 'password', 'Tài khoản đã bị vô hiệu hóa.'],
    ['Minh Khôi', 'minhkhoi.google@gmail.com', null, 'READER', 'APPROVED', 'google', 'Tài khoản Google đã được duyệt.'],
    ['Google Pending', 'google.pending@gmail.com', null, 'READER', 'PENDING', 'google', 'Tài khoản Google chờ duyệt.'],
    ['Google Rejected', 'google.rejected@gmail.com', null, 'READER', 'REJECTED', 'google', 'Tài khoản Google bị từ chối.']
  ];

  return rows.map(([name, email, password, role, status, provider, note], index) => ({
    userId: index + 1,
    name,
    email,
    passwordHash: password ? bcrypt.hashSync(password, bcryptRounds) : null,
    role,
    status,
    provider,
    createdAt: now,
    lastLoginAt: null,
    note
  }));
}

function seed() {
  store.books = seedBooks();
  store.readers = seedReaders();
  store.borrowings = seedBorrowings();
  store.users = seedUsers();
}

seed();

module.exports = {
  store,
  nextId,
  todayIso,
  addDaysIso,
  isoOffset,
  seed
};
