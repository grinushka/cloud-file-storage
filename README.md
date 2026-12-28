# Cloud File Storage

A multi-user file storage service (NestJS + React + S3 + PostgreSQL + Redis).

## Backend dev stack

The API needs three services. Docker Compose runs them in containers, as described in `compose.yaml`:

| Service     | What it stores                              | Address          |
| ----------- | ------------------------------------------- | ---------------- |
| `postgres`  | users (PostgreSQL)                          | `localhost:5433` |
| `redis`     | sessions                                    | `localhost:6379` |
| `seaweedfs` | files (an S3-compatible server run locally) | `localhost:8333` |

PostgreSQL uses port 5433 so it doesn't clash with a PostgreSQL installed on the computer (default port 5432).

### First start

You need Docker Desktop running.

1. Copy `.env.example` to `.env`. Both the API and Docker Compose read it.
2. Start the services: `docker compose up -d`
3. Check that `postgres` and `redis` are `healthy` and `seaweedfs` is `Up`: `docker compose ps`
4. Create the `user-files` bucket (the top-level container for files in S3):

   ```sh
   docker compose exec seaweedfs sh -c "echo s3.bucket.create -name user-files | weed shell"
   ```

   To list the buckets:

   ```sh
   docker compose exec seaweedfs sh -c "echo s3.bucket.list | weed shell"
   ```

5. Create the database tables: `pnpm --filter @app/api db:migrate:deploy`

The bucket is kept with the rest of the data, so create it again only after `docker compose down -v`.

### Commands

| Action                                 | Command                            |
| -------------------------------------- | ---------------------------------- |
| Start the stack in the background      | `docker compose up -d`             |
| Show the state of the services         | `docker compose ps`                |
| Follow the logs of one service         | `docker compose logs -f <service>` |
| Stop, keep the containers              | `docker compose stop`              |
| Remove the containers, keep the data   | `docker compose down`              |
| Remove the containers **and the data** | `docker compose down -v`           |

### Database and migrations

`apps/api/prisma/schema.prisma` describes the tables. `apps/api/prisma/migrations` holds the SQL files that create them, and they are committed. The Prisma client in `apps/api/src/generated` is generated from the schema and is not committed; the `build`, `dev`, `test` and `typecheck` scripts regenerate it.

| Action                                             | Command                                               |
| -------------------------------------------------- | ----------------------------------------------------- |
| Create and apply a migration after a schema change | `pnpm --filter @app/api db:migrate:dev --name <name>` |
| Apply existing migrations                          | `pnpm --filter @app/api db:migrate:deploy`            |
| Regenerate the client                              | `pnpm --filter @app/api db:generate`                  |

Never edit a migration that has been applied; create a new one. The API connects to PostgreSQL, Redis and S3 on startup, so `pnpm dev` needs all three running and the `user-files` bucket created.

### Tests

| Tests                                        | Command         | Needs Docker |
| -------------------------------------------- | --------------- | ------------ |
| Unit tests of every package                  | `pnpm test`     | no           |
| API tests with real PostgreSQL, Redis and S3 | `pnpm test:e2e` | yes          |

`pnpm test` doesn't run the API tests, so run both commands before merging.

`pnpm test:e2e` needs Docker Desktop running and Node.js 22.22 or newer, but not `docker compose up`. [Testcontainers](https://node.testcontainers.org/) starts temporary PostgreSQL, Redis and SeaweedFS containers, applies the migrations, creates the bucket and removes the containers at the end. The dev database and files are not touched. The first run is slower if Docker has to download the images.

The image versions are set in `apps/api/test/support/global-setup.ts`. When you change them in `compose.yaml`, change them there too.

### Known limitation: a file and a folder with the same name

The API contract allows a file `a` and a folder `a/` in the same place. Amazon S3 supports this, but SeaweedFS [doesn't](https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API), so locally:

- creating the folder `a/` next to an existing file `a` fails;
- saving a file `a` next to an existing empty folder `a/` makes the folder disappear. If the folder has files, they are kept.

Check this case on the production storage provider before relying on it.

### Work cycle

Run `docker compose up -d` when you start working, then `pnpm dev`. Finish with `docker compose stop` or `docker compose down`. Use `docker compose down -v` only to start over with an empty database, no sessions and no files.

PostgreSQL reads `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` only when its volume is first created. If you change them later, run `docker compose down -v` and start again. This deletes all local data.
