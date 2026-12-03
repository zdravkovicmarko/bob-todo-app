# Todo App — Implementation Plan

## Overview

Build a single-page To-Do web application backed by IBM Cloudant. The app is a vanilla HTML/CSS/JS frontend served by a Node.js/Express backend, which acts as a secure API proxy to Cloudant (keeping credentials server-side). Each to-do item has a **title**, a **priority level** (Low / Medium / High), and a **due date**. The design uses colour purposefully to communicate priority and due-date urgency, keeping the UI clean and immediately usable.

---

## Architecture

```
Browser (SPA)
  └── fetch() → Express API (/api/todos)
                  └── @ibm-cloud/cloudant SDK → IBM Cloudant DB
```

All Cloudant credentials live in a `.env` file, never exposed to the browser.

---

## Cloudant Instance (Pre-existing — reuse from previous project)

| Key | Value |
|-----|-------|
| `CLOUDANT_URL` | `https://2b4ecf77-723a-4071-8537-69dca2ea6bc4-bluemix.cloudantnosqldb.appdomain.cloud` |
| `CLOUDANT_DB_NAME` | `todo-db` |
| `CLOUDANT_APIKEY` | `bnHHBK1sv1IUCfG1x6z7RgjF9lBYdi0VHHyEWylUMEBo` |
| `PORT` | `3000` |

