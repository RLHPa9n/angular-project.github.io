const AppError = require('./app-error');

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Mã không hợp lệ.');
  }
  return id;
}

module.exports = { parseId };
