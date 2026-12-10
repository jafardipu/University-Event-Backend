# University Event – Backend API

REST API for the University Event system, used by the mobile app (students / faculty / staff) and the admin dashboard.
Node.js + Express + TypeScript, MongoDB (Mongoose).

## Requirements

| Item | Version / notes |
|---|---|
| Node.js | 20, 22 or 24 LTS (Node 25+ is not supported by a JWT dependency) |
| MongoDB | 6.0 or newer (self-hosted or MongoDB Atlas) |
| S3 bucket | AWS S3 for profile photos and event images |
| SMTP account | sends OTP and password-reset emails |
| Firebase project | Cloud Messaging for push notifications (service-account JSON) |
| HTTPS | a domain and TLS certificate; the API runs behind a reverse proxy such as nginx |

## Setup

```bash
npm ci
cp .env.example .env      # then fill in every value
npm run build             # compiles to dist/
npm run start:prod        # node dist/server.js
```

For development: `npm run dev` (auto-reload, no type checking; run `npx tsc --noEmit` to type-check).

The Firebase service-account file is read at runtime from `FIREBASE_SERVICE_ACCOUNT_PATH`; it is not needed to build.

### First start

On start the server:
- repairs the `seat` index of older databases (allows any number of staff without seats);
- creates an admin and/or staff account from `SEED_*` variables if none exists.

## Production deployment (example)

1. Install Node.js LTS and a process manager (PM2 or systemd).
2. `npm ci && npm run build`, then run `node dist/server.js` with PM2 (`pm2 start dist/server.js --name event-api`).
3. Put nginx in front with HTTPS and proxy to `http://127.0.0.1:$PORT`.
4. Set `NODE_ENV=production` and `CORS_ORIGINS` to the admin dashboard URL.

## Moving data

```bash
mongodump  --uri "$OLD_DATABASE_URL" --out ./backup
mongorestore --uri "$NEW_DATABASE_URL" ./backup
aws s3 sync s3://OLD_BUCKET s3://NEW_BUCKET     # uploaded images
```

After transfer, issue new values for every secret (JWT secrets, database password, S3 keys, Firebase key, SMTP password) and update `.env`.

## API

All routes are under `/api/v1`. Auth: `Authorization: Bearer <accessToken>`.
Refresh: `POST /auth/refresh-token` with the `refreshToken` cookie (web) or `{ "refreshToken": "..." }` in the body (mobile).
