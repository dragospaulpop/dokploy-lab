# Project Requirements — Full-Stack Hono + React File Manager App

## 1. Overview

We are building a **modern, full-stack file manager web application** with:

- **Server**: Hono.js (TypeScript) + Drizzle ORM + Better Auth
- **Client**: React + TanStack Router + TanStack Query + Shadcn/ui + Tailwind CSS + Framer Motion
- **Validation**: Zod (shared between client and server)
- **Storage**: PostgreSQL (relational data) + MinIO (S3-compatible object storage)
- **Architecture**: Monorepo (client + server + shared packages)
- **Testing**: TDD-first approach with unit, functional, integration, and e2e tests
- **Runtime & Package Manager**: Bun (latest)

The app will be deployed in a **multi-server environment** (app-server, db-server, storage-server, etc.) but should run locally in dev mode with the provided `docker-compose.dev.yml`.

---

## 2. Tech Stack

### Server

- **Framework**: [Hono.js](https://hono.dev/) (TypeScript)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team/) with PostgreSQL driver
- **Auth**: [Better Auth](https://better-auth.com/) for authentication
- **Validation**: [Zod](https://zod.dev/) for schema validation
- **File Uploads**: MinIO SDK (S3-compatible) with signed URL generation
- **Environment Management**: `dotenv` + `zod` for env schema validation
- **Testing**: Vitest for unit/integration, Supertest for HTTP tests

### Client

- **Framework**: React (Vite)
- **UI**: [Shadcn/ui](https://ui.shadcn.com/) + Tailwind CSS
- **Data Fetching**: TanStack Query
- **Routing**: TanStack Router
- **Animations**: Framer Motion
- **Validation**: Zod (shared with server)
- **Testing**: Vitest + React Testing Library for unit/functional tests, Playwright for e2e

### Shared

- **TypeScript** strict mode
- **ESLint** + **Prettier** for linting/formatting
- **Path aliases** for shared code
- **Shared `@/types` and `@/validation` packages** for Zod schemas

---

## 3. Project Structure

- `/apps`
  - `/server` — Hono.js API
  - `/client` — React app
- `/packages`
  - `/types` — Shared TypeScript types
  - `/validation` — Shared Zod schemas
- `/tests`
  - `/unit`
  - `/integration`
  - `/e2e`

---

## 4. Features

### Server

- REST API endpoints for:
  - Auth (register, login, logout, refresh)
  - File upload to MinIO (signed URL approach)
  - File listing for the authenticated user
  - File deletion
- Input validation with Zod
- Database migrations with Drizzle
- JWT-based auth (Better Auth)
- Error handling middleware
- Configurable CORS

### Client

- Responsive UI with Shadcn/ui + Tailwind
- Routing with TanStack Router
- Data fetching with TanStack Query
- Form validation with Zod
- Animations with Framer Motion
- Auth pages (login/register)
- Dashboard page (protected route) with:
  - File upload UI (drag-and-drop + progress)
  - File list with public signedURL access
  - Delete file option

---

## 5. Testing Strategy (TDD-first)

### Unit Tests

- Server: Vitest for services, utils, and validation schemas
- Client: Vitest + React Testing Library for components

### Functional Tests

- Server: Supertest for API endpoints
- Client: Component interaction tests

### Integration Tests

- Server: API + DB + MinIO integration with test containers
- Client: API calls to a mocked server

### E2E Tests

- Playwright for full browser tests (client + server running together)
- Scenarios: Auth flow, file upload, file listing, file deletion

---

## 6. Development Workflow

1. Write failing test (unit/functional/integration/e2e)
2. Implement feature to make test pass
3. Refactor if needed
4. Commit with conventional commits

---

## 7. Tooling & Scripts

### Dev Scripts

- `dev:server` — run server in watch mode
- `dev:client` — run client in dev mode
- `dev` — run both concurrently
- `test` — run all tests
- `test:unit` — run unit tests
- `test:integration` — run integration tests
- `test:e2e` — run Playwright tests
- `lint` — run ESLint
- `format` — run Prettier

---

## 8. Dependencies

### Server

- hono
- drizzle-orm
- pg
- better-auth
- zod
- dotenv
- @aws-sdk/client-s3

### Client

- react
- react-dom
- @tanstack/react-query
- @tanstack/router
- @shadcn/ui
- tailwindcss
- framer-motion
- zod

### Dev & Testing

- bun
- typescript
- eslint
- prettier
- vitest
- supertest
- @testing-library/react
- @playwright/test

---

## 9. Environment Variables

### Server

- `DATABASE_URL` = postgres://myapp:mypassword@db:5432/myappdb
- `JWT_SECRET` = supersecret
- `MINIO_ENDPOINT` = http://minio:9000
- `MINIO_ACCESS_KEY` = minio
- `MINIO_SECRET_KEY` = minio123

### Client

- `VITE_API_URL` = http://localhost:3000

---

## 10. Deliverables

- Monorepo with server, client, and shared packages
- Configured TDD setup
- Working local dev environment with provided `docker-compose.dev.yml`
- Ready for deployment to multi-server Dokploy lab
