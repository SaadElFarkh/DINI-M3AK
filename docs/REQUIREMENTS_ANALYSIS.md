# REQUIREMENTS ANALYSIS — DINI M3AK

**Reference:** Cahier des charges v1.0, Figma 145 frames, UML 12 sequences, MCD/MLD/MPD.  
**Legend:** `MUST` = explicit in specification, `SHOULD` = required for coherence, `MAY` = enhancement.

---

## 1. Actors and permissions

| Actor | Scope | Access |
|---|---|---|
| Visitor | Public | Landing, institutions, how it works, security, legal, contact, register, login |
| Member (passenger) | Own institution | Dashboard, search, trip details, booking, reservations, history, reviews, reports, profile |
| Driver (member + DRIVER role) | Own institution | Everything as member + vehicles, publish/edit/cancel trip, requests, received reviews |
| Establishment Admin (`ADMIN`) | Own institution only | Dashboard, members, registrations, drivers, vehicles, trips, reservations, reports, reviews, stats, audit |
| Super Admin (`SUPER_ADMIN`) | Global | Establishments, establishment admins, global stats, supervision, settings, audit |

Rules enforced **server-side** on every request:
- Authenticated user's `institution_id` filters all reads/writes.
- Super admin is the only role allowed to cross institutions.
- A suspended/pending/rejected account cannot authenticate.
- Roles are additive (`MEMBER` + `DRIVER`).

## 2. Functional requirements

### 2.1 Public & authentication

| ID | Requirement | Priority | Acceptance |
|---|---|---|---|
| FR-A01 | Register with first name, last name, email, phone, category (student/employee), institution, member identifier, password + confirmation, terms | MUST | Validation errors returned per field; duplicate email rejected |
| FR-A02 | Password policy | MUST | ≥ 8 chars, hashed with `password_hash` |
| FR-A03 | Email verification | MUST | Token generated, account becomes `ACTIVE` after verification; resend supported |
| FR-A04 | Administrative validation option | MUST | Establishment admin can validate/refuse a `PENDING` member |
| FR-A05 | Login / logout | MUST | Token issued, revoked on logout, account status checked |
| FR-A06 | Forgot / reset password | MUST | Single-use expiring token, new password hashed |
| FR-A07 | Change password while authenticated | MUST | Current password required |
| FR-A08 | Suspended / refused / pending screens | MUST | Dedicated UI states, no data leak |
| FR-A09 | Contact the platform | SHOULD | Message persisted and acknowledged |

### 2.2 Profile

| ID | Requirement | Priority |
|---|---|---|
| FR-P01 | View profile (photo, names, phone, email, institution, category, registration date, roles, average rating, completed trips) | MUST |
| FR-P02 | Edit allowed fields + upload avatar (JPG/PNG/WebP ≤ 2 MB) | MUST |
| FR-P03 | Public driver profile (vehicles, trips count, reviews) visible to same institution only | MUST |

### 2.3 Passenger

| ID | Requirement | Priority |
|---|---|---|
| FR-S01 | Dashboard: welcome, counters (upcoming/pending/completed), next reservation, quick search, recent activity | MUST |
| FR-S02 | Search by departure, destination, date, time, seats, max price | MUST |
| FR-S03 | Filters: driver, rating, vehicle type, price, departure time; sorting + pagination | MUST |
| FR-S04 | Results show driver, photo, route, date/time, remaining seats, price, vehicle, rating | MUST |
| FR-S05 | Trip details with driver, vehicle, conditions, security block | MUST |
| FR-S06 | Create reservation for N seats (PENDING) | MUST |
| FR-S07 | Cancel own booking (pending or accepted, before departure) | MUST |
| FR-S08 | Track statuses: pending, accepted, rejected, cancelled, completed | MUST |
| FR-S09 | Confirm arrived vehicle (CONFIRMED / MISMATCH) | MUST |
| FR-S10 | Report: non-compliant vehicle, absent driver, behaviour, safety, other | MUST |
| FR-S11 | History of past trips | MUST |
| FR-S12 | Review a driver after a completed trip (1–5 + comment, one per reservation) | MUST |

### 2.4 Driver

| ID | Requirement | Priority |
|---|---|---|
| FR-D01 | Driver dashboard: published trips, pending requests, completed, next trips, notifications | MUST |
| FR-D02 | Driver application + verification status (`UNDER_REVIEW`, `VERIFIED`, `REJECTED`) | SHOULD (DS02) |
| FR-D03 | Vehicle CRUD: brand, model, colour, plate, seats, photo, verification status, activate/deactivate | MUST |
| FR-D04 | Publish trip: cities, addresses, date, time, seats, price, vehicle, description, conditions | MUST |
| FR-D05 | Validation: driver verified + vehicle owned/active + seats ≤ vehicle capacity + future date | MUST |
| FR-D06 | View/edit/cancel own trips; cancelled trips kept in history | MUST |
| FR-D07 | View requests, accept/reject with atomic seat check | MUST |
| FR-D08 | View remaining seats | MUST |
| FR-D09 | Driver history + received reviews | MUST |
| FR-D10 | Mark a trip completed once departure passed | SHOULD |

### 2.5 Establishment administrator

