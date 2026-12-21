const multer = require('multer');
const os = require('os');
const path = require('path');

const uploadDirectory = path.join(os.tmpdir(), 'outreach-tracker-csv-imports');
const maxCsvSize = 5 * 1024 * 1024;
const csvMimeTypes = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
]);

const csvUpload = multer({
  dest: uploadDirectory,
  limits: { fileSize: maxCsvSize, files: 1, fields: 0 },
  fileFilter(req, file, callback) {
    const hasCsvExtension = path.extname(file.originalname).toLowerCase() === '.csv';
    if (!hasCsvExtension || !csvMimeTypes.has(file.mimetype.toLowerCase())) {
      const error = new Error('CSV file must use the .csv extension and a CSV content type');
      error.code = 'INVALID_CSV_FILE_TYPE';
      return callback(error);
    }
    return callback(null, true);
  },
});

module.exports = { csvUpload, uploadDirectory, maxCsvSize };
