# Decisions

Key project decisions in the form: decision, alternatives, why.

## Pending

- [ ] Multipart parsing: multer or busboy
- [ ] File download response: `@Res()` or `StreamableFile`, and how stream errors are handled
- [ ] API type generator: orval or openapi-typescript
- [ ] UI kit and form library
- [ ] Swagger in production: on or off (`SWAGGER_ENABLED`)

## Made

<!-- Template:
### <Topic>
- **Decision:**
- **Alternatives:**
- **Why:**
-->

### TypeScript version

- **Decision:** TypeScript 6 in all packages.
- **Alternatives:** TypeScript 7 (native compiler, faster), or TS 7 in shared and TS 6 in api.
- **Why:** Nest CLI 12 uses the TypeScript compiler API, which TS 7 doesn't provide. One version everywhere is simpler to reason about.

### Linting

- **Decision:** One root `.oxlintrc.json`. Categories correctness, suspicious and perf. Plugins eslint, typescript, unicorn, oxc, import, promise, node, vitest; `apps/web` adds react (includes hooks rules) and jsx-a11y. Rules that don't fit a framework are adjusted only for that app: empty decorated classes allowed in `apps/api` (Nest modules), `react-in-jsx-scope` off in `apps/web` (not needed since React 17).
- **Alternatives:** ESLint with typescript-eslint; also enabling style/pedantic categories or react-perf; turning unfitting rules off globally.
- **Why:** oxlint is fast and needs no plugin installs. The style category overlaps with the formatter, pedantic and react-perf are noisy. Scoped overrides keep the rules working everywhere else.

### Formatter

- **Decision:** oxfmt with default options (double quotes, semicolons, width 100, trailing commas, `sortPackageJson` on). VS Code formats on save with the oxc extension.
- **Alternatives:** single quotes (Nest style); Prettier or Biome; no formatter.
- **Why:** oxlint has no formatting rules, so a formatter is needed for one consistent style. oxfmt is from the same family as oxlint, and the defaults are the most common JS style and need no config.

### Dev runner

- **Decision:** `pnpm dev` builds shared once, then runs every package's `dev` script together with `pnpm -r --parallel`. Api gets a `dev` alias for `start:dev`.
- **Alternatives:** the `concurrently` package; pnpm's default dependency-ordered mode.
- **Why:** No extra dependency, and pnpm already labels each output line with its package. The ordered mode waits for each package to finish, and watchers never finish.

### Dev stack images

- **Decision:** PostgreSQL 18, Redis 8 and SeaweedFS 4, pinned to exact versions.
- **Alternatives:** PostgreSQL 19; the `latest` tag.
- **Why:** Prisma 7 lists PostgreSQL support up to 18. Exact versions don't change by surprise.

### Creating the S3 bucket

- **Decision:** A one-off command documented in the README.
- **Alternatives:** SeaweedFS creates it on startup; a separate init service in compose.
- **Why:** Closest to the spec, with no extra files or containers. It must be repeated after `docker compose down -v`.

### Password hashing

- **Decision:** argon2id from the `argon2` package with OWASP's minimum settings: 19 MiB of memory, 2 iterations, 1 thread.
- **Alternatives:** bcrypt; the package's default settings (64 MiB, 3 iterations, 4 threads).
- **Why:** OWASP's first choice for new projects. Memory use makes guessing on graphics cards expensive, and there is no 72-byte password limit as in bcrypt. The minimum settings suit a small server.

### Session expiry

- **Decision:** A session expires after 7 days without a visit (`rolling: true` in `express-session`, length from `SESSION_TTL_SECONDS`).
- **Alternatives:** it expires exactly 7 days after sign-in, the library's default.
- **Why:** Active users aren't signed out in the middle of work. The cost: every response for a signed-in user sends the cookie again, and a stolen session lasts as long as someone keeps using it.

### Applying the auth guard

- **Decision:** One global `AuthGuard` (`APP_GUARD`). Endpoints open to everyone are marked `@Public()`.
- **Alternatives:** `@UseGuards(AuthGuard)` on each controller.
- **Why:** Almost every endpoint needs sign-in. A forgotten `@Public()` closes an endpoint, which is noticed quickly; a forgotten `@UseGuards` would leave it open to everyone.

### Test containers

