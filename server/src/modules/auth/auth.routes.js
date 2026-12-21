const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { validateLogin, validateRegister, validateGoogle } = require('./auth.validator');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/login', validate(validateLogin), controller.login);
router.post('/register', validate(validateRegister), controller.register);
router.post('/google', validate(validateGoogle), controller.google);
router.get('/me', requireAuth, controller.me);
router.post('/logout', requireAuth, controller.logout);

module.exports = router;
