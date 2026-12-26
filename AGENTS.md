<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Contessa Collection CRM — Project & Technical Reference (PR / TR)

## 1. System Overview & Core Rules

- **Business:** Contessa Collection LLC (UAE abaya & dress production and ecommerce).
- **Currency & Locale:** `AED`, timezone `Asia/Dubai`, date format `DD/MM/YYYY` (`<DateInput />` in `src/components/ui/date-input.tsx` and `formatDubaiDate` in `src/lib/utils.ts`).
- **Authentication:** Single-administrator only (`getAdminSession()` in `src/lib/auth/session.ts`). No staff accounts, customer logins, or public registration. All `/api/*` routes (except `/api/auth/login`, `/api/auth/logout`, `/api/health`, and `/api/cron/urgent-reminders` which uses `CRON_SECRET`) enforce `getAdminSession()`.
- **Shopify Policy:** Read-only product catalogue sync (`read_products`, optional `read_inventory`) via Client Credentials Grant (`src/lib/integrations/shopify.ts`). **Never** call Shopify order or customer endpoints or write back to Shopify.
- **Next.js 16 Rules:** `cacheComponents: true` and `partialPrefetching: true` are enabled in `next.config.ts`. Wrap dynamic server reads in `<Suspense>` and call `await connection()` inside dynamic async server components before reading `params`, `searchParams`, or DB data.

## 2. Tech Stack

- **Framework:** Next.js 16.5.3 (App Router, Turbopack), TypeScript, Tailwind CSS, shadcn/ui, Lucide icons.
- **Database:** Supabase PostgreSQL + Prisma ORM 6.19.3 (`prisma/schema.prisma`, `src/lib/db/prisma.ts` / `src/lib/db/index.ts`).
- **Storage:** Private Cloudflare R2 (`src/lib/storage/r2.ts`) using short-lived signed URLs (`180s`) for employee photos/documents and customer size guides; DB stores only R2 object keys and metadata.
- **Integrations:** Resend HTTPS API (`src/lib/integrations/resend.ts`), Meta WhatsApp Cloud API (`src/lib/integrations/whatsapp.ts`), BullMQ/Redis (`src/lib/queue/queues.ts`, non-blocking fallback if Redis is offline).

## 3. Implemented Modules & File Map

### Pages (`src/app/(crm)/`)
- **Dashboard:** `src/app/(crm)/page.tsx` (`KpiGrid`, `DashboardCharts`, `RecentOrdersPanel` in `src/components/dashboard/`)
- **Orders & Invoices:** `src/app/(crm)/orders/page.tsx`, `src/app/(crm)/orders/[id]/page.tsx` (urgent order priority, 2-day 9:00 AM Dubai WhatsApp reminders, custom labels, printable UAE VAT Tax Invoice)
- **Customers:** `src/app/(crm)/customers/page.tsx`, `src/app/(crm)/customers/[id]/page.tsx` (duplicate phone/email checks, multiple addresses, optional size guide R2 upload)
- **Products:** `src/app/(crm)/products/page.tsx`, `src/app/(crm)/products/[id]/page.tsx` (Shopify read-only sync + custom CRM products, newest first)
- **Employees & Balance Sheet:**
  - `src/app/(crm)/employees/page.tsx`, `src/app/(crm)/employees/[id]/page.tsx` (designation-only without department/IBAN; automatic `0` monthly salary when `RESIGNED` or `TERMINATED`; `previousSalaryBalance` field; Title preset dropdown & `784-YYYY-NNNNNNN-C` Emirates ID formatting; private R2 document vault)
  - `src/app/(crm)/employees/balance-sheet/page.tsx` (company-wide & per-employee salary balance sheet with deductions like `Absent`, additions, and payments)
- **Payments & Refunds:** `src/app/(crm)/payments/page.tsx`
- **Shipping:** `src/app/(crm)/shipping/page.tsx`
- **Returns & Exchanges:** `src/app/(crm)/returns/page.tsx`
- **Analytics & Reports:** `src/app/(crm)/analytics/page.tsx` (CSV export)
- **Communications:** `src/app/(crm)/communications/page.tsx` (WhatsApp & Email logs, built-in templates, one-click **Submit to Meta** button, automatic WhatsApp + Email on order creation)
- **Settings:** `src/app/(crm)/settings/page.tsx` (General, Company, Currency, Invoices, Notifications, Security; integration secrets stay in `.env`)

### API Routes (`src/app/api/`)
- **Auth & Health:** `auth/login`, `auth/logout`, `auth/change-password`, `health`
- **Customers:** `customers`, `customers/[id]`, `customers/[id]/addresses`, `customers/lookup`, `customers/check-duplicates`
- **Products & Uploads:** `products`, `products/[id]`, `products/sync`, `uploads/product-image`, `uploads/customer-size-guide`
- **Orders & Cron:** `orders`, `orders/[id]`, `orders/[id]/invoice`, `orders/options`, `cron/urgent-reminders`
- **Employees & Balance Sheet:** `employees`, `employees/[id]`, `employees/[id]/documents`, `employees/[id]/documents/[docId]`, `employees/balance-sheet`, `employees/[id]/balance-sheet`, `employees/[id]/balance-sheet/[txId]`
- **Payments / Shipping / Returns / Analytics / Communications / Settings:** `payments/*`, `shipping/*`, `returns/*`, `analytics`, `communications`, `communications/templates`, `communications/templates/submit-meta`, `settings`

### Business Logic & Validation (`src/lib/`)
- **Services:** `src/lib/services/` (`dashboard.service.ts`, `customer.service.ts`, `product.service.ts`, `order.service.ts`, `payment.service.ts`, `shipping.service.ts`, `returns.service.ts`, `analytics.service.ts`, `communications.service.ts`, `employee.service.ts`, `urgent-reminder.service.ts`, `settings.service.ts`, `audit.service.ts`)
- **Validation (Zod):** `src/lib/validation/` (`customer.ts`, `product.ts`, `order.ts`, `employee.ts`, `communications.ts`, `payment.ts`, `shipping.ts`, `returns.ts`, `settings.ts`)
- **Shared Utilities:** `src/lib/utils.ts` (`formatAED`, `formatDubaiDate`, `formatEmiratesId`, `getUrgentDeliveryCountdown`)
- **Environment Schema:** `src/lib/env.ts`

## 4. Database & Verification Commands

- **Push schema changes to Supabase:** `npx prisma db push`
- **Regenerate Prisma client (stop `npm run dev` first on Windows to avoid `EPERM` lock):** `npx prisma generate`
- **TypeScript check:** `npx tsc --noEmit`
- **Lint check:** `npm run lint`
- **Production build:** `npm run build`

