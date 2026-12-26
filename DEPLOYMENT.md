# Contessa Collection CRM — Deployment & Operations Guide

This application is designed to be portable across any Linux VPS, Docker host, or Coolify instance, using PostgreSQL (Supabase or self-hosted), Redis (BullMQ), and Cloudflare R2-compatible object storage.

---

## 1. Required Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `production` in deployment |
| `APP_URL` | Public URL of the CRM (e.g. `https://crm.contessacollection.com`) |
| `DATABASE_URL` | PostgreSQL connection URL (with `?pgbouncer=true` when using Supabase Transaction Pooler on port `6543`) |
| `DIRECT_URL` | Direct PostgreSQL URL (port `5432`) for Prisma migrations / `db push` |
| `REDIS_URL` | Redis connection URL (e.g. `redis://redis:6379`) |
| `AUTH_SECRET` | Random 32+ character secret (`openssl rand -base64 32`) used for JWT cookies and AES-256-GCM integration secret encryption |
| `ADMIN_EMAIL` | Single administrator email |
| `ADMIN_PASSWORD` | Initial administrator password for seeding (never commit real passwords) |
| `ADMIN_NAME` | Administrator display name |
| `ALLOW_ENV_ADMIN_FALLBACK` | Set to `false` in production |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | Cloudflare R2 S3-compatible credentials |
| `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_ADMIN_ACCESS_TOKEN` | Read-only Shopify product catalog credentials (Part 2) |

---

## 2. Database Migration & Seeding

```bash
# Generate Prisma Client
npx prisma generate

# Push schema (or run `npx prisma migrate deploy` in migration-managed environments)
npx prisma db push

# Seed the single administrator account and default UAE settings
npm run db:seed
```

---

## 3. Production Build (Node.js)

```bash
npm ci
npx prisma generate
npm run build
npm run start
```

---

## 4. Docker & Docker Compose (Any VPS)

```bash
# Build and start Redis + CRM App (connecting to Supabase DATABASE_URL)
docker compose up -d --build

# Or include local PostgreSQL container:
docker compose --profile local-db up -d --build
```

Run database push & seed inside the running container if needed:

```bash
docker compose exec crm-app npx prisma db push
docker compose exec crm-app npm run db:seed
```

---

## 5. Coolify Deployment

1. Create a **New Resource → Git Repository** in Coolify pointing to this repository.
2. Set **Build Pack** to `Dockerfile` (uses the included multi-stage `Dockerfile` on port `3000`).
3. Add a **Redis** service in Coolify (or use an external Redis URL) and set `REDIS_URL`.
4. Add all environment variables from Section 1 in Coolify's **Environment Variables** tab.
5. Set the **Health Check Path** to `/api/health`.
6. Deploy, then open Coolify's **Terminal** for the container and run:
   ```bash
   npx prisma db push
   npm run db:seed
   ```

---

## 6. Administrator Recovery Procedure

There is intentionally **no** public password-reset endpoint. If the administrator loses their password:

1. SSH into the VPS or open the Coolify container terminal.
2. Run:
   ```bash
   npm run admin:reset-password -- "YourNewStrongPassword123!"
   ```
3. The script hashes the new password with `scrypt`, updates `AdminUser`, and logs `admin.recovery_password_reset` in `AuditLog`.
