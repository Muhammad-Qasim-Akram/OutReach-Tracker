require('dotenv').config();

const app = require('./app');
const { connectDatabase } = require('./config/database');

const port = Number(process.env.PORT) || 3000;

async function startServer() {
  await connectDatabase();

  return app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error(`Server startup failed: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { startServer };
