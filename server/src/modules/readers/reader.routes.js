const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { validateReader } = require('./reader.validator');
const controller = require('./reader.controller');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.post('/', validate(validateReader), controller.create);
router.put('/:id', validate(validateReader), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
