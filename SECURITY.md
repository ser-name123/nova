# NOVA ONE — Security

This document describes the security model and the hardening applied to the app.

## Authentication

- **Password hashing**: `scrypt` with a per-user 16-byte random salt (`salt:hash`), verified with `crypto.timingSafeEqual` (constant-time) — see `src/lib/auth.ts`.
- **Sessions**: stateless, HMAC-SHA256–signed tokens stored in an **httpOnly**, `sameSite=lax`, `secure` (in production) cookie, 7-day expiry.
- **Session secret**: taken **only** from the `AUTH_SECRET` env var. There is no hardcoded fallback — a committed default would let anyone forge sessions. Missing/short secret → the app fails closed.
- **Brute-force throttle**: login is rate-limited to 8 failed attempts per IP+email per 15 minutes (429 afterwards).
- **Route protection**: `src/proxy.ts` (Next 16 middleware) redirects unauthenticated page requests to `/login`.

## Authorization (RBAC)

- Every **API route** now enforces auth + role permission via `src/lib/api-guard.ts`:
  - `requireSession()` → 401 if no valid session.
  - `requirePermission(module, action)` → 403 unless the user's role grants that action.
  - `requireAdmin()` → admin-only gate for `/api/admin/*`.
- Previously the data/admin API routes were reachable **anonymously** — this was the biggest hole and is now closed.
- Permissions are read from `roles` + `role_permissions`, falling back to deterministic defaults (`buildDefaultPermissions`) which grant nothing to unknown roles (fail-closed).

## Database access

- Server routes use `getSupabaseAdminClient()`, which prefers the **server-only** `SUPABASE_SERVICE_ROLE_KEY` and falls back to the anon key.
- Password hashes are never returned to clients (`rowToAdminUser` strips `password_hash`).

### ⚠️ Action required to fully lock the DB

The `NEXT_PUBLIC_SUPABASE_ANON_KEY` is public (shipped to the browser). To stop
direct database access with it:

1. Add `SUPABASE_SERVICE_ROLE_KEY=...` to `.env.local` (Supabase → Project Settings → API).
2. Run [`supabase/rls-policies.sql`](./supabase/rls-policies.sql) in the Supabase SQL editor to enable Row Level Security (default-deny for `anon`).
3. Restart the dev/prod server.

Until then, RLS being permissive means the public key can still reach the DB directly.

## HTTP hardening (`next.config.ts`)

- `X-Frame-Options: DENY` + `Content-Security-Policy: frame-ancestors 'none'` (clickjacking).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy` disabling camera/mic/geolocation by default.
- `Strict-Transport-Security` (HSTS, 1 year).
- `poweredByHeader: false` (no `X-Powered-By` fingerprint).

## Required environment variables (`.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
AUTH_SECRET=...            # REQUIRED — random, >= 32 chars (auto-generated)
SUPABASE_SERVICE_ROLE_KEY= # recommended for production (keep secret, never NEXT_PUBLIC)
```

`.env.local` is git-ignored and must never be committed.

## Still recommended (not yet done)

- Multi-factor authentication enforcement for admin/finance/vault actions.
- Rotate the seed default password (`Nova@2026`) on all seeded accounts.
- Encrypt Credentials Vault secrets at rest (AES-256) once that module is DB-backed.
- Move the login rate-limiter to a shared store (Redis) for multi-instance deploys.
