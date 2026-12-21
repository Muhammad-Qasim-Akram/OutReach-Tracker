function notFound(req, res, next) {
  res.status(404).json({ error: 'Not found' });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'CSV file exceeds the 5 MB limit' });
  }
  if (err.code === 'INVALID_CSV_FILE_TYPE') {
    return res.status(415).json({ error: 'CSV file must use the .csv extension and a CSV content type' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: 'Invalid CSV upload' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'An agency with this normalized website already exists' });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid agency data' });
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  const message = status === 500 ? 'Internal server error' : 'Invalid request';

  return res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };

