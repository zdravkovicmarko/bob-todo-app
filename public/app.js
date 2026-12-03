'use strict';

// ── Module-level state ────────────────────────────────────────────────────────
let todos = [];
let activeFilter = 'all';
let activeSort = 'createdAt';

// ── DOM refs (populated on DOMContentLoaded) ──────────────────────────────────
let list, emptyState, errorBanner, form, titleInput, prioritySelect, dueDateInput, filterBar, sortSelect;

// ── Utilities ─────────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.removeAttribute('hidden');
  setTimeout(() => errorBanner.setAttribute('hidden', ''), 4000);
}

// ── Data fetching ─────────────────────────────────────────────────────────────
async function fetchTodos() {
  try {
    const res = await fetch('/api/todos');
    if (!res.ok) throw new Error(`Server error ${res.status}`);
    todos = await res.json();
    render();
  } catch (err) {
    showError('Failed to load todos. ' + err.message);
  }
}

// ── Rendering ─────────────────────────────────────────────────────────────────
const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

function render() {
  // Filter
  let filtered;
  if (activeFilter === 'active') {
    filtered = todos.filter(t => !t.completed);
  } else if (activeFilter === 'completed') {
    filtered = todos.filter(t => t.completed);
  } else {
    filtered = todos.slice();
  }

  // Sort
  filtered.sort((a, b) => {
    if (activeSort === 'createdAt') {
      return (b.createdAt || 0) - (a.createdAt || 0);
    }
    if (activeSort === 'dueDate') {
      return (a.dueDate || '').localeCompare(b.dueDate || '');
    }
    if (activeSort === 'priority') {
      return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    }
    return 0;
  });

  // Render items
  list.innerHTML = '';
  filtered.forEach(todo => list.appendChild(createTodoElement(todo)));

  // Empty state
  if (filtered.length === 0) {
    emptyState.removeAttribute('hidden');
  } else {
    emptyState.setAttribute('hidden', '');
  }
}

function createTodoElement(todo) {
  const li = document.createElement('li');
  li.dataset.id = todo._id;
  li.dataset.rev = todo._rev;
  li.dataset.priority = todo.priority;

  if (todo.completed) li.classList.add('completed');

  // Overdue: compare date-only (strip time)
  if (!todo.completed && todo.dueDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(todo.dueDate + 'T00:00:00');
    if (due < today) li.classList.add('overdue');
  }

  li.innerHTML = `
    <input type="checkbox" class="todo-check" ${todo.completed ? 'checked' : ''}>
    <div class="todo-content">
      <span class="todo-title">${escapeHtml(todo.title)}</span>
      <div class="todo-meta">
        <span class="priority-badge">${escapeHtml(todo.priority)}</span>
        <span class="due-date">${formatDate(todo.dueDate)}</span>
      </div>
    </div>
    <button class="delete-btn" aria-label="Delete">&#x2715;</button>
  `;

  return li;
}

// ── Event handlers ────────────────────────────────────────────────────────────

// Form submit — create new todo
async function handleFormSubmit(e) {
  e.preventDefault();
  const title = titleInput.value.trim();
  const priority = prioritySelect.value;
  const dueDate = dueDateInput.value;

  try {
    const res = await fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, priority, dueDate }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }
    const doc = await res.json();
    todos.unshift(doc);
    render();
    form.reset();
  } catch (err) {
    showError('Failed to add todo. ' + err.message);
  }
}

// Event delegation on #todo-list — checkbox toggle
async function handleTodoChange(e) {
  if (!e.target.classList.contains('todo-check')) return;
  const li = e.target.closest('li');
  if (!li) return;
  const id = li.dataset.id;
  const todo = todos.find(t => t._id === id);
  if (!todo) return;

  try {
    const res = await fetch(`/api/todos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !todo.completed }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }
    const updated = await res.json();
    todo.completed = updated.completed;
    todo._rev = updated._rev;
    render();
  } catch (err) {
    showError('Failed to update todo. ' + err.message);
  }
}

// Event delegation on #todo-list — delete button
async function handleTodoClick(e) {
  if (!e.target.classList.contains('delete-btn')) return;
  const li = e.target.closest('li');
  if (!li) return;
  const id = li.dataset.id;
  const rev = li.dataset.rev;

  try {
    const res = await fetch(`/api/todos/${id}?rev=${encodeURIComponent(rev)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${res.status}`);
    }
    const idx = todos.findIndex(t => t._id === id);
    if (idx !== -1) todos.splice(idx, 1);
    render();
  } catch (err) {
    showError('Failed to delete todo. ' + err.message);
  }
}

// Filter bar click delegation
function handleFilterClick(e) {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  activeFilter = btn.dataset.filter;
  filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  render();
}

// Sort select change
function handleSortChange(e) {
  activeSort = e.target.value;
  render();
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  list = document.getElementById('todo-list');
  emptyState = document.getElementById('empty-state');
  errorBanner = document.getElementById('error-banner');
  form = document.getElementById('add-todo-form');
  titleInput = document.getElementById('todo-title');
  prioritySelect = document.getElementById('todo-priority');
  dueDateInput = document.getElementById('todo-due-date');
  filterBar = document.getElementById('filter-bar');
  sortSelect = document.getElementById('sort-select');

  form.addEventListener('submit', handleFormSubmit);
  list.addEventListener('change', handleTodoChange);
  list.addEventListener('click', handleTodoClick);
  filterBar.addEventListener('click', handleFilterClick);
  sortSelect.addEventListener('change', handleSortChange);

  fetchTodos();
});
