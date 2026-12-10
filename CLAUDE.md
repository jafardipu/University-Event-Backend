# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev            # ts-node-dev with --transpile-only (no type checking) on src/server.ts
npm run build          # tsc -> dist/
npm run start:prod     # node dist/server.js
npx tsc --noEmit       # type-check only (dev server skips type checking)
npm run lint:check     # eslint (.js/.ts)
npm run lint:fix
npm run prettier:fix
npm run generate       # interactive scaffolder for a new module (see below)
```

There is no test suite (`npm test` just exits with an error). Husky + lint-staged run `lint-prettier` on staged `src/**/*.ts`, but `lint:check` is currently broken (`--ignore-path` is not supported with the flat `eslint.config.mjs`).

Use Node 20/22/24 LTS (`engines` in package.json). On Node 25+ the server crashes at startup in `buffer-equal-constant-time` (a `jsonwebtoken`/`firebase-admin` dependency that uses the removed `SlowBuffer`).

Line endings: the repo stores LF, but working copies may have been converted to CRLF. Keep edited files LF.

Note: `npm start` is `tsc --watch`, not a server.

## Runtime requirements

- `.env` at repo root (gitignored); every variable is documented in [.env.example](.env.example) and read in [src/app/config/index.ts](src/app/config/index.ts). `AWS_REGION` must be set or the S3 client throws at import. `NODE_ENV=development` adds `err`/`stack` to error responses.
- Firebase service account: loaded at runtime by [utils/firebase.ts](src/app/utils/firebase.ts) from `FIREBASE_SERVICE_ACCOUNT_PATH` (fallback `src/app/firebase/firebase.json`). If missing, push is skipped and the build still works.
- On startup, [defaultTask.ts](src/app/utils/defaultTask.ts) migrates the old `seat_1` index and seeds admin/staff from `SEED_*` env vars only if none exist.

## Architecture

Express + Mongoose + Zod, TypeScript (CommonJS). Entry: [src/server.ts](src/server.ts) connects Mongo, runs `defaultTask`, and listens; [src/app.ts](src/app.ts) wires middleware and mounts all routes under `/api/v1` via [src/app/routes/index.ts](src/app/routes/index.ts). Static files and EJS/HTML templates (emails, payment pages) live in `public/`.

### Module pattern

Each feature in `src/app/modules/<name>/` follows `route → controller → service → model`:

- `*.route.ts` — Express `Router`; chains `auth(...roles)`, optional multer, `validateRequest(zodSchema)`, then a controller. Must be registered in `routes/index.ts`.
- `*.controller.ts` — wrapped in `catchAsync`, calls the service, and always replies via `sendResponse(res, { statusCode, success, message, data, meta? })`.
- `*.service.ts` — business logic; throw `AppError(httpStatus.X, msg)` for expected failures. Exported as a `<name>Service` object.
- `*.models.ts` / `*.interface.ts` / `*.validation.ts` / `*.constants.ts` / `*.utils.ts`.

`npm run generate` scaffolds this file set interactively. Its generated service imports `QueryBuilder` from `../../builder/QueryBuilder`; the real path is `../../class/builder/QueryBuilder`, so fix that import after generating.

### Cross-cutting pieces

- **Auth** ([middleware/auth.ts](src/app/middleware/auth.ts)): `Authorization: Bearer <jwt>`; loads the user, rejects deleted users, and checks the **database** role against the allowed roles; `req.user` = token payload `{ userId, role, email }`. Roles are in `USER_ROLE` in [user.constants.ts](src/app/modules/user/user.constants.ts) (`super_admin`, `sub_admin`, `admin`, `user`, `faculty`, `student`, `staff`). Attendees (mobile app) are `student`/`faculty`/`user`; add those roles when a route is meant for the app.
- **Login flows**: admin/staff use email + password (`/auth/login/admin`, `/auth/login/staff`). Attendees are pre-created by admin, then `PATCH /users/register` → OTP email → `/otp/verify-otp` (header `token` = short-lived OTP token) returns access + refresh tokens. Password reset: `forgot-password` → `verify-otp` → `reset-password`; `verification.status` means "current OTP verified" and is reset after use. OTP attempts are capped (`MAX_OTP_ATTEMPTS`).
- **Never trust the body for user updates**: `user.service.ts` whitelists fields per endpoint (`REGISTER_FIELDS`, `SELF_UPDATE_FIELDS`, `ADMIN_UPDATE_FIELDS`). `validateRequest` does not replace `req.body` with the parsed result, so unknown keys pass through Zod. `findByIdAndUpdate` skips the password-hash `pre('save')` hook, so hash manually.
- **User serialization**: the user schema's `toJSON` strips `password` and the OTP fields, so returning user documents is safe; don't bypass it with `.lean()` in responses.
- **Rate limits** ([middleware/rateLimiter.ts](src/app/middleware/rateLimiter.ts)): `apiLimiter` on all of `/api/v1`, stricter `authLimiter` on login/OTP/register/reset routes (in-memory store, per process). CORS is limited to `CORS_ORIGINS`.
- **Validation**: `validateRequest` parses `{ body, files, file, cookies }`, so Zod schemas must wrap fields under `body: z.object({...})`. For multipart requests, `parseData()` turns a JSON string in `req.body.data` into `req.body`.
- **Errors**: [globalErrorhandler.ts](src/app/middleware/globalErrorhandler.ts) normalizes Zod, Mongoose validation/cast, duplicate key (11000), Multer and `AppError` into `{ success:false, message, errorSources }`.
- **Listing/pagination**: `QueryBuilder` ([class/builder/QueryBuilder.ts](src/app/class/builder/QueryBuilder.ts)) chains `.search(fields).filter().paginate().sort().fields()` from query params (`searchTerm`, `page`, `limit`, `sort`, `fields`); `countTotal()` returns `meta`.
- **Soft delete**: models carry `isDeleted`; several schemas add `pre('find'|'findOne'|'aggregate')` hooks that exclude deleted docs, and services set `query.isDeleted = false` and `isDeleted: true` on delete instead of removing.
- **Files**: uploads usually use multer `memoryStorage` and then `uploadToS3` ([utils/s3.ts](src/app/utils/s3.ts)), which returns a public S3 URL. `middleware/fileUpload.ts` (disk storage) also exists.
- **Email/OTP**: `utils/mailSender.ts` (nodemailer/Gmail SMTP), used by the `otp` and `auth` modules for verification and password reset.
- Socket.io, Redis, BullMQ and Stripe are dependencies with stubs or config entries (`utils/socket.ts` is empty, `global.socketio` is declared but not assigned), but they are not wired up yet.

### Domain notes

- `events`: the service allows only **one** event to exist (`createEvents` rejects if one exists); dashboard endpoints such as `/event/check-in-chart` read `Events.find()[0]`.
- `announcements` saves first, then sends FCM pushes in batches of 500 to every user's `fcmToken` and clears tokens Firebase reports as invalid; push failure does not fail the request.
- Staff scan attendee QR codes (`PATCH /users/scan-qrcode` with the attendee's email) to check them in.
- `allData` is a scaffolded module whose interface is still empty.
