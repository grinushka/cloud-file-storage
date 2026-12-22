# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

First-party packages this project uses: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md) for configuration and [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md) for OpenAPI.

Validation uses Zod through `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md).

In this app, `src/main.ts` creates the app, sets the global `api` prefix and listens on `PORT` (3000 by default). `src/app.module.ts` is the root module that imports the others, and `AppController` and `AppService` are samples. Unit tests sit beside the code as `*.spec.ts` and the e2e test is in `test/`; Vitest runs them (`pnpm test`, `pnpm test:e2e`).

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.
