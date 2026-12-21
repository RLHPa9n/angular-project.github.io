const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/api-response');
const { parseId } = require('../../utils/parse-id');
const borrowingService = require('./borrowing.service');

exports.list = asyncHandler(async (req, res) => ok(res, borrowingService.list()));

exports.get = asyncHandler(async (req, res) => ok(res, borrowingService.get(parseId(req.params.id))));

exports.create = asyncHandler(async (req, res) => created(res, borrowingService.create(req.validated)));

exports.markReturned = asyncHandler(async (req, res) =>
  ok(res, borrowingService.markReturned(parseId(req.params.id)))
);

exports.renew = asyncHandler(async (req, res) => ok(res, borrowingService.renew(parseId(req.params.id))));

exports.remove = asyncHandler(async (req, res) => ok(res, borrowingService.remove(parseId(req.params.id))));
