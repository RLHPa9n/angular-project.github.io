const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const accountRoutes = require('../modules/accounts/account.routes');
const bookRoutes = require('../modules/books/book.routes');
const readerRoutes = require('../modules/readers/reader.routes');
const borrowingRoutes = require('../modules/borrowings/borrowing.routes');
const { requireAuth, requireApproved } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

const router = express.Router();

// API kiểm tra kết nối (công khai, không trả dữ liệu nghiệp vụ)
router.get('/test', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Angular da ket noi thanh cong voi Node.js Server!',
    data: { time: new Date().toISOString() }
  });
});

// Xác thực: đăng nhập / đăng ký / Google (công khai), hồ sơ + đăng xuất (cần phiên hợp lệ)
router.use('/auth', authRoutes);

// Quản lý tài khoản + phê duyệt: chỉ quản trị viên đã được duyệt
router.use('/accounts', requireAuth, requireApproved, requireRole('ADMIN'), accountRoutes);

// Nghiệp vụ thư viện: bắt buộc đăng nhập và tài khoản đã được phê duyệt
router.use('/books', requireAuth, requireApproved, bookRoutes);
router.use('/readers', requireAuth, requireApproved, readerRoutes);
router.use('/borrowings', requireAuth, requireApproved, borrowingRoutes);

module.exports = router;
