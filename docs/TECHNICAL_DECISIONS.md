# TECHNICAL DECISIONS — DINI M3AK

**Architecture:** decoupled SPA + stateless JSON REST API + relational database.

```
React (Vite)  ──HTTP/JSON──▶  PHP 8.2 native REST  ──PDO──▶  MySQL/MariaDB
   :5173                        :8000 (dev)                    dini_m3ak
```

## 1. Mandated stack (unchanged)

| Layer | Choice |
|---|---|
| Frontend | React 18, JavaScript (JSX), React Router 6, Axios, CSS3 |
| Backend | Native PHP 8.2, no framework, PDO |
| Database | MySQL / MariaDB (XAMPP 10.4), InnoDB, utf8mb4 |
| Tooling | Vite (React dev/build), XAMPP, VS Code, Git |

No additional runtime framework was introduced.

## 2. Backend architecture

```
backend/
  public/index.php        front controller, CORS, error envelope, dispatch
  public/.htaccess        Apache rewrite + upload hardening
  routes/api.php          declarative route table
  core/                   Router, Request, Response, DB, Auth, Validator, Upload, Logger
  controllers/            HTTP layer only (parse → service/model → JSON)
  models/                 persistence + queries (prepared statements)
  services/               business rules (reservations, notifications, verification)
  config/                 env-driven configuration (never exposed)
```

- **Routing:** explicit `METHOD /path/{param}` table, regex compiled, 404/405 handled.
- **Controllers** never emit HTML; they return arrays consumed by `Response::json`.
- **Services** own transactions and cross-entity rules (seat allocation, cancellation, completion).
- **Models** encapsulate SQL; every statement is prepared. Dynamic filters use whitelisted column maps, never raw user input.
- **Validation:** central `Validator` with per-field rules (required, email, min, max, in, date, int, phone, password, confirmed).
- **Errors:** exceptions mapped to HTTP 400/401/403/404/409/422/429/500 with `{success:false,error:{code,message,fields?}}`.

## 3. Authentication & authorization

- Opaque bearer token: `random_bytes(32)` hex, stored as SHA-256 in `auth_tokens`; 30-day expiry; revoked on logout/password change.
- Passwords: `password_hash(PASSWORD_DEFAULT)` / `password_verify`.
- `Authorization: Bearer <token>`; `Auth::user()` resolves user + roles + institution on each request.
- Role middleware: `auth`, `role:ADMIN`, `role:SUPER_ADMIN`, or explicit checks in controllers.
- Institution scoping is applied in every model query; super admin is the only bypass.
- **CSRF:** not applicable to bearer tokens (no ambient cookie). Documented in security notes.
- Login throttling: failed-attempt counter in `login_attempts` (email + IP); 429 after 5 failures / 15 min.
- Uploads: MIME sniff (`finfo`), extension whitelist, 2 MB limit, random filename, `.htaccess` denies PHP execution.

## 4. Data model extensions

Original 8 entities preserved. Added:

| Table | Purpose |
|---|---|
| `driver_profiles` | Driver application & verification status |
| `notifications` | In-app notifications |
| `reports` | Passenger reports & admin decisions |
| `vehicle_confirmations` | Arrival confirmation / mismatch |
| `email_verifications` | Registration verification tokens |
| `password_reset_tokens` | Password reset tokens |
| `auth_tokens` | Bearer sessions |
| `admin_actions` | Audit trail |
| `settings` | Platform settings (key/value) |
| `login_attempts` | Throttling |
| `contact_messages` | Public contact form |

Schema changes justified in `PROJECT_AUDIT.md` §4 (vehicle cardinality, trip institution, date split, price default, status vocabularies, review moderation).

## 5. Business transaction: reservation acceptance

```
BEGIN
  SELECT * FROM trips WHERE id=? FOR UPDATE
  verify driver owns trip, trip SCHEDULED, reservation PENDING
  SELECT COALESCE(SUM(nombre_places),0) FROM reservations
    WHERE trip_id=? AND statut='ACCEPTED'
  IF accepted + requested > trip.nombre_places_proposees → 409
  UPDATE reservations SET statut='ACCEPTED', decided_at=NOW()
  INSERT notification(passenger)
COMMIT
```

Same locking strategy for trip cancellation and completion.

## 6. API conventions

- Base path `/api`.
- JSON only, UTF-8.
- Success: `{ "success": true, "data": ..., "meta": {...} }`.
- Error: `{ "success": false, "error": { "code", "message", "fields"? } }`.
- Pagination: `?page=1&per_page=12`, `meta: {page, per_page, total, total_pages}`.
- Dates: `YYYY-MM-DD`, times `HH:MM`, timestamps ISO-8601.
- Sort whitelist + text search whitelist server-side.

## 7. Frontend architecture

```
src/
  main.jsx / App.jsx        router + providers
  services/api.js           Axios instance, token injection, error normalisation
  context/AuthContext.jsx   session, roles, institution, login/logout
  context/I18nContext.jsx   FR/AR dictionary, direction, persistence
  context/ToastContext.jsx  success/error feedback
  components/ui/*           Button, Input, Select, Textarea, Card, Badge, Modal,
                            Table, Pagination, EmptyState, Spinner, StatCard, Avatar
  layouts/*                 PublicLayout, AppLayout (role-aware sidebar)
  pages/public|auth|member|driver|admin|superadmin
  routes/ProtectedRoute.jsx role guard + 403 page
```

- **Design tokens** in `styles/tokens.css` derived from Figma (ink `#181818`, cream `#FCFCF0`, lime `#A8E430`, status colours `#307E30 / #9C5A00 / #1E60A8 / #C62A2A`).
- **Typography:** `Space Grotesk` (display), `Inter` (body), `Cairo` (Arabic), loaded from Google Fonts with system fallbacks. These reproduce the geometric/premium Figma look; exact proprietary font was not embedded in the export.
- **Layout:** 264 px dark sidebar + lime active pill, cream content, white 18 px-radius cards, persistent top breadcrumb/header, mobile drawer.
- **RTL:** `<html dir>` switches; logical CSS properties (`margin-inline`, `padding-inline`) used.
- **States:** every data view implements loading skeleton/spinner, empty state, error with retry, success toast, 403.
- **No fake data:** every list/detail is fetched from PHP/MySQL; demo seed data is real rows in the database.

## 8. Development & deployment

- **Dev:** `php -S 127.0.0.1:8000 -t backend/public` + `npm run dev` (Vite proxy `/api` → PHP).
- **Production:** `npm run build` → copy `frontend/dist` to `backend/public/app`; Apache serves it and rewrites `/api` to `index.php`. `.htaccess` provided.
- **DB config:** environment variables with XAMPP defaults (`DB_HOST=127.0.0.1`, `DB_NAME=dini_m3ak`, `DB_USER=root`, `DB_PASS=`).
- **No secrets** in the repository frontend; config is server-side.

## 9. Security checklist

| Threat | Mitigation |
|---|---|
| SQL injection | PDO prepared statements, whitelisted sort/filter keys |
| XSS | JSON responses, React escaping, no `dangerouslySetInnerHTML`, upload MIME checks |
| CSRF | Bearer tokens, no cookie auth |
| Broken access control | Server-side role + institution checks on every endpoint |
| Password attacks | `password_hash`, login throttling, generic reset messages |
| Session theft | Hashed opaque tokens, expiry, revocation, HTTPS in production |
| File upload abuse | MIME/extension/size validation, randomized names, execution denied |
| Enumeration | Generic auth/reset errors, 404 for out-of-scope resources |
| Data leakage | Institution-scoped queries, private fields omitted from public payloads |
