require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { cloudant, DB_NAME } = require('./cloudant');

const { PORT = 3000 } = process.env;

// Ensure database exists on startup
async function ensureDb() {
  try {
    await cloudant.putDatabase({ db: DB_NAME });
    console.log(`Database "${DB_NAME}" created.`);
  } catch (err) {
    if (err.status === 412) {
      console.log(`Database "${DB_NAME}" already exists.`);
    } else {
      console.error('Failed to ensure database:', err.message);
      process.exit(1);
    }
  }
}

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const todosRouter = require('./routes/todos');

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/todos', todosRouter);

ensureDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
});

module.exports = { cloudant, DB_NAME };
