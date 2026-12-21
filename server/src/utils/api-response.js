function ok(res, data, status = 200, message) {
  return res.status(status).json({ success: true, message, data });
}

function created(res, data, message) {
  return ok(res, data, 201, message);
}

module.exports = { ok, created };
