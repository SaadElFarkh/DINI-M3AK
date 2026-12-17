# PROJECT AUDIT — DINI M3AK

**Date:** 09/12/2026  
**Auditor role:** Senior Software Architect / Full-Stack Engineer  
**Scope:** All resources supplied in `PROJET MENIMISE/thinkin` + `DINI M3AK - UI UX Design.pdf`

---

## 1. Resource inventory

| Resource | Location | Status | Content |
|---|---|---|---|
| Cahier des charges | `thinkin/cahier des chrge.txt` | Complete | Functional + technical specification (21 chapters) |
| Figma export | `thinkin/DINI M3AK - UI UX Design.pdf` | Complete | 145 frames, all roles, FR + AR, responsive |
| MCD | `database/MCD FINAL.drawio` | Partial | 8 entities, 11 associations |
| MLD | `database/MLD_DINI_M3AK.drawio` | Partial | 8 tables |
| MPD | `database/MPD_DINI_M3AK.drawio` | Partial | 8 tables, MySQL 8 types |
| Class diagram | `UML/diagramme-classes/CLASS.drawio` | Partial | 10 classes + 4 enums |
| Use case diagram | `UML/diagramme-use-case/Untitled Diagram.drawio` | Complete | 4 actors, 20 use cases |
| Sequence diagrams | `UML/diagrammes-sequence/DRAW/*.drawio` | Complete | 12 flows (DS01–DS12) |
| Sequence roadmap | `UML/diagrammes-sequence/ROAD MAP.txt` | Complete | 12 scenario list |
| Database migrations / seeders | `database/migrations`, `database/seeders` | Empty | No SQL produced |

## 2. Figma coverage (145 frames)

- **Desktop 1440px:** 1–18 (public, auth, passenger, driver, admin)
- **Mobile 375px:** 19–36 and 96–145 (all screens)
- **Tablet 768px:** 37–39
- **Desktop 1280px:** 40–42
- **Arabic RTL:** 43–45 (landing, auth, passenger dashboard)
- **Desktop flows / states:** 46–95 (auth states, passenger detail, driver flows, establishment admin, super admin)
- **Mobile flows / states:** 96–145

Screens present: landing, institutions, how it works, security, legal, login, register, forgot/reset password, email verification, membership verification, validation pending, suspended, refused, 403, error state, help, search, trip details, driver profile, trip vehicle, booking, booking detail, vehicle confirmation, report, report tracking, history, reviews, driver dashboard/vehicles/publish/edit/requests/history/reviews, establishment admin dashboard/members/verification/drivers/vehicles/trips/reservations/reviews/stats/settings, super admin dashboard/institutions/institution detail/add/edit/toggle/admins/create admin/stats/supervision/settings.

## 3. Visual identity extracted from Figma

| Token | Value | Usage |
|---|---|---|
| Ink | `#181818` | Text, dark panels, primary buttons |
| Cream | `#FCFCF0` | Application background |
| Paper | `#FFFFFF` | Cards, inputs |
| Lime | `#A8E430` / `#A2E436` | Primary accent, active states, CTA |
| Muted | `#606060` | Secondary text |
| Line | `#E4E4E4` / warm equivalents | Borders, table rules |
| Display type | Oversized 40–56 px bold headlines | Hero + page titles |
| Layout | 280 px ivory sidebar, 100 px top bar, 24 px gutters, card radius ~18 px | All authenticated screens |
| Navigation | Desktop sidebar + breadcrumb; mobile hamburger drawer + bottom-safe layout | Per role |

## 4. Findings and contradictions

### F1 — Incomplete data model (critical)
The cahier requires **13 entities**; MCD/MLD/MPD model only 8. Missing from diagrams:
`Notifications`, `Reports`, `Email_Verifications`, `Password_Reset_Tokens`, `Admin_Actions`. Sequence diagrams additionally require a **driver profile + verification** (`DS02`) and **vehicle verification**.  
**Impact:** registration verification, notifications, reports, audit trail and driver approval cannot be implemented.  
**Decision:** add the missing tables (see `TECHNICAL_DECISIONS.md` §4), preserving the 8 original entities unchanged where valid.

### F2 — Vehicle ↔ user cardinality
MPD marks `VEHICLE.idUser` as `[FK,UQ]` (one vehicle per user). The cahier (§8.2, "Mes véhicules" screen 64) allows several vehicles.  
**Decision:** drop the uniqueness constraint; keep a one-to-many `users → vehicles`.

