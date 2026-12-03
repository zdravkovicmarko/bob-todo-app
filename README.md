# Bob Todo App

A single-page to-do application backed by IBM Cloudant. Built with vanilla HTML/CSS/JS (frontend) and Node.js/Express (backend API). Deployed to OpenShift with a full CI/CD pipeline — every push to `main` triggers an automatic build and re-deploy.

## Features

- Add todos with a title, priority level (Low / Medium / High), and due date
- Complete, delete, and filter todos (All / Active / Completed)
- Sort by date created, due date, or priority
- Colour-coded priority stripes and overdue date highlighting
- All data persisted to IBM Cloudant (NoSQL)

## Live URL

**[https://todo-db-zdravkovicmarko-dev.apps.rm1.0a51.p1.openshiftapps.com](https://todo-db-zdravkovicmarko-dev.apps.rm1.0a51.p1.openshiftapps.com)**

---

## Local Development

### Prerequisites

- Node.js 16+
- An IBM Cloud account with a Cloudant instance (IAM authentication)

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/zdravkovicmarko/bob-todo-app.git
   cd bob-todo-app
   ```

2. Create a `.env` file (see `.env.example`):
   ```
   CLOUDANT_URL=<your-cloudant-url>
   CLOUDANT_APIKEY=<your-cloudant-apikey>
   CLOUDANT_DB_NAME=todo-db
   PORT=3000
   ```

3. Install dependencies and start:
   ```bash
   npm install
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000)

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

The app uses **OpenShift BuildConfig** (Docker strategy) + **Kustomize** for config layering. The existing Route (`todo-db`) and Service (`todo-svc`) in the `zdravkovicmarko-dev` namespace are reused — no changes needed to those resources.

### 1. Log in to OpenShift

```bash
oc login <cluster-url> --token=<your-token>
oc project zdravkovicmarko-dev
```

### 2. Create the Cloudant credentials secret

Edit `openshift/secret.yaml` — replace the two placeholder values with real base64-encoded credentials:

```bash
echo -n 'https://your-cloudant-url' | base64   # → CLOUDANT_URL
echo -n 'your-api-key'              | base64   # → CLOUDANT_APIKEY
```

Then apply:

```bash
oc apply -f openshift/secret.yaml
```

> ⚠️ Never commit `secret.yaml` with real values. The file in the repo contains only placeholders.

### 3. Create the GitHub webhook secret

Pick a random secret string (keep it safe — you'll use it in GitHub too):

```bash
openssl rand -hex 20
# → e.g. a3f8c1e2d4b7...
```

Base64-encode it and put it in `openshift/webhook-secret.yaml`:

```bash
echo -n 'your-chosen-secret' | base64   # → WebHookSecretKey
```

Then apply:

```bash
oc apply -f openshift/webhook-secret.yaml
```

### 4. Allow unauthenticated webhook calls (required by GitHub)

```bash
oc apply -f openshift/add-webhooks-unauth.yaml
```

### 5. Apply all manifests via Kustomize

```bash
oc apply -k ./oc-kustomize/overlays/zdravkovicmarko-dev
```

This creates:
- `ImageStream` — local image reference (`bob-todo-app:latest`)
- `BuildConfig` — Docker build from the GitHub `main` branch → pushes to the ImageStream
- `Deployment` — runs the app, with an ImageStream trigger for automatic re-deploys

### 6. Trigger the first build manually

```bash
oc start-build bob-todo-app --follow
```

Watch the build log. When it completes, OpenShift automatically deploys the new image.

### 7. Set up the GitHub webhook (automated CI/CD)

After the BuildConfig is applied, copy its webhook URL:

```bash
oc describe bc/bob-todo-app | grep -A2 "GitHub"
# or in the OpenShift console: Builds → bob-todo-app → Webhooks → GitHub → Copy URL with Secret
```

Then in GitHub:
1. Go to **Settings → Webhooks → Add webhook**
2. **Payload URL**: paste the webhook URL from above
3. **Content type**: `application/json`
4. **Secret**: the plain-text value you chose in step 3
5. **Trigger**: Just the `push` event
6. Click **Add webhook**

From now on, every `git push` to `main` triggers an automatic OpenShift build → ImageStream update → pod re-deploy.

---

## Project Structure

```
├── public/                   # Static frontend (HTML, CSS, JS)
├── routes/
│   └── todos.js              # Express router for /api/todos
├── oc-kustomize/
│   ├── base/
│   │   ├── kustomization.yaml
│   │   ├── image-stream.yaml  # OpenShift ImageStream
│   │   ├── build-config.yaml  # BuildConfig (Docker, GitHub source)
│   │   └── deployment.yaml    # Deployment (uses app: todo-db label)
│   └── overlays/
│       └── zdravkovicmarko-dev/
│           └── kustomization.yaml
├── openshift/
│   ├── secret.yaml            # Cloudant credentials (placeholder — fill in & apply)
│   ├── webhook-secret.yaml    # GitHub webhook secret (placeholder — fill in & apply)
│   └── add-webhooks-unauth.yaml  # RBAC: allow GitHub webhook calls
├── cloudant.js               # Cloudant client initialisation
├── server.js                 # Express server entry point
├── Dockerfile                # Container image definition
├── .env.example              # Local environment variable template
└── README.md
```
