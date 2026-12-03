# Bob Todo App

A single-page to-do application backed by IBM Cloudant. Built with vanilla HTML/CSS/JS (frontend) and Node.js/Express (backend API).

## Features

- Add todos with a title, priority level (Low / Medium / High), and due date
- Complete, delete, and filter todos (All / Active / Completed)
- Sort by date created, due date, or priority
- Colour-coded priority stripes and overdue date highlighting
- All data persisted to IBM Cloudant (NoSQL)

## Prerequisites

- Node.js 16+
- An IBM Cloud account with a Cloudant instance (IAM authentication)

## Setup

1. Clone the repository
2. Create a `.env` file in the project root (see `.env.example` for the required keys):
   ```
   CLOUDANT_URL=<your-cloudant-url>
   CLOUDANT_APIKEY=<your-cloudant-apikey>
   CLOUDANT_DB_NAME=<your-database-name>
   PORT=3000
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000)

## Cloudant Document Schema

Each todo document stored in Cloudant has the following shape:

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

## Project Structure

```
├── public/          # Static frontend (HTML, CSS, JS)
├── routes/
│   └── todos.js     # Express router for /api/todos
├── openshift/       # OpenShift deployment manifests
│   ├── secret.yaml
│   ├── deployment.yaml
│   ├── service.yaml
│   └── route.yaml
├── cloudant.js      # Cloudant client initialisation
├── server.js        # Express server entry point
├── Dockerfile       # Container image definition
├── .env.example     # Environment variable template
└── README.md
```

## Deploying to OpenShift

The app is containerised and ready to deploy to the `zdravkovicmarko-dev` namespace.

### 1. Build and push the image

```bash
# Log in to your OpenShift cluster
oc login <cluster-url> --token=<your-token>

# Build using the OpenShift internal registry
oc project zdravkovicmarko-dev
oc new-build --name=bob-todo-app --binary --strategy=docker -n zdravkovicmarko-dev
oc start-build bob-todo-app --from-dir=. --follow -n zdravkovicmarko-dev
```

### 2. Create the Cloudant secret

Edit `openshift/secret.yaml` with your base64-encoded credentials, then apply:

```bash
# Encode your values
echo -n 'https://your-cloudant-url' | base64
echo -n 'your-api-key'              | base64

# Apply the secret (keep this file out of git — it contains credentials)
oc apply -f openshift/secret.yaml -n zdravkovicmarko-dev
```

### 3. Apply the remaining manifests

```bash
oc apply -f openshift/deployment.yaml -n zdravkovicmarko-dev
oc apply -f openshift/service.yaml    -n zdravkovicmarko-dev
oc apply -f openshift/route.yaml      -n zdravkovicmarko-dev
```

### 4. Get the public URL

```bash
oc get route bob-todo-app -n zdravkovicmarko-dev -o jsonpath='{.spec.host}'
```

The app will be available at `https://<route-host>`.

### Re-deploying after a code change

```bash
oc start-build bob-todo-app --from-dir=. --follow -n zdravkovicmarko-dev
oc rollout restart deployment/bob-todo-app -n zdravkovicmarko-dev
```

> **Note:** `openshift/secret.yaml` contains placeholder values and must be populated manually before applying. Never commit the populated secret to git.
