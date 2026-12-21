const AppError = require('../utils/app-error');

/** Sinh middleware kiểm tra dữ liệu đầu vào bằng hàm validator(body) -> { value, errors } */
function validate(validatorFn, source = 'body') {
  return (req, res, next) => {
    try {
      const result = validatorFn(req[source] || {});
      const errors = result.errors || [];
      if (errors.length > 0) {
        return next(new AppError(422, errors[0].message, errors));
      }
      req.validated = result.value;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = validate;
