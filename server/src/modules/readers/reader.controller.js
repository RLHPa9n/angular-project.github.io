const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/api-response');
const { parseId } = require('../../utils/parse-id');
const readerService = require('./reader.service');

exports.list = asyncHandler(async (req, res) => ok(res, readerService.list()));

exports.get = asyncHandler(async (req, res) => ok(res, readerService.get(parseId(req.params.id))));

exports.create = asyncHandler(async (req, res) => created(res, readerService.create(req.validated)));

exports.update = asyncHandler(async (req, res) =>
  ok(res, readerService.update(parseId(req.params.id), req.validated))
);

exports.remove = asyncHandler(async (req, res) => ok(res, readerService.remove(parseId(req.params.id))));
