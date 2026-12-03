const express = require('express');
const { cloudant, DB_NAME } = require('../cloudant');

const router = express.Router();

const VALID_PRIORITIES = ['low', 'medium', 'high'];

function isValidDate(str) {
  const d = new Date(str);
  return !isNaN(d.getTime());
}

// GET /api/todos
router.get('/', async (_req, res) => {
  try {
    const result = await cloudant.postAllDocs({ db: DB_NAME, includeDocs: true });
    const docs = result.result.rows
      .map(row => row.doc)
      .filter(doc => !doc._id.startsWith('_design/'))
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/todos
router.post('/', async (req, res) => {
  const { title, priority, dueDate } = req.body;

  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'priority must be one of: low, medium, high' });
  }
  if (!dueDate || !isValidDate(dueDate)) {
    return res.status(400).json({ error: 'dueDate must be a valid date string' });
  }

  const doc = {
    title: title.trim(),
    priority,
    dueDate,
    completed: false,
    createdAt: Date.now(),
  };

  try {
    const postResult = await cloudant.postDocument({ db: DB_NAME, document: doc });
    const getResult = await cloudant.getDocument({ db: DB_NAME, docId: postResult.result.id });
    res.status(201).json(getResult.result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/todos/:id
router.put('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const getResult = await cloudant.getDocument({ db: DB_NAME, docId: id });
    const existing = getResult.result;

    const { title, priority, dueDate, completed } = req.body;
    const updated = { ...existing };

    if (title !== undefined) updated.title = title;
    if (priority !== undefined) updated.priority = priority;
    if (dueDate !== undefined) updated.dueDate = dueDate;
    if (completed !== undefined) updated.completed = completed;

    await cloudant.putDocument({ db: DB_NAME, docId: id, document: updated });

    const refreshed = await cloudant.getDocument({ db: DB_NAME, docId: id });
    res.json(refreshed.result);
  } catch (err) {
    if (err.status === 404) {
      return res.status(404).json({ error: 'Document not found' });
    }
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/todos/:id
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const { rev } = req.query;

  if (!rev) {
    return res.status(400).json({ error: 'rev query parameter is required' });
  }

  try {
    await cloudant.deleteDocument({ db: DB_NAME, docId: id, rev });
    res.json({ ok: true });
  } catch (err) {
    if (err.status === 404) {
      return res.status(404).json({ error: 'Document not found' });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
