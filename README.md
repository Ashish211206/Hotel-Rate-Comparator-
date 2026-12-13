# StayCompare

StayCompare is a full-stack hotel rate comparison demo. It searches two configurable mock suppliers in parallel and uses Temporal to coordinate retries, deadlines, progress, and cancellation.

## Stack

- React, TypeScript, Vite, and Tailwind CSS
- Node.js, Express, and TypeScript
- Temporal TypeScript SDK
- Jest, Temporal's workflow test environment, Supertest, and React Testing Library
- Docker Compose for a local Temporal server and PostgreSQL

## How it works

1. The browser submits a city and stay dates to the Express API.
2. The API starts a Temporal workflow and returns its workflow ID.
3. The workflow schedules both supplier activities concurrently. Each activity makes its HTTP request outside workflow code.
4. Temporal retries transient errors. A per-supplier deadline cancels a slow activity; its `AbortController` aborts the HTTP request.
5. The workflow compares successful offers and returns the cheapest one. Equal prices prefer Supplier A.
6. The browser polls workflow status and progress, and can request workflow cancellation.

The supplier endpoints return sample catalog data; they do not connect to real hotel inventory or booking services.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- Docker Desktop or Docker Engine with the Compose plugin

## Run locally

Install dependencies from the repository root:

```sh
npm install
```

Start Temporal and PostgreSQL:

```sh
npm run dev:infra
```

The backend defaults work for local development. To change them, copy `.env.example` to `backend/.env` and edit the values. Keep real credentials out of commits.

Run each application process in a separate terminal from the repository root:

```sh
npm run dev:backend
```

```sh
npm run dev:worker
```

```sh
npm run dev:frontend
```

Open <http://localhost:5173>. The API is at <http://localhost:4000>, and Temporal Web UI is at <http://localhost:8080>.

Stop the infrastructure containers with:

```sh
npm run stop:infra
```

The named PostgreSQL volume is retained by default.

## Mock supplier controls

The UI includes a supplier behavior panel. The API also provides these local demo endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/supplierA/hotels` | Supplier A sample offers |
| `GET` | `/supplierB/hotels` | Supplier B sample offers |
| `GET` | `/api/mock-suppliers/config` | Read current supplier behavior |
| `PUT` | `/api/mock-suppliers/config` | Change supplier behavior |
| `POST` | `/api/mock-suppliers/reset` | Restore environment defaults |

Supported modes are `SUCCESS`, `DELAY`, `TIMEOUT`, `EMPTY`, `ERROR`, and `FAIL_TWICE_THEN_SUCCESS`. Behavior-changing endpoints are disabled when `NODE_ENV=production`; the mock endpoints themselves are intended for local development and assessment demos.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/search-hotels` | Validate input and start a workflow (`202 Accepted`) |
| `GET` | `/api/search-hotels/:workflowId` | Read progress or the terminal result |
| `DELETE` | `/api/search-hotels/:workflowId` | Request cancellation of a running workflow |
| `GET` | `/health` | Check backend and Temporal connectivity (`503` if Temporal is unavailable) |

## Configuration

See `.env.example` for the supported environment variables, including the Temporal address, namespace, task queue, supplier URLs, retry policy, and deadline. The API and worker must use the same Temporal address, namespace, and task queue.

## Tests and build

Run the full automated test suite:

```sh
npm test
```

Run one workspace at a time:

```sh
npm run test:backend
npm run test:frontend
```

The tests cover rate selection and ties, supplier failures and empty results, retry recovery, parallel execution, the five-second timeout, workflow cancellation, API validation, and frontend search states.

Create production bundles:

```sh
npm run build
```

## Project layout

```text
backend/src/temporal/workflows/   Deterministic workflow orchestration
backend/src/temporal/activities/ Supplier HTTP and rate comparison activities
backend/src/suppliers/           Mock supplier APIs and sample inventory
backend/src/__tests__/           API, workflow, and supplier integration tests
frontend/src/components/         Search, progress, results, and simulator UI
frontend/src/hooks/               Search polling and cancellation state
frontend/src/__tests__/           Browser-facing UI tests
```
