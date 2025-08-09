# Cursor Task List — Full-Stack Hono + React File Manager App

## General Rules

- Always install the **latest versions** of all dependencies (no version pinning). Don't edit package.json to install, just run `bun install <package name>` or `bun add <package name>`.
- Use the Context7 MCP server to get the latest docs for every library
- Use **Bun** for all installs and scripts.
- Follow **TDD-first**: write tests before implementing features.
- Use **TypeScript** in strict mode.
- Use **ESLint** + **Prettier** for linting and formatting.
- Ask the user for input when multiple options are available and advise for best practice
- Bun, node and docker are already installed
- Use conbcurrently to run both dev servers
- Don't use cokmands like ` wsl.exe -e bash -lc` just use `bun`

---

## [ ] Task 1 — Monorepo Setup

- Create a **Bun workspace** with the following structure:
  - `/apps/server` — Hono.js API
  - `/apps/client` — React app
  - `/packages/types` — Shared TypeScript types
  - `/packages/validation` — Shared Zod schemas
- Configure **TypeScript project references** for all packages.
- Configure **path aliases** (`@types/*`, `@validation/*`).
- Add a root `.editorconfig`, `.gitignore`, and `README.md`.

---

## [ ] Task 2 — Server Initialization

- In `/apps/server`:
  - Initialize a **TypeScript** project with Bun.
  - Install:
    - hono
    - drizzle-orm
    - pg
    - better-auth
    - zod
    - dotenv
    - @aws-sdk/client-s3
    - vitest
    - supertest
    - eslint
    - prettier
  - Configure `tsconfig.json` with strict mode and path aliases.
  - Create `src/index.ts` with a basic Hono server and health check route.
  - Add `.env` loading with Zod validation for:
    - DATABASE_URL
    - JWT_SECRET
    - MINIO_ENDPOINT
    - MINIO_ACCESS_KEY
    - MINIO_SECRET_KEY
  - Add a `Dockerfile` for server service.

---

## [ ] Task 3 — Client Initialization

- In `/apps/client`:
  - Initialize a **Vite + React + TypeScript** project with Bun.
  - Install:
    - react
    - react-dom
    - @tanstack/react-query
    - @tanstack/router
    - @shadcn/ui
    - tailwindcss (v4)
    - motion (former framer-motion)
    - zod
    - vitest
    - @testing-library/react
    - eslint
    - prettier
  - Configure Tailwind CSS with Shadcn/ui.
  - Create a basic layout with a navigation bar and placeholder routes.
  - Add `.env` loading for:
    - VITE_API_URL
  - Add a `Dockerfile` for client service.

---

## [ ] Task 4 — Shared Packages

- In `/packages/types`:
  - Create shared TypeScript interfaces for `User`, `FileMeta`, and API responses.
- In `/packages/validation`:
  - Create Zod schemas for:
    - Auth (register, login)
    - File upload metadata

---

## [ ] Task 5 — Server Features

- Implement **Auth** with Better Auth:
  - Register, login, logout, refresh token endpoints.
  - JWT-based authentication.
- Implement **File Upload** to MinIO:
  - Signed URL generation.
  - File metadata validation with Zod.
- Implement **File Listing** for authenticated users.
- Implement **File Deletion**.
- Add **error handling middleware**.
- Add **unit tests** for services and validation.
- Add **integration tests** for API endpoints with Supertest.

---

## [ ] Task 6 — Client Features

- Implement **Auth pages**:
  - Register, login forms with Zod validation.
  - Store JWT in memory (React Query + context).
- Implement **File Upload UI**:
  - Drag-and-drop upload.
  - Progress bar.
- Implement **File List UI**:
  - Display files with public signed URLs.
  - Delete file option.
- Add **animations** with Framer Motion.
- Add **unit tests** for components.
- Add **functional tests** for forms and navigation.

---

## [ ] Task 7 — E2E Tests

- Configure Playwright in `/tests/e2e`.
- Write tests for:
  - Auth flow (register → login → dashboard).
  - File upload flow.
  - File listing and deletion.

---

## [ ] Task 8 — Dev Environment

- Use the provided `docker-compose.dev.yml` to run:
  - PostgreSQL
  - MinIO
  - Server
  - Client
- Ensure server connects to `db` and `minio` services.
- Ensure client connects to server via `VITE_API_URL`.

---

## [ ] Task 9 — CI/CD Setup

- Add GitHub Actions workflow for:
  - Linting
  - Running all tests
  - Building server and client
- Prepare for deployment to Dokploy lab.

---

## [ ] Task 10 — Final Polish

- Ensure all tests pass.
- Ensure ESLint and Prettier are clean.
- Update `README.md` with:
  - Setup instructions
  - Dev commands
  - Deployment instructions
