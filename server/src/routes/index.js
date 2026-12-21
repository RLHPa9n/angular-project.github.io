const express = require('express');
const bookRoutes = require('../modules/books/book.routes');
const readerRoutes = require('../modules/readers/reader.routes');
const borrowingRoutes = require('../modules/borrowings/borrowing.routes');

const router = express.Router();

// API kiểm tra kết nối
router.get('/test', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Angular da ket noi thanh cong voi Node.js Server!',
    data: { time: new Date().toISOString() }
  });
});

router.use('/books', bookRoutes);
router.use('/readers', readerRoutes);
router.use('/borrowings', borrowingRoutes);

module.exports = router;
