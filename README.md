# Flowdesk — Workflow Automation Engine

A full stack workflow automation demo. Create manual or new order workflows with task, wait, branch, and message steps, or describe supported workflows in plain English. Workflow runs and their progress live in MongoDB so the worker can resume after restarts.

## Features

- React dashboard with workflow authoring, run history, and a persistent message log.
- Express API backed by Mongoose and MongoDB Atlas.
- MongoDB polling worker with atomic job claims, expiring leases, bounded concurrency, retries, and durable wait scheduling.
- Idempotent message creation enforced by a unique `(workflowRunId, stepId)` index.
- Parser supports simple new order/manual triggers, amount comparisons, wait durations in seconds/minutes/hours, order status updates, and follow-up messages. Unsupported descriptions produce a helpful error; edit the result before saving.
- Order trigger endpoint enqueues all active `NEW_ORDER` workflows.

## Architecture

The API writes a `WorkflowRun` with `PENDING` status and `nextRunAt`. Each worker slot claims one due run with `findOneAndUpdate`, setting `RUNNING` and a lease expiry. One step is executed per claim. Its execution log and next cursor/status are saved; a wait stores the next cursor plus future `nextRunAt` and releases the worker. Expired `RUNNING` leases are eligible for recovery. On startup the worker polls the same durable collection, so pending, due waiting, and abandoned leased work can resume. Messages use deterministic run and step keys and a database uniqueness constraint, so a retried message step is safe.

### Directory structure

```text
client/             Vite + React dashboard
  src/components/   Shared UI components (available for extension)
  src/pages/        Dashboard, workflow list/builder, run and message history
  src/services/     Axios API client
  src/hooks/        Hook extension point
server/             Express + Mongoose backend (CommonJS)
  config/            Configuration extension point
  controllers/       Route logic currently kept in routes/api.js
  middleware/        Central error handler
  models/            Workflow, run, execution log, message
  routes/            REST API
  services/          Parser and durable worker engine
  tests/             Node built-in test runner tests
  utils/             Condition evaluation
```

## Requirements and setup

Node.js 18 or newer and a MongoDB Atlas URI (or reachable MongoDB instance) are required. From this folder:

```sh
npm install --prefix server
npm install --prefix client
```

Copy `server/.env.example` to `server/.env` and set `MONGO_URI` to your database connection string. Keep the `.env` file private; it is ignored by Git. Configure the worker as needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `MONGO_URI` | required | MongoDB connection string |
| `WORKER_CONCURRENCY` | `5` | Maximum simultaneous run handlers per server process |
| `WORKER_POLL_INTERVAL_MS` | `1000` | Worker poll interval |
| `WORKER_LOCK_DURATION_MS` | `30000` | Lease duration; must exceed normal step execution time |
| `CLIENT_URL` | `http://localhost:5173` | Allowed browser origin |

Open two terminals in this project folder:

```sh
npm run server
npm run client
```

Then open `http://localhost:5173`. The API is at `http://localhost:5000/api`; `GET /api/health` reports API and database state. MongoDB credentials are used only by the server.

## API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/workflows` | Create a workflow |
| `GET` | `/api/workflows` | List workflows |
| `GET` | `/api/workflows/:id` | Get one workflow |
| `PUT` | `/api/workflows/:id` | Update a workflow, including activation |
| `DELETE` | `/api/workflows/:id` | Delete a workflow |
| `POST` | `/api/workflows/:id/trigger` | Queue a manual run; optional `{ "inputData": {} }` |
| `POST` | `/api/triggers/order` | Enqueue active order workflows with the order JSON body |
| `POST` | `/api/workflows/parse` | Parse `{ "description": "..." }` into an editable definition |
| `GET` | `/api/runs` | List the latest 100 runs; optional `?status=FAILED` |
| `GET` | `/api/runs/:id` | Get one run and its workflow |
| `GET` | `/api/runs/:id/logs` | Get ordered execution logs |
| `GET` | `/api/messages` | List stored simulated messages |
| `GET` | `/api/health` | Health and Mongo connection state |

Workflow step shapes use `id`, `type`, and `config`. A wait config is `{ "duration": 10, "unit": "seconds" }`; a branch config includes `{ "condition": { "field": "order.amount", "operator": "greater_than", "value": 500 } }`. Supported operators: `equals`, `not_equals`, `greater_than`, `less_than`, `greater_or_equal`, `less_or_equal`. Branch steps currently evaluate and log the result; steps remain sequential, so authors should place actions and waits in the intended sequence. Full true/false graph routing is a known MVP limitation.

Example workflow:

```json
{
  "name": "High value follow-up",
  "description": "Follow up on orders over $500",
  "trigger": "NEW_ORDER",
  "isActive": true,
  "steps": [
    { "id": "check-amount", "type": "BRANCH", "config": { "condition": { "field": "order.amount", "operator": "greater_than", "value": 500 } } },
    { "id": "wait-10", "type": "WAIT", "config": { "duration": 10, "unit": "seconds" } },
    { "id": "follow-up", "type": "SEND_MESSAGE", "config": { "recipient": "customer", "content": "Thanks for your order!" } }
  ]
}
```

## Tests

Run `npm test` from the project root (or `npm --prefix server test`). The committed Node test suite covers comparison evaluation, parser output/failure, and nonblocking wait scheduling. Mongo-backed integration checks for restart recovery, concurrent claim exclusion, and database uniqueness require a configured MongoDB; they are not represented as passing by the unit suite.

## Limits and delivery semantics

This MVP polls MongoDB and processes one step per claim. Polling load, query contention, and scan efficiency limit throughput as workloads grow. A lease must be longer than the slowest step; a worker crash during a slow external action can cause that action to be retried when its lease expires. Message persistence is protected against duplicates within this application. Real providers need their own idempotency keys and delivery reconciliation for end-to-end duplicate prevention. Message delivery is simulated by storing the message in MongoDB. Branch outcomes are logged but do not yet route into separate true/false step graphs.

## Design note: scaling toward 50,000 concurrent workflows

- **Horizontal workers:** Run multiple stateless worker processes, each claiming from the shared durable store; tune concurrency per host and add capacity based on queue age and execution latency.
- **Durable scheduling:** At higher volume, move due-time scheduling to a durable queue or partitioned scheduler so workers do not continuously poll a large run collection; keep MongoDB as the workflow and audit source of truth.
- **Atomic claims and locks:** Retain atomic claims with leases, renewal for long tasks, bounded retries, and dead-letter handling; ensure crashed jobs become eligible without allowing concurrent owners.
- **Indexes and query plans:** Keep compound indexes aligned with due status and schedule fields, shard or partition hot data by tenant/time when justified, and inspect query plans and index write cost.
- **Backpressure:** Bound per-worker concurrency and external provider rates, apply admission control, and scale workers from queue depth and oldest-job age instead of unbounded task creation.
- **Recovery and operations:** Add metrics, tracing, alerts, idempotency at every side-effect boundary, and replay tooling. MongoDB polling is a practical MVP, but a production queue scheduler improves latency, distribution, and isolation under large bursts.
