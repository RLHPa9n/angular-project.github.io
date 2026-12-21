const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { requireAuth, requireFirebaseIdentity } = require('../../middlewares/auth.middleware');
const { validateLogin, validateRegister } = require('./auth.validator');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/login', validate(validateLogin), controller.login);
router.post('/register', validate(validateRegister), controller.register);

// Đăng nhập Google: Firebase ID Token gửi trong header Authorization: Bearer <idToken>
router.post('/google', requireFirebaseIdentity, controller.google);

router.get('/me', requireAuth, controller.me);
router.post('/logout', requireAuth, controller.logout);

module.exports = router;
