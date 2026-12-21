const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { validateAccountStatus } = require('./account.validator');
const controller = require('./account.controller');

// Toàn bộ router này đã được bọc requireAuth + requireApproved + requireRole('ADMIN') ở routes/index.js
const router = express.Router();

router.get('/', controller.list);
router.patch('/:id/status', validate(validateAccountStatus), controller.updateStatus);

module.exports = router;
