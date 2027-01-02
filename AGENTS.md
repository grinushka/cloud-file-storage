# Agent rules

Learning project: a multi-user file storage service, pnpm monorepo with `apps/api` (NestJS), `apps/web` (Vite + React) and `packages/shared` (Zod schemas and types used by both). The author must be able to explain every line, so the working style below matters as much as the code.

## Working style

- Take one focused task at a time: a module, an endpoint, a component, or a test. When asked for a whole feature or stage, propose a split into such tasks first.
- Explain what each file, setting and non-obvious line does, briefly and in plain words.
- After each implemented step, before committing, offer a file-by-file walkthrough: a numbered tree of changed files, one file per message, files with a similar change grouped and explained once.
- When a choice has real alternatives (hashing algorithm, multipart parsing, streaming approach, test doubles, UI kit), present the options and let the author decide. Record the decision in `DECISIONS.md` as "decision — alternatives — why".

## Git workflow

- Every change, however small, goes on its own branch made from the latest `main`, one focused task per branch. Commit messages use conventional commits (`feat:`, `fix:`, `chore:`, `docs:`).
- The author reviews the diff and the build, then the branch is rebased onto `main` and fast-forwarded, so history stays linear. Pull requests are not used.
- Agents commit on their branch only; merging into `main` and pushing happen after the author approves.

## Versions and docs

- Installed package: read its version from the workspace's `package.json` / `pnpm-lock.yaml` before writing code against it.
- New package: install the current major. Target majors for the stack: Node.js 24 LTS (min 22.12), NestJS 12 with the Express adapter, Express 5, Prisma 7, Zod 4, React Router 8 (`react-router` package), AWS SDK v3, latest stable PostgreSQL and Redis images.
- Write library code from the official docs for the installed version and check every API there. Most tutorials and AI answers target older majors:
  - NestJS: https://docs.nestjs.com/migration-guide, https://docs.nestjs.com/techniques/validation, https://docs.nestjs.com/openapi/introduction
  - Prisma 7: https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7 (`prisma-client` generator, connection URL in `prisma.config.ts`)
  - Express 5: https://expressjs.com/en/guide/migrating-5.html (named wildcards like `/{*splat}`)
  - connect-redis: https://github.com/tj/connect-redis (ESM named import)
  - multer: https://github.com/expressjs/multer
  - Zod 4: https://zod.dev/v4/changelog
  - React Router: https://reactrouter.com (library mode, `react-router` package)
- When code fails to compile or behaves oddly, check the API against the docs first; an option that looks plausible may not exist.
- Skills in `.claude/skills/` are reference material. Where a skill conflicts with this file or the spec (`cloud-file-storage.md`), these files win. Ask the author before adding a package because a skill recommends it.

## Stack conventions

- ESM everywhere: `"type": "module"` in every `package.json`, relative imports end in `.js`, `import.meta.dirname` / `import.meta.filename` for paths, JSON via `import ... with { type: "json" }`.
- TypeScript: `module`/`moduleResolution` `nodenext` in `apps/api` and `packages/shared`; `bundler` in `apps/web`.
- `packages/shared` depends only on Zod and plain TypeScript, runs in both browser and Node, builds with `tsc` to `dist/`. Validation rules (usernames, paths, request bodies) live there once and both apps import them from `@app/shared`.
- Request validation uses Zod schemas through Nest's standard-schema validation pipe.
- Configuration comes from env vars validated by a Zod schema in `@nestjs/config`; code reads the typed config. Parse boolean env strings explicitly.
- Tests: Vitest in every package (Supertest, Testcontainers, MSW, Playwright where relevant).
- Linting: oxlint with the single root config; per-package rules go in overrides there. `pnpm lint` must pass with zero warnings.
- Readability: separate logical steps inside a function with blank lines (after a query, around an early-return `if`, before `try`). Put the result of an awaited check in a named variable instead of writing it inside the `if`.
- Language: write code, comments, test names, test data and commit messages in English. Russian is allowed only in documents that are already in Russian.
- Exports: use named re-exports (`export { a, type B } from "./file.js"`), not `export *`, and export only what is used outside the file.

## Local data

- Read a migration's SQL before applying it. Prisma sees a renamed column as delete + add and drops its data; use `--create-only` and write `RENAME COLUMN`.
- Never run `docker compose down -v` without the author's approval: it deletes the local database, sessions and files.
- After changing `packages/shared`, build it: the apps import `dist/`, not `src/`.

## Clean architecture in apps/api

- Add a port (abstract class) with an adapter when a technology is mixed with business logic or makes it hard to test. Using a library is not a reason by itself: argon2 stays in `PasswordService` without a port.
- Port and adapter sit next to the service. Names matter to the linter: `user.repository.ts` or `file-storage.ts` for a port, `prisma-*.ts` or `s3-*.ts` for an adapter.
- Adapters turn expected library errors into Nest exceptions and rethrow the rest unchanged. Services throw Nest exceptions only for broken business rules. No own error classes or exception filters.
- A database constraint guards uniqueness. Try the insert and let the adapter turn the violation into a 409; a check before the insert loses to a parallel request.
- An in-memory fake behaves like the real adapter, including refusals: the same exception for the same case.
- Test logic with unit tests and a fake; test an adapter with e2e tests against the real technology.
- Fix an architecture lint error by moving code to the right file. Never disable the rule, rename a file to dodge it, or widen the allow list without the author's approval.

## Architecture constraints

- Browser talks to one origin: nginx serves the SPA and proxies `/api/*` to NestJS. In dev, Vite's `server.proxy` does the same. CORS stays off.
- All API routes start with `/api`. NestJS serves no static files.
- PostgreSQL stores users only, Redis stores sessions, S3 stores files.
- Errors use Nest's built-in exceptions and default response shape. Adapters catch the specific Prisma/S3 errors they expect and throw a Nest exception with their own message; unexpected errors go to the logger and surface as a generic 500. Responses never include library error text or internal storage prefixes.
- Upload and download stream through the API; memory use stays flat regardless of file size.
