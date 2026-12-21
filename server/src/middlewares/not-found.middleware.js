function notFound(req, res) {
  return res.status(404).json({
    success: false,
    message: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}.`
  });
}

module.exports = notFound;
