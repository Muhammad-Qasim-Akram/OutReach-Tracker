const cors = require('cors');
const express = require('express');
const agencyRouter = require('./routes/agencies');
const authRouter = require('./routes/auth');
const healthRouter = require('./routes/health');
const { notFound, errorHandler } = require('./middleware/errorHandlers');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/agencies', agencyRouter);
app.use('/api/health', healthRouter);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
