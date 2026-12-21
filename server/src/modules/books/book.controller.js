const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/api-response');
const { parseId } = require('../../utils/parse-id');
const bookService = require('./book.service');

exports.list = asyncHandler(async (req, res) => ok(res, bookService.list()));

exports.get = asyncHandler(async (req, res) => ok(res, bookService.get(parseId(req.params.id))));

exports.create = asyncHandler(async (req, res) => created(res, bookService.create(req.validated)));

exports.update = asyncHandler(async (req, res) =>
  ok(res, bookService.update(parseId(req.params.id), req.validated))
);

exports.remove = asyncHandler(async (req, res) => ok(res, bookService.remove(parseId(req.params.id))));
