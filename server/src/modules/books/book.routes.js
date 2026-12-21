const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { validateBook } = require('./book.validator');
const controller = require('./book.controller');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', validate(validateBook), controller.create);
router.put('/:id', validate(validateBook), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
