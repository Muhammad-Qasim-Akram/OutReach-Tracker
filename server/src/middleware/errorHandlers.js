function notFound(req, res, next) {
  res.status(404).json({ error: 'Not found' });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  const message = status === 500 ? 'Internal server error' : err.message;

  return res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
