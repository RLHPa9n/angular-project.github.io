const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { validateBorrowing } = require('./borrowing.validator');
const controller = require('./borrowing.controller');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', validate(validateBorrowing), controller.create);
router.post('/:id/return', controller.markReturned);
router.post('/:id/renew', controller.renew);
router.delete('/:id', controller.remove);

module.exports = router;
