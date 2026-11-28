const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(`Cannot ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, next) {
  let error = err;

  if (err.name === 'CastError') {
    error = new AppError('Invalid id', 400);
  } else if (err.name === 'ValidationError') {
    const message = Object.values(err.errors)
      .map((item) => item.message)
      .join('. ');
    error = new AppError(message, 400);
  } else if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    const labels = {
      email: 'email',
      user: 'budget',
      category: 'budget for this category and month',
    };
    error = new AppError(`A record with this ${labels[field] || field} already exists`, 409);
  } else if (err.type === 'entity.parse.failed') {
    error = new AppError('Invalid JSON body', 400);
  }

  const status = error.statusCode && Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const message = status === 500
    ? (process.env.NODE_ENV === 'production' ? 'Something went wrong' : err.message || 'Something went wrong')
    : error.message;

  if (status === 500) console.error(err);

  res.status(status).json({ success: false, message });
}

module.exports = { notFound, errorHandler };
