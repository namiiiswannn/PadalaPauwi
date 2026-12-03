// Reusable request validation middleware returning Section 11 exact HTTP 400 error shape.

function sendValidationError(res, errors) {
  return res.status(400).json({
    message: "Please fix the highlighted fields.",
    errors,
  });
}

function validateBody(validatorFn) {
  return async (req, res, next) => {
    try {
      const errors = await validatorFn(req.body || {}, req);
      if (errors && Object.keys(errors).length > 0) {
        return sendValidationError(res, errors);
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  sendValidationError,
  validateBody,
};
