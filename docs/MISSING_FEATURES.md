# MISSING FEATURES & GAP RESOLUTION — DINI M3AK

Every gap found during the audit, with justification, resolution and implementation status.

| # | Missing element | Why necessary | Resolution | Status |
|---|---|---|---|---|
| 1 | `notifications` table + API + UI | Cahier §11 and all sequence diagrams require event notifications | Table `notifications`, `NotificationService`, bell dropdown, page, unread badge | Implemented |
| 2 | `reports` table + workflow | Passenger can report, admin must process (UC, DS09, DS12) | Table `reports`, POST `/reports`, admin queue with decision + notification | Implemented |
| 3 | `email_verifications` | Registration verification (cahier §5.2, DS01) | Hashed single-use token, 24 h expiry, resend, dev delivery log | Implemented |
| 4 | `password_reset_tokens` | Forgot-password flow (cahier §5.4) | Hashed single-use token, 1 h expiry, reset API | Implemented |
| 5 | `admin_actions` | Audit of administrative operations (cahier §10.4, §17) | Append-only audit table + admin/super-admin audit views | Implemented |
| 6 | `driver_profiles` + verification | DS02 driver application/verification, required before publishing | Table, `POST /api/profile/driver-application`, admin verification, `DRIVER` role grant | Implemented |
| 7 | Vehicle verification fields | Figma screens 66/78/79; cahier §8.2 | `statut_verification`, `motif_rejet`, admin verification endpoints | Implemented |
| 8 | `auth_tokens` | SPA authentication strategy | Opaque 64-char token, SHA-256 at rest, 30-day expiry, revocable | Implemented |
| 9 | Institution fields (city, description, logo, status, admin) | Cahier §4; MPD only had name/address/domain | Extended `institutions` with `ville`, `description`, `logo`, `statut`, timestamps | Implemented |
| 10 | User membership identifier + category | Cahier §5.1, Figma register screen | `categorie`, `identifiant_membre`, `photo`, `email_verified_at` | Implemented |
| 11 | Trip addresses/conditions | Figma publish screen and trip detail | `adresse_depart`, `adresse_arrivee`, `conditions`, `heure_arrivee` | Implemented |
| 12 | Trip institution scope | Business rule BR-01/BR-09 | `institution_id` on trips, derived from driver, indexed | Implemented |
| 13 | Reservation decision timestamps | Tracking/audit | `decided_at`, `cancelled_by`, `cancel_reason` | Implemented |
| 14 | Review moderation | Cahier §9.5 | `statut` (VISIBLE/HIDDEN), admin hide/restore | Implemented |
| 15 | Completed reservation state | History + reviews eligibility | `COMPLETED` status, automatic on trip completion | Implemented |
| 16 | Public institutions endpoint | Visitor can consult partner institutions (cahier §3.1) | `GET /public/institutions`, institutions page | Implemented |
| 17 | Contact form | Cahier §3.1 | `contact_messages` table, public POST, acknowledged | Implemented |
| 18 | Multilingual dictionary | Cahier §13.3 | FR/AR i18n provider, RTL, persisted locale, Arabic font ; 157 clés traduites, mais libellés de tableaux de bord encore en français | Partiel |
| 19 | 403 / 404 / error / empty / loading screens | Cahier §13.4, Figma 51–55 | Reusable `EmptyState`, `ErrorState`, 403/404 routes, loaders | Implemented |
| 20 | Email delivery | No SMTP given | Écriture dans `backend/storage/mail.log` + `dev_token` en local ; aucun SMTP branché | Partiel |
| 21 | Departure reminder notification | Cahier §11 | Generated lazily when listing notifications for trips < 24 h (idempotent) | Implemented |
| 22 | Super-admin platform settings | Cahier §10.4 / Figma 95 | `settings` table + GET/PUT endpoint + settings page | Implemented |
| 23 | Rating aggregates | Profile, results, stats | Computed with SQL AVG over visible reviews | Implemented |
| 24 | Trip completion | Required to enable reviews/history | Driver endpoint `PATCH /api/trips/{id}/complete` after departure; réservations acceptées passées à `COMPLETED` | Implemented |
| 25 | Anti-enumeration & rate limiting | Security hardening | Generic reset response, login throttling per email/IP (DB counter) | Implemented |

## Deliberately excluded

| Element | Reason |
|---|---|
| Real payment | Cahier explicitly says no payment at booking (Figma screen 3). Price is cost-sharing only. |
| Map/geolocation | Not specified; city/address text fields match Figma. Could be added later. |
| Mobile native app | Scope is responsive web. |
| SMS/WhatsApp notifications | Not specified; internal notifications only. |
| Public profile browsing | Privacy rule: no cross-institution or unauthenticated profile access. |

## Assumptions applied (documented decisions)

1. Email verification is mandatory before login. An administrator can also validate a pending account.
2. New members receive `MEMBER`; `DRIVER` is granted after driver application approval.
3. A vehicle belongs to one driver; a driver may own several vehicles.
4. Trip price `0` means free.
5. Cancellation allowed until departure; after departure only admin can cancel.
6. A review is one per reservation, written by the passenger about the driver.
7. Seats are only consumed by `ACCEPTED` reservations; acceptance is transactional.
8. Members may belong to only one institution (as per MPD).

## Remaining limitations at delivery

1. **Arabic coverage is partial.** 157 dictionary keys are translated in FR and AR
   and RTL is applied, but many dashboard/admin labels are hardcoded in French.
2. **Local mail only.** Verification and reset links are written to
   `backend/storage/mail.log`; no SMTP transport is configured.
3. **No automated unit/CI suite.** Integration checks are PowerShell scripts under
   `tests/`; the full write-flow test was run manually and is documented in
   `docs/TEST_REPORT.md`.
4. **No production deployment artefacts.** HTTPS, web-server virtual hosts,
   backups and monitoring remain the operator's responsibility.
5. **No payments or geolocation**, by design (cahier des charges).