- **Decision:** `@testcontainers/postgresql` and `@testcontainers/redis`, plus `GenericContainer` from `testcontainers` for SeaweedFS, started once per run in Vitest's `globalSetup`. Test files run one at a time, and data is cleared before each test.
- **Alternatives:** `GenericContainer` for PostgreSQL and Redis too; separate containers for each test file.
- **Why:** The PostgreSQL and Redis packages handle readiness and connection URLs. SeaweedFS has no such package, so `global-setup.ts` sets its start command, readiness check and bucket itself. One set of containers keeps the run shorter. The cost: test files can't run in parallel.

### Repository port for users

- **Decision:** `UsersService` depends on `UserRepository`, an abstract class used as both the type and the injection token. `PrismaUserRepository` holds all Prisma code for users and turns expected Prisma errors into Nest exceptions.
- **Alternatives:** Prisma calls directly in the service; an interface plus a `Symbol` token with `@Inject()`; own error classes with an exception filter.
- **Why:** The service holds only the logic and can be tested without a database. An abstract class exists at runtime, so one name is enough and `@Inject()` isn't needed. Nest exceptions in the adapter need no extra classes or filter. The cost: the adapter knows about HTTP errors.

### No port for password hashing

- **Decision:** `UsersService` uses `PasswordService` directly, with no port in between. A port is added only when a technology is mixed with the logic or makes it hard to test, not just because a library is used.
- **Alternatives:** an abstract `PasswordHasher` with an `Argon2PasswordHasher` adapter, as in strict Clean Architecture.
- **Why:** argon2 is already isolated in `PasswordService`, and it needs no database or network, so unit tests use the real one. A port would add a file and almost no benefit. It becomes worth adding if there are two hashing methods at once or hashing moves to an external service.

### Architecture rules in the linter

- **Decision:** oxlint's built-in `no-restricted-imports` checks who may import what in `apps/api/src`, based on file names. Technology packages are forbidden by default, and a short list of wrappers and adapters is exempt. `import/no-cycle` is on for the api.
- **Alternatives:** dependency-cruiser; `eslint-plugin-boundaries`; only written rules in `AGENTS.md`; renaming wrappers and adapters to `*.client.ts` and `*.adapter.ts` so that the rules need fewer names.
- **Why:** No new package or second tool, and `pnpm lint` already runs. Written rules alone are easy to miss. The cost: the technology list is repeated in four overrides, because a later override replaces the rule's options instead of merging them, and a new technology has to be added by hand. Wrappers are listed by name because `prisma.service.ts` looks like any other service; the renaming is postponed.

### S3 startup check

- **Decision:** The API checks the bucket with `HeadBucket` on startup and stops if it is missing or can't be accessed, with a separate message for each case.
- **Alternatives:** one general message; finding out on the first file request.
- **Why:** A setup mistake shows up immediately, and the message says what to fix. The cost: the API doesn't start while S3 is unavailable.

### S3 in tests

- **Decision:** The S3 adapter is tested against a real SeaweedFS in Testcontainers (`GenericContainer`). `vi.spyOn` is used only for errors that are hard to cause for real.
- **Alternatives:** only a mock of the AWS SDK client (`aws-sdk-client-mock`); only SeaweedFS.
- **Why:** SeaweedFS differs from Amazon S3 in ways a mock wouldn't show. The cost: the tests need Docker and run longer.

### Path validation

- **Decision:** Zod schemas in `packages/shared` validate paths and convert them to one Unicode form (NFC). They don't fix anything else, and there is no separate normalize function.
- **Alternatives:** validate only and keep the input unchanged; also export `normalizePath()`.
- **Why:** The same-looking name can't become two different S3 keys, and nobody can normalize a path but forget to validate it. The cost: a returned name can differ from the sent one in bytes, and search must normalize its query too.

### Where paths are checked in the API

- **Decision:** The S3 adapter builds every key through one of four functions, each with its shared schema: `toFileKey`, `toFolderKey`, `toResourceKey` (file or folder) and `toFolderPrefix`, the only one that accepts the root `""`. Each also checks the 1024-byte key limit and throws a 400. Endpoints will also validate their input.
- **Alternatives:** one `toKey` that accepts any path including the root; one `toKey` that takes the schema as a parameter; only endpoints validate; a branded type that only the schemas can create; the byte limit in `packages/shared`.
- **Why:** An S3 key can't be built from a bad path even if an endpoint forgets the check. That includes the wrong shape: `deleteFolder` can't get the root and wipe the user's files, and the folder `docs` can't match `docs-old/` as a prefix. Only the API knows the user prefix. The cost: four functions instead of one, paths are checked twice, and the frontend learns about the byte limit only from the response.