> The `.env` file must be created with these values and must NOT be committed. A `.env.example` with empty values will be committed instead.
> Note: `CLOUDANT_DB_NAME` is the env var name used in this project (matches the existing instance's DB name `todo-db`).

---

## Sub-Tasks

---

### Sub-Task 1 — Project Scaffolding, Credentials & Backend Setup

**Intent**
Initialise the Node.js project, populate credentials, install dependencies, and wire up an Express server with Cloudant SDK integration. Because the Cloudant instance already exists, this sub-task also creates the `.env` file directly with the known credentials.

**Expected Outcomes**
- `package.json` exists with all required dependencies and scripts.
- `.env` exists at the project root with the pre-existing Cloudant credentials filled in.
- `.env.example` exists with empty values and is committed.
- `.gitignore` excludes `node_modules/` and `.env`.
- `server.js` starts an Express server on port 3000.
- On startup, the server ensures the `todo-db` Cloudant database exists (creates it if not — idempotent).
- The server serves `public/` as static files.
- `GET /api/health` returns `{ status: "ok" }`.

**Todo List**
1. Run `npm init -y` to create `package.json`.
2. Install production dependencies: `express`, `@ibm-cloud/cloudant`, `dotenv`, `cors`.
3. Install dev dependency: `nodemon`.
4. Add `"start": "node server.js"` and `"dev": "nodemon server.js"` scripts to `package.json`.
5. Create `.env` with the following (using the pre-existing credentials):
   ```
   CLOUDANT_URL=https://2b4ecf77-723a-4071-8537-69dca2ea6bc4-bluemix.cloudantnosqldb.appdomain.cloud
   CLOUDANT_APIKEY=bnHHBK1sv1IUCfG1x6z7RgjF9lBYdi0VHHyEWylUMEBo
   CLOUDANT_DB_NAME=todo-db
   PORT=3000
   ```
6. Create `.env.example` with the same keys but empty values.
7. Create `.gitignore` including `node_modules/` and `.env`.
8. Create `server.js`:
   - Load `.env` with `dotenv`.
   - Initialise `CloudantV1` using `IamAuthenticator` with `CLOUDANT_APIKEY` and `CLOUDANT_URL`.
   - On startup, call `putDatabase` for `CLOUDANT_DB_NAME` — treat HTTP 412 (already exists) as success.
   - Mount `express.static('public')`.
   - Register `GET /api/health` → `{ status: "ok" }`.
9. Create the empty `public/` directory.

**Relevant Context**
- Cloudant SDK: `@ibm-cloud/cloudant` — use `CloudantV1` class with `IamAuthenticator` from `ibm-watson/auth`.
- `putDatabase` returns a 412 PreconditionFailed if the DB already exists; catch and ignore that specific error code.

**Status:** [ ] pending

---

### Sub-Task 2 — REST API Endpoints

**Intent**
Implement the four CRUD endpoints that the frontend will consume, connecting to the existing `todo-db` Cloudant database.

**Expected Outcomes**
- `GET /api/todos` — returns all to-do documents as a flat array, sorted by `createdAt` descending.
- `POST /api/todos` — creates a new to-do; validates `title`, `priority`, and `dueDate`; returns the created document with `_id` and `_rev`.
- `PUT /api/todos/:id` — updates an existing to-do (supports toggling `completed`, editing any field); returns the updated document.
- `DELETE /api/todos/:id` — deletes a to-do; accepts `rev` as a query param.

**Todo List**
1. Create `routes/todos.js` and mount it in `server.js` at `/api/todos`.
2. Implement `GET /`:
   - Call `postAllDocs` with `includeDocs: true`.
   - Map the `rows` array to extract `doc` objects, filter out design documents (ids starting with `_design`).
   - Sort by `createdAt` descending before returning.
3. Implement `POST /`:
   - Validate: `title` non-empty string, `priority` one of `low|medium|high`, `dueDate` a valid date string.
   - Build `{ title, priority, dueDate, completed: false, createdAt: Date.now() }`.
   - Call `postDocument` and return the created doc (fetch with `getDocument` after creation to get full doc with `_id`/`_rev`).
4. Implement `PUT /:id`:
   - Call `getDocument` to fetch current doc and its `_rev`.
   - Merge incoming fields (`title`, `priority`, `dueDate`, `completed`) onto the existing doc.
   - Call `putDocument` with the merged doc.
   - Return the updated document.
5. Implement `DELETE /:id`:
   - Expect `rev` as a query string param (`?rev=...`).
   - Call `deleteDocument` with `{ db, docId: id, rev }`.
   - Return `{ ok: true }`.
6. Use consistent JSON error responses: `{ error: "message" }` with appropriate HTTP status codes (400 for validation, 404 for not found, 500 for Cloudant errors).

**Relevant Context**
- `server.js` exports the `cloudant` client instance; `routes/todos.js` imports it.
- Design documents (Cloudant internal) have `_id` starting with `_design/` — always filter them out from list results.
- Always fetch the latest `_rev` from Cloudant before a PUT/DELETE to avoid 409 conflicts.

**Status:** [ ] pending

---

### Sub-Task 3 — Frontend HTML Structure

**Intent**
Create the single HTML page with all the structural elements the app needs — header, add-todo form, filter/sort controls, and the to-do list container.

**Expected Outcomes**
- `public/index.html` exists and is well-structured with semantic HTML.
- The page has: a header with the app title, an add-todo form (title, priority, due date, submit), filter tabs (All / Active / Completed), a sort dropdown, a `<ul>` list container, and an empty-state message.
- All interactive elements have `id` or `data-*` attributes for JS to hook into.
- The page links to `styles.css` and `app.js`.

**Todo List**
1. Create `public/index.html` with `<!DOCTYPE html>`, charset, and viewport meta tags.
2. Add `<header>` with the app name ("Todos") and a subtle tagline.
3. Add `<form id="add-todo-form">` with:
   - `<input type="text" id="todo-title">` (placeholder: "What needs to be done?")
   - `<select id="todo-priority">` with options: Low (`low`), Medium (`medium`), High (`high`)
   - `<input type="date" id="todo-due-date">`
   - `<button type="submit">Add</button>`
4. Add a filter bar `<div id="filter-bar">` with three `<button data-filter="all|active|completed">` buttons.
5. Add a `<div id="controls-bar">` containing a `<select id="sort-select">` with options: By Due Date (`dueDate`), By Priority (`priority`), By Created (`createdAt`).
6. Add `<ul id="todo-list">` as the main list container.
7. Add `<p id="empty-state" hidden>No todos yet. Add one above!</p>`.
8. Add `<div id="error-banner" hidden></div>` for error messages.
9. Link stylesheet and script.

**Relevant Context**
- Keep HTML purely structural — no inline styles or scripts.
- `data-id` and `data-rev` on `<li>` elements will store Cloudant doc IDs for event delegation in JS.

**Status:** [ ] pending

---

### Sub-Task 4 — Visual Design (CSS)

**Intent**
Craft a clean, purposeful visual design that uses colour to communicate priority and urgency without being overwhelming. The result should feel modern, minimal, and immediately usable.

**Expected Outcomes**
- A cohesive colour system: neutral base (off-white), one accent for interactive elements, three priority colours.
- Priority colours applied as a 4px left-border stripe on each to-do card: Low = teal-green, Medium = amber, High = coral-red.
- Overdue items: red date text + light red background tint on the date badge.
- Completed items: strikethrough title, reduced card opacity.
- Responsive layout: single-column, max-width 640px, works on mobile and desktop.
- No gradients — flat colours, whitespace, and subtle shadows only.

**Todo List**
1. Create `public/styles.css`.
2. Define CSS custom properties at `:root`:
   - `--bg: #f5f5f7`, `--card: #ffffff`, `--border: #e0e0e5`
   - `--accent: #4361ee`, `--accent-hover: #3451d1`
   - `--priority-low: #4caf86`, `--priority-medium: #f0a500`, `--priority-high: #e05252`
   - `--text: #1a1a2e`, `--text-muted: #6b7280`
   - `--overdue-bg: #fff0f0`, `--overdue-text: #e05252`
   - `--radius: 10px`, `--shadow: 0 2px 8px rgba(0,0,0,0.07)`
3. Apply a CSS reset (box-sizing, margin/padding reset, font).
4. Style the page: `background: var(--bg)`, centred column, `max-width: 640px`, `padding: 2rem 1rem`.
5. Style the header: large bold app title (`font-size: 2rem`), muted subtitle.
6. Style the add-todo form as a card (`background: var(--card)`, `border-radius: var(--radius)`, `box-shadow: var(--shadow)`):
   - Title input takes full width.
   - Priority select, date input, and submit button sit in a row on desktop; stack on mobile.
7. Style form inputs consistently: same height, `border: 1px solid var(--border)`, `border-radius: 6px`, accent focus ring.
8. Style the filter bar: flex row of pill buttons; active button gets `background: var(--accent)`, white text; inactive gets transparent bg, muted text.
9. Style each `<li>` todo card:
   - `background: var(--card)`, `border-radius: var(--radius)`, `box-shadow: var(--shadow)`.
   - `border-left: 4px solid` coloured by priority using `data-priority` attribute selector.
   - Flex layout: checkbox left, title+meta centre, delete button right.
   - `.overdue .due-date` → `color: var(--overdue-text)`, `background: var(--overdue-bg)`, rounded pill badge.
10. Style `.completed` li: `opacity: 0.5`, title gets `text-decoration: line-through`.
11. Style the empty-state and error banner: centred, muted text; error banner red background, white text, auto-dismiss via JS.
12. Hover transitions: `box-shadow` lift on cards, opacity on delete button (visible on hover only).
13. Responsive breakpoint at `max-width: 480px` — stack the form row vertically, reduce padding.

**Relevant Context**
- Use `li[data-priority="low"] { border-left-color: var(--priority-low); }` etc. for priority stripe — avoids JS needing to set inline styles.
- The delete button should use a minimal icon or "✕" text, styled as a ghost button.

**Status:** [ ] pending

---

### Sub-Task 5 — Frontend JavaScript (SPA Logic)

**Intent**
Implement the client-side application logic: fetching todos, rendering them, handling add/complete/delete, and filtering/sorting — all via `fetch()` calls to the Express API.

**Expected Outcomes**
- On page load, all todos are fetched and rendered.
- Submitting the form creates a new todo and re-renders the list.
- Clicking the checkbox toggles `completed` via PUT and re-renders.
- Clicking the delete button removes the todo via DELETE and re-renders.
- Filter buttons and sort control re-order/filter the rendered list client-side (no extra network calls).
- Overdue detection works: due date in the past + not completed → `.overdue` class on the card.
- API errors are caught and shown via the error banner (auto-dismisses after 4 seconds).

**Todo List**
1. Create `public/app.js`.
2. Declare module-level state: `let todos = []`, `let activeFilter = 'all'`, `let activeSort = 'createdAt'`.
3. Write `fetchTodos()` — `GET /api/todos`, populate `todos`, call `render()`.
4. Write `render()`:
   a. Apply active filter to `todos` → `filtered` array.
   b. Apply active sort to `filtered`.
   c. Clear `#todo-list`, call `createTodoElement(todo)` for each, append to list.
   d. Toggle `#empty-state` hidden based on filtered length.
5. Write `createTodoElement(todo)`:
   - Create `<li>` with `data-id`, `data-rev`, `data-priority` attributes.
   - Add `.completed` class if `todo.completed`.
   - Add `.overdue` class if `new Date(todo.dueDate) < new Date()` and `!todo.completed`.
   - Structure: checkbox (checked if completed), `<span class="todo-title">`, `<span class="due-date">`, delete button (`✕`).
   - Format the due date for display (e.g. `DD MMM YYYY`).
6. Wire `#add-todo-form` submit:
   - Prevent default.
   - `POST /api/todos` with `{ title, priority, dueDate }`.
   - On success: unshift returned doc into `todos`, re-render, reset form.
7. Use event delegation on `#todo-list`:
   - Checkbox `change` → find todo by `data-id`, `PUT /api/todos/:id` with `{ completed: !todo.completed }`, update `todos[i]` in place (update `_rev` from response), re-render.
   - Delete button `click` → `DELETE /api/todos/:id?rev=<rev>`, splice from `todos`, re-render.
8. Wire filter buttons (`#filter-bar` click delegation) → set `activeFilter`, update active class, re-render.
9. Wire sort select (`#sort-select` change) → set `activeSort`, re-render.
10. Write `showError(msg)` — set `#error-banner` text, remove `hidden`, set `setTimeout` to re-add `hidden` after 4s.
11. Call `fetchTodos()` on `DOMContentLoaded`.

**Relevant Context**
- Priority sort order: high > medium > low — map to numeric weight for comparison.
- Always update `todo._rev` after a PUT response to keep the local state in sync with Cloudant's latest `_rev`.
- `data-id` and `data-rev` on `<li>` make event delegation straightforward without array index lookups.

**Status:** [ ] pending

---

### Sub-Task 6 — Final Polish & README

**Intent**
Final end-to-end validation, minor UX touches, and documentation so the project is ready to run.

**Expected Outcomes**
- The app runs with `npm run dev` after the `.env` file is in place.
- README.md documents: project description, prerequisites, setup steps, and Cloudant DB structure.
- `.env.example` is committed; `.env` is not.
- No browser console errors or server errors on normal use.

**Todo List**
1. Test the full user journey: add todo → complete todo → delete todo → filter All/Active/Completed → sort.
2. Verify overdue highlighting (create a todo with a past due date).
3. Verify the empty state appears correctly.
4. Check mobile layout (narrow viewport in DevTools).
5. Update `README.md` with: description, prerequisites (Node.js 16+), setup steps (clone → create `.env` → `npm install` → `npm run dev`), and the Cloudant document schema.
6. Verify `.env` is in `.gitignore` and `.env.example` is tracked by git.
7. Final `git add` / `git commit`.

**Relevant Context**
- Node.js 16+ is sufficient (no native fetch used in the backend; SDK handles HTTP).

**Status:** [ ] pending

---

## File Structure (Target)

```
bob-todo-app/
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── routes/
│   └── todos.js
├── server.js
├── package.json
├── .env               ← not committed (pre-filled with Cloudant credentials)
├── .env.example       ← committed (empty values)
├── .gitignore
└── README.md
```
