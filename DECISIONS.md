# Decisions

Key project decisions in the form: decision, alternatives, why.

## Pending

- [ ] Password hashing: argon2 or bcrypt
- [ ] Multipart parsing: multer or busboy
- [ ] Applying the auth guard: global guard with a public-route decorator, or guard on each controller
- [ ] File download response: `@Res()` or `StreamableFile`, and how stream errors are handled
- [ ] API type generator: orval or openapi-typescript
- [ ] Replacing S3 in tests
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