| ID | Requirement | Priority |
|---|---|---|
| FR-AD01 | Dashboard counters: members, students, employees, drivers, passengers, trips, reservations, reports | MUST |
| FR-AD02 | Member list, search, filters, details, validate/refuse registration, suspend/reactivate, edit allowed fields | MUST |
| FR-AD03 | Driver list and verification | MUST |
| FR-AD04 | Vehicle list and verification | MUST |
| FR-AD05 | Trip list/details/search/filter/status, administrative cancellation | MUST |
| FR-AD06 | Reservation list/details | MUST |
| FR-AD07 | Report queue, details, decision, status, history | MUST |
| FR-AD08 | Review moderation (hide/restore) | MUST |
| FR-AD09 | Statistics: activity, trips trend, reservations, completed, reports, student/employee split | MUST |
| FR-AD10 | Audit trail of administrative actions | MUST |
| FR-AD11 | Settings/profile | SHOULD |

### 2.6 Super administrator

| ID | Requirement | Priority |
|---|---|---|
| FR-SA01 | Global dashboard: institutions, members, trips, reservations, activity, per-institution stats | MUST |
| FR-SA02 | Institution CRUD + activate/deactivate | MUST |
| FR-SA03 | Create/edit/deactivate establishment administrators and assign institution | MUST |
| FR-SA04 | Global statistics and supervision | MUST |
| FR-SA05 | General platform settings | SHOULD |
| FR-SA06 | Global audit trail | MUST |

### 2.7 Notifications

| ID | Requirement | Priority |
|---|---|---|
| FR-N01 | In-app notifications on: new request, accepted, rejected, cancelled, trip modified/cancelled, departure reminder, report processed, account validated | MUST |
| FR-N02 | Unread count, mark one/all read, history | MUST |

### 2.8 Business rules

| ID | Rule |
|---|---|
| BR-01 | Driver and passenger must belong to the same establishment. |
| BR-02 | A member can be passenger and driver simultaneously. |
| BR-03 | Remaining seats = proposed seats − seats of accepted reservations. Pending requests reserve nothing. |
| BR-04 | Acceptance re-checks availability inside a transaction with row locking. |
| BR-05 | Accepted reservation cancellation frees seats. Rejected/cancelled consume none. |
| BR-06 | A full trip accepts no new request. |
| BR-07 | A cancelled trip keeps its history; related reservations are cancelled and users notified. |
| BR-08 | A review requires a completed trip and a participating member, one per reservation. |
| BR-09 | Every request verifies establishment scope server-side. |
| BR-10 | Driver cannot reserve their own trip. |
| BR-11 | Past/cancelled trips cannot be reserved. |
| BR-12 | Trip seats cannot exceed vehicle capacity; capacity changes are blocked if bookings exist. |

## 3. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-01 | Responsive breakpoints 1440 / 1280 / 768 / 375, mobile-first usable. |
| NFR-02 | French + Arabic with genuine `dir="rtl"` layout and persisted locale. |
| NFR-03 | SQL injection prevention: PDO prepared statements everywhere. |
| NFR-04 | XSS: JSON API + escaped rendering, no dangerouslySetInnerHTML. |
| NFR-05 | CSRF: bearer-token architecture; no cookie-based state mutation. |
| NFR-06 | Secure uploads: MIME/size/extension validation, random names, non-executable directory. |
| NFR-07 | Consistent JSON envelope `{success, data|error, meta}` and HTTP codes. |
| NFR-08 | Loading, empty, error, success, 403 states on every data module. |
| NFR-09 | Accessibility: labels, focus rings, keyboard dialogs, aria attributes. |
| NFR-10 | UTF-8 (`utf8mb4`) for French and Arabic. |
| NFR-11 | Indexes on all foreign keys and search columns. |
| NFR-12 | No secrets in frontend; DB credentials server-side only. |

## 4. Traceability to implementation

| Area | Backend | Frontend |
|---|---|---|
| Auth | `AuthController`, `AuthService`, `auth_tokens`, `email_verifications`, `password_reset_tokens` | `Login`, `Register`, `VerifyEmail`, `ForgotPassword`, `ResetPassword`, `AuthContext` |
| Trips | `TripController`, `Trip` model | `SearchTrips`, `TripDetails`, `PublishTrip`, `EditTrip`, `MyTrips` |
| Reservations | `ReservationController`, `ReservationService` (transaction + `FOR UPDATE`) | `BookTrip`, `MyReservations`, `ReservationDetails`, `TripRequests` |
| Vehicles | `VehicleController`, `Vehicle` model | `Vehicles`, `VehicleForm`, admin `Vehicles` |
| Reviews | `ReviewController` | `ReviewForm`, `Reviews`, admin moderation |
| Reports | `ReportController` | `ReportIssue`, `MyReports`, admin `Reports` |
| Admin | `AdminController` | Dashboard, members, drivers, vehicles, trips, reservations, reviews, stats, audit |
| Super admin | `SuperAdminController` | Dashboard, institutions, institution detail/form, admins, stats, supervision, settings |
| Notifications | `NotificationController`, `NotificationService` | Notification bell + page |

Full endpoint list: `docs/API.md`. Decisions: `docs/TECHNICAL_DECISIONS.md`.
