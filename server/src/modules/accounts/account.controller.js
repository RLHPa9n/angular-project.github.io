const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/api-response');
const { parseId } = require('../../utils/parse-id');
const accountService = require('./account.service');

exports.list = asyncHandler(async (req, res) => ok(res, accountService.list()));

exports.updateStatus = asyncHandler(async (req, res) =>
  ok(
    res,
    accountService.updateStatus(req.auth.userId, parseId(req.params.id), req.validated.status),
    200,
    'Đã cập nhật trạng thái tài khoản.'
  )
);