### F3 — Trip date representation
MCD stores `dateDepart: datetime`; MPD splits into `dateDepart DATE`, `dateArrivee DATE`, `heureDepart TIME`, `heureArrivee TIME`.  
**Decision:** adopt the MPD split (needed by search filters and Figma date/heure fields) and expose an ISO datetime in the API.

### F4 — Trip establishment
No establishment column on `TRIP`. The rule "a trip belongs to one establishment" can be derived through the driver, but every query would need a join and the rule could drift if a user changes institution.  
**Decision:** add `idInstitution` to `trips`, filled from the driver at creation, protected by a service-level consistency check. This makes institution isolation explicit and indexable.

### F5 — Optional price
Cahier says "prix éventuel"; Figma marks "Prix par passager *".  
**Decision:** price column is required with default `0`; `0` renders as "Gratuit". Keeps both documents coherent and avoids null arithmetic.

### F6 — Status vocabularies
MCD stores free `VARCHAR(30)`. Class diagram defines enums `ACTIVE/SUSPENDED`, `SCHEDULED/IN_PROGRESS/COMPLETED/CANCELLED`, `PENDING/ACCEPTED/REJECTED/CANCELLED`, `PENDING/CONFIRMED/MISMATCH`.  
**Decision:** keep `VARCHAR` for MySQL portability but constrain values in the backend and add `CHECK` constraints where MariaDB supports them. Extend reservation status with `COMPLETED`, accounts with `PENDING`, `REJECTED`, `SUSPENDED`, `ACTIVE`.

### F7 — Number of seats consistency
`VEHICLE.nombrePlaces` and `TRIP.nombrePlacesProposees` coexist.  
**Decision:** validate `1 ≤ trip places ≤ vehicle seats`; availability = trip places − sum(accepted reservation seats), computed transactionally.

### F8 — Reviews limited to one reservation
`REVIEW.idReservation` is `[UQ]`. Cahier allows a passenger to evaluate a completed trip.  
**Decision:** keep one review per reservation (author→driver), enforce eligibility server-side, add moderation status for admin.

### F9 — Missing UI states in documentation
The cahier demands loading, empty, error, confirmation, 403, unavailable states. Figma covers many; remaining states are standardised in the design system.

### F10 — Authentication strategy not fixed
Cahier allows sessions or an appropriate strategy and mentions CSRF only with cookies.  
**Decision:** opaque bearer tokens stored hashed in `auth_tokens` (SPA-friendly), SameSite not required, CSRF not applicable; all authorization enforced server-side.

### F11 — Email delivery
No SMTP configuration is provided.  
**Decision:** email verification / reset tokens are persisted. In local mode the API returns a development link and writes it to `backend/storage/mail.log`; production can plug an SMTP sender without schema change.

### F12 — Driver activation
Cahier asks "comment activer le rôle conducteur?" without fixing a rule. Sequence `DS02` defines a verification workflow (`UNDER_REVIEW / VERIFIED / REJECTED`).  
**Decision:** any active member can submit a driver application with a vehicle; the establishment admin verifies vehicles/driver profile; `DRIVER` role is granted on approval. Expired/rejected applications are re-submittable.

## 5. Technical environment observed

- Windows 11, XAMPP: PHP **8.2.12**, MariaDB **10.4.32**, Apache available.
- Node.js **24.21**, npm **11**.
- MySQL root reachable without password on `127.0.0.1:3306`.
- Existing `dini_m3ak` database is **empty** (no tables) — safe to initialise.
- No Composer; backend will be dependency-free native PHP.
- Git available.

## 6. Audit conclusion

The functional specification is rich and coherent. The database diagrams and class model are **incomplete** for the promised feature set. The visual system is fully specified by the 145 Figma frames and was translated into design tokens. With the documented additions (notifications, reports, verification, audit, driver profile, dates), the project is implementable end-to-end with the mandated stack: **React + native PHP REST + MySQL**.

---

## 7. Delivery status (12/12/2026)

This audit was produced before implementation. At delivery:

- All 19 tables, 92 API endpoints and the full React frontend are implemented.
- The build passes; the shipped integration tests (`tests/`) and the full
  write-flow test pass — see `docs/TEST_REPORT.md`.
- The gaps listed in `MISSING_FEATURES.md` are resolved except the documented
  partial items (Arabic dashboard coverage, local-only mail).
- Remaining limitations are listed in `README.md` and `docs/TEST_REPORT.md`.
