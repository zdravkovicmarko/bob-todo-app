# Bob Todo App

A single-page to-do application backed by IBM Cloudant. Built with vanilla HTML/CSS/JS (frontend) and Node.js/Express (backend API). Every push to `main` automatically builds and deploys via OpenShift CI/CD.

## 🌐 Live App

**[https://todo-db-zdravkovicmarko-dev.apps.rm1.0a51.p1.openshiftapps.com](https://todo-db-zdravkovicmarko-dev.apps.rm1.0a51.p1.openshiftapps.com)**

---

## Features

- Add todos with a title, priority level (Low / Medium / High), and due date
- Complete, delete, and filter todos (All / Active / Completed)
- Sort by date created, due date, or priority
- Colour-coded priority stripes and overdue date highlighting
- All data persisted to IBM Cloudant (NoSQL)

---

## Local Development

### Prerequisites

- Node.js 16+

### Setup

```bash
git clone https://github.com/zdravkovicmarko/bob-todo-app.git
cd bob-todo-app

# Create .env from the example and fill in your Cloudant credentials
cp .env.example .env

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Cloudant Document Schema

```json
{
  "_id": "<cloudant-generated-id>",
  "_rev": "<cloudant-revision>",
  "title": "Buy groceries",
  "priority": "medium",
  "dueDate": "2026-12-15",
  "completed": false,
  "createdAt": 1733000000000
}
```

---

## Deploying to OpenShift (first time)

The app targets the `zdravkovicmarko-dev` namespace. The existing Route (`todo-db`) and Service (`todo-svc`) are reused — no changes needed to those resources.

### One-time setup

```bash
oc login <cluster-url> --token=<your-token>
oc project zdravkovicmarko-dev

# 1. Apply secrets (edit files first with your base64-encoded values)
oc apply -f openshift/secret.yaml
oc apply -f openshift/webhook-secret.yaml

# 2. Allow GitHub webhook calls (unauthenticated)
oc apply -f openshift/add-webhooks-unauth.yaml

# 3. Apply all manifests via Kustomize
oc apply -k ./oc-kustomize/overlays/zdravkovicmarko-dev

# 4. Trigger the first build
oc start-build bob-todo-app --follow
```

### GitHub webhook (CI/CD)

After the BuildConfig is applied, copy its webhook URL:

```bash
oc describe bc/bob-todo-app | grep -A2 "Webhook GitHub"
```

In GitHub → **Settings → Webhooks → Add webhook**:
- **Payload URL**: the URL from above (with your secret substituted for `<secret>`)
- **Content type**: `application/json`
- **Secret**: your plain-text webhook secret

From then on, every `git push` to `main` triggers an automatic build and re-deploy.

---

## Project Structure

```
├── public/                        # Static frontend (HTML, CSS, JS)
├── routes/
│   └── todos.js                   # Express router for /api/todos
├── oc-kustomize/
│   ├── base/
│   │   ├── kustomization.yaml
│   │   ├── image-stream.yaml      # OpenShift ImageStream
│   │   ├── build-config.yaml      # BuildConfig (Docker, GitHub source)
│   │   └── deployment.yaml        # Deployment (pod label: app: todo-db)
│   └── overlays/zdravkovicmarko-dev/
│       └── kustomization.yaml
├── openshift/
│   ├── secret.yaml                # Cloudant credentials
│   ├── webhook-secret.yaml        # GitHub webhook secret
│   └── add-webhooks-unauth.yaml   # RBAC for unauthenticated webhooks
├── cloudant.js                    # Cloudant client initialisation
├── server.js                      # Express server entry point
├── Dockerfile
├── .env.example
└── README.md
```
