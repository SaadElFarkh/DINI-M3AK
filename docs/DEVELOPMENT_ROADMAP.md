# DEVELOPMENT ROADMAP — DINI M3AK

Status legend: `[x]` done, `[~]` in progress, `[ ]` pending.

## Phase 0 — Audit `[x]`
- [x] Inventory all resources (cahier, 145 Figma frames, MCD/MLD/MPD, class/use-case/12 sequences)
- [x] Extract design tokens, typography, layout, status colours
- [x] Identify contradictions and missing entities
- [x] Produce audit, requirements, missing features, decisions

## Phase 1 — Foundation `[x]`
- [x] Repository structure `frontend/ backend/ database/ docs/`
- [x] Vite + React + Router + Axios setup
- [x] Native PHP front controller, router, CORS, error envelope
- [x] PDO configuration and environment handling
- [x] Dev scripts (MySQL, PHP, Vite)

## Phase 2 — Design system `[x]`
- [x] Tokens (ink, cream, lime, status, radii, spacing, shadows)
- [x] Typography FR/AR
- [x] UI kit: Button, Input, Select, Textarea, Card, Badge, Modal, Table, Pagination, EmptyState, Spinner, StatCard, Avatar
- [x] Public layout + app layout (dark sidebar, mobile drawer)
- [x] Toast + loading/empty/error patterns

## Phase 3 — Database `[x]`
- [x] Complete schema (19 tables), FKs, indexes, checks, utf8mb4
- [x] Seed: super admin, 2 institutions, admins, demo members, drivers, vehicles, trips, reservations, reviews, reports, notifications
- [x] SQL install script `database/dini_m3ak.sql`

## Phase 4 — Auth & accounts `[x]`
- [x] Register, email verification, login, logout, me
- [x] Forgot/reset password, change password
- [x] Roles, suspension, validation, throttling, audit

## Phase 5 — Core features `[x]`
- [x] Institutions & public endpoints
- [x] Profile + avatar
- [x] Vehicles + verification
- [x] Driver application/verification
- [x] Trips CRUD, search, filters, pagination, completion
- [x] Reservations: request, accept/reject (atomic), cancel, history
- [x] Vehicle confirmation / mismatch
- [x] Reports workflow
- [x] Reviews + moderation
- [x] Notifications
- [x] Admin dashboards, members, drivers, vehicles, trips, reservations, reports, reviews, stats, audit
- [x] Super admin institutions, admins, stats, supervision, settings

## Phase 6 — Frontend `[x]`
- [x] Public pages (landing, institutions, how it works, security, legal, contact)
- [x] Auth pages + account states (pending, suspended, refused, verify, reset)
- [x] Passenger pages (dashboard, search, trip detail, driver profile, booking, reservations, confirmation, report, history, reviews)
- [x] Driver pages (dashboard, vehicles, application, publish, edit, detail, cancel, requests, decision, history, reviews)
- [x] Admin pages (dashboard, members, member detail, verification, drivers, vehicles, vehicle detail, trips, reservations, reviews, stats, settings, audit)
- [x] Super admin pages (dashboard, institutions, detail, add/edit, toggle, admins, create admin, stats, supervision, settings)
- [x] FR/AR with RTL
- [x] Responsive 1440/1280/768/375

## Phase 7 — Testing `[x]`
- [x] API integration tests (auth, isolation, reservations, atomicity, permissions)
- [x] CRUD tests
- [x] Validation and error handling tests
- [x] Security checks (auth bypass, cross-institution, SQLi probes, upload)
- [x] Frontend build + route smoke tests (headless Edge)
- [x] Responsive checks (375/768/1280/1440) — 96/96 combinaisons, voir `TEST_REPORT.md`
- [x] Correction des défauts identifiés pendant les cycles de test
- [x] Jeu de tests d'intégration livré dans `tests/` (smoke, edge, sécurité)

## Phase 8 — Finalisation `[x]`
- [x] API documentation (`docs/API.md`, 92 endpoints)
- [x] Installation guide (Windows + XAMPP) dans `README.md`
- [x] Testing report (`docs/TEST_REPORT.md`)
- [x] Implemented feature list (`README.md`)
- [x] Limitations list (README + TEST_REPORT)
- [x] Final README + `.env.example`

## Limites restantes après livraison

- Traduction arabe partielle : les parcours public et authentification sont
  couverts, mais de nombreux libellés des tableaux de bord restent en français.
- Envoi d'e-mail local uniquement (`backend/storage/mail.log`), sans SMTP.
- Pas de pipeline CI ni de tests unitaires PHP/React ; les tests livrés sont des
  scripts PowerShell d'intégration.
- Configuration de production (HTTPS, VirtualHost, sauvegardes, supervision)
  non fournie.
- Pas de paiement en ligne ni de géolocalisation, conformément au cahier des
  charges.

## Milestones

| Milestone | Deliverable |
|---|---|
| M1 | Schema installable, backend boots |
| M2 | Auth end-to-end |
| M3 | Search → reserve → accept → complete → review |
| M4 | Admin & super admin operations |
| M5 | Full UI, bilingual, responsive |
| M6 | Test report & production build |
