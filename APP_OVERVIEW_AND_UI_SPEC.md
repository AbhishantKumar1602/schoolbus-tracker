# SchoolBus Transport Portal — Complete App Overview, Architecture & UI/UX Redesign Specification

> **Purpose of this document:** A complete, self-contained handover & design brief covering every minor-to-major technical, functional, security, compliance, and UI/UX detail of this web app. Hand this file to any UI/UX designer, frontend engineer, or AI assistant so they can redesign, polish, or extend the interface **without breaking any core logic, security rules, or workflows**.

---

## 1. Product Identity & Live Infrastructure

- **App Name:** SchoolBus Transport Portal (`school-bus-admin` / `BusPortal` PWA)
- **Category:** Multi-tenant SaaS School Bus Live Tracking, Attendance & Safety Platform (India-focused, DPDP Act 2023 aligned)
- **Live Production URL:** `https://schoolbus-tracker-six.vercel.app`
- **Health Probe URL:** `https://schoolbus-tracker-six.vercel.app/api/health`
- **GitHub Repository:** `https://github.com/AbhishantKumar1602/schoolbus-tracker` (`main` = Production, `staging` = Preview)
- **Firebase Project:** `transport-service-3041f` (Firestore region: `asia-south1` Mumbai, running on **100% Free Spark Plan** using Vercel Serverless Functions for Firebase Admin SDK operations)
- **Target Users (4 Isolated Roles):**
  1. **Platform Super Admin (CEO / Operator)** — Signs in ONLY at root URL `/`
  2. **School Admin (Transport Manager)** — Signs in at `/<schoolslug>` (e.g. `/sdav`)
  3. **Bus Driver** — Signs in at `/<schoolslug>` (Uber/Shuttle mobile-first interface)
  4. **Parent / Student** — Signs in at `/<schoolslug>` (live ETA, bus pin, attendance, multi-child switcher)

### Non-Negotiable Core Privacy & Isolation Rules
1. **Strict Multi-Tenant Isolation:** Every school has its own URL (`/<schoolslug>`) and isolated Firestore subtree (`tenants/{slug}/...`). Users from `/school-a` can never access `/school-b`.
2. **Super Admin Zero Child-Data Rule:** Super Admin manages school onboarding, portal status (`active`/`suspended`), and School Admin password resets ONLY. Super Admin is **blocked by Firestore Security Rules** from reading any school's students, drivers, buses, or live maps.
3. **Parent Core Tracking Rule:** A Parent sees **ONLY their own child's assigned bus**, and **ONLY while that bus has an active `running` trip**. Off-duty buses, other school buses, other students, and driver license/address PII are strictly hidden on both client and server.

---

## 2. Tech Stack & Build Configuration

| Layer | Technology | Version / Notes |
|---|---|---|
| **Frontend Framework** | React + TypeScript | React `18.3.1`, TypeScript `5.6.3` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`) |
| **Bundler & Dev Server** | Vite | `6.0.1` + custom `localDevSyncPlugin` (`/__local_sync`) |
| **Styling** | Tailwind CSS + PostCSS | Tailwind `3.4.15` (utility-first, light theme only) |
| **Icons** | `lucide-react` | `0.460.0` (clean 2px stroke outline icons) |
| **Maps & Routing** | Leaflet `1.9.4` + OSRM | Configurable via `VITE_MAP_TILE_URL` & `VITE_OSRM_BASE_URL` (defaults to OSM + OSRM) |
| **PWA** | `vite-plugin-pwa` `0.21.1` | Workbox `generateSW`, `autoUpdate`, standalone portrait manifest, icons `192x192` / `512x512` / `apple-touch-icon` |
| **Auth & Database** | Firebase JS SDK `11.0.2` | Firebase Auth (`browserLocalPersistence` + JWT Custom Claims) + Cloud Firestore (`persistentLocalCache`) |
| **Serverless Backend** | Vercel Serverless Functions | `api/admin.ts` (modular `firebase-admin` `13.0.1`) + `api/health.ts` |
| **Testing & CI** | Vitest `4.x` + GitHub Actions | `npm test` (12 unit/UAT tests), `scripts/verify-live-security.mjs`, `.github/workflows/ci.yml` |
| **Code Splitting** | `React.lazy()` + `<Suspense>` | All 8 role pages & `LeafletMap` are lazy-loaded; initial main chunk ~204 kB gzipped |

---

## 3. Complete File & Folder Map

```text
Bus-driver-map/
├── index.html                           # PWA meta tags, WCAG-compliant viewport (pinch-to-zoom enabled), light body
├── vercel.json                          # Strict HTTP security headers (CSP, HSTS, X-Frame-Options, Permissions-Policy) + SPA rewrite
├── vite.config.ts                       # Vite + VitePWA manifest + local cross-browser dev sync middleware
├── firestore.rules                      # Server-side RBAC, tenant isolation, GPS sanity bounds, parent core rule
├── firebase.json / .firebaserc          # Firebase project link (transport-service-3041f, firestore rules only)
├── package.json                         # Scripts: dev, build, preview, test, test:watch; @grpc/grpc-js patch override
├── .github/workflows/ci.yml             # CI: npm ci -> npm test -> npm run build -> npm audit (High/Critical gate)
│
├── api/
│   ├── admin.ts                         # Vercel Serverless Admin SDK API: bootstrapSuperAdmin, registerSchool,
│   │                                    # manageSchoolStatus, resetSchoolAdminPassword, provisionSchoolUser,
│   │                                    # revokeSchoolUser, logAuditEvent, notifySos, + AIS-140 x-telemetry-key webhook
│   └── health.ts                        # Zero-DB-read 200 OK uptime probe for UptimeRobot / BetterStack
│
├── scripts/
│   ├── verify-live-security.mjs         # Live Firestore REST security & IDOR tester (TC-01 & TC-04)
│   └── backup-firestore.mjs             # Spark-compatible Firestore full-tenant JSON backup exporter
│
├── public/                              # icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
│
└── src/
    ├── main.tsx                         # React root mount
    ├── index.css                        # Leaflet CSS import, Tailwind layers, z-index override for Leaflet, .safe-bottom
    ├── App.tsx                          # ErrorBoundary -> TransportProvider -> Role router (lazy pages) -> InstallAppPrompt
    │
    ├── types/
    │   └── models.ts                    # All TypeScript interfaces (Organization, PortalSession, SchoolConfig,
    │                                    # Driver, Bus, Route, Student, ParentalConsentRecord, Trip, AlertItem, etc.)
    │
    ├── services/
    │   ├── firebase.ts                  # Firebase app init, Auth persistence, Firestore persistentLocalCache
    │   ├── adminApi.ts                  # Authenticated POST helper to /api/admin with Firebase ID token
    │   ├── realtimeStore.tsx            # Central React Context (TransportProvider): role-split Firestore onSnapshot,
    │   │                                # CRUD mutations, single-doc GPS updateDoc, 4h stale trip auto-close,
    │   │                                # mid-trip reassignment sync, automated safety alerts (overspeed/off-route/long-stop)
    │   └── seedData.ts                  # Local fallback seed data (zero hardcoded passwords)
    │
    ├── components/
    │   ├── AuthScreen.tsx               # Unified login screen for / (Super Admin) and /<schoolslug> (School roles)
    │   ├── MobileShell.tsx              # School Admin shell: desktop fixed left rail (w-64) + mobile bottom 5-tab bar
    │   ├── LeafletMap.tsx               # Interactive Leaflet map with XSS-safe divIcon badges, DOM popups, polylines,
    │   │                                # 1km proximity ring, full-screen expand, recenter, tap-to-pin callback
    │   ├── InstallAppPrompt.tsx         # Floating PWA "Install App" prompt pill (Android/Desktop + iOS instructions)
    │   ├── ParentalConsentGate.tsx      # DPDP Act 2023 Notice & Verifiable Parental Consent gate (DPDP-2025-v1)
    │   ├── LegalModal.tsx               # In-app Privacy Policy, Terms of Use (AIS-140), Grievance Officer & SLA modal + footer links
    │   └── ErrorBoundary.tsx            # Global React crash boundary with PII scrubbing & optional webhook reporting
    │
    ├── pages/
    │   ├── SuperAdminPage.tsx           # Platform Super Admin console: school registry, add/suspend/delete, reset admin pass
    │   ├── LiveMonitorPage.tsx          # School Admin live fleet map, KPI strip, SOS/breakdown/overspeed alerts, breakdown handover
    │   ├── BusesPage.tsx                # Fleet & Transport Levels CRUD, capacity lower-bound guard, active-trip delete block
    │   ├── DriversPage.tsx              # Driver accounts, licenses, expiry badges, police verification/medical fields, Copy Login
    │   ├── RoutesPage.tsx               # Interactive map stop pinning, School campus config, Shift windows, Holiday calendar
    │   ├── StudentsPage.tsx             # Student dataset, safe CSV import/export, DPDP JSON export/erasure, pickup approvals
    │   ├── DriverDutyPage.tsx           # Uber/Shuttle Driver app: map-first, Start/End Duty, 15s GPS, OSRM stop order,
    │   │                                # Board/Drop/Absent + Undo, SOS modal, Empty-Bus Safety Lock, EN/HI toggle & voice alerts
    │   └── StudentPortalPage.tsx        # Parent/Student app: Multi-child switcher, DPDP consent gate, live bus ETA & map,
    │                                    # Call Driver, Mark Absent, profile/pickup change requests, trip log, consent withdrawal
    │
    └── utils/
        ├── geo.ts                       # Haversine distance & formatting helpers
        ├── gpsStatus.ts                 # Live GPS / Signal Delayed / GPS Off / GPS Offline state classifier
        ├── routing.ts                   # OSRM driving route, multi-stop ETA (45s dwell/stop), OSRM Trip Optimizer, corridor fallback
        ├── csv.ts                       # Excel/Sheets formula-injection sanitizer & RFC 4180 CSV parser
        ├── i18n.ts                      # Lightweight English + Hindi (EN / हिंदी) dictionary & usePortalLang() hook
        ├── useEscapeKey.ts              # Global Esc key listener hook for closing modals
        └── __tests__/                   # Vitest unit & UAT logic tests (core.test.ts, uat_logic.test.ts)
```

---

## 4. End-to-End Working Process & User Journeys

### A. URL Routing & Authentication Flow
1. **`/` (Root URL):** Renders `AuthScreen` in **Platform Admin** mode. Only Firebase Auth users with custom claim `role === 'super_admin'` can sign in.
2. **`/<schoolslug>` (e.g. `/sdav`):** Looks up `orgPublic/{slug}` (non-PII metadata: `{ id, slug, name, status }`).
   - If unknown → shows `"School Portal Not Found"` card.
   - If `status === 'suspended'` → shows `"School Portal Suspended"` card and auto-signs out existing sessions.
   - If active → shows School Portal Sign In. Firebase Auth verifies email/password and inspects JWT custom claims `{ role, orgSlug, busId?, driverId?, studentId? }`.
   - Accounts belonging to a different `orgSlug` or `super_admin` are rejected immediately.

### B. Super Admin Workflow (`/`)
1. Views KPI strip (`Registered Schools`, `Active Portals`, `Suspended`) and school cards.
2. **Add School:** Modal auto-generates `/slug` and `admin@slug.com`; calls `/api/admin` (`registerSchool`) which creates the Firebase Auth user, sets `{ role: 'admin', orgSlug }`, creates `organizations/{slug}`, `orgPublic/{slug}`, default `tenants/{slug}/school/config`, and logs to `auditLogs`.
3. **Power Button (Suspend / Activate):** Optimistically flips status in UI immediately with spinner, calls `/api/admin` (`manageSchoolStatus`) to disable/enable the School Admin Auth account, revoke refresh tokens, and update Firestore.
4. **Reset Password / Delete School:** Revokes tokens server-side and logs to `auditLogs`.

### C. School Admin Workflow (`/<slug>`)
Navigation via **Desktop Left Rail (`w-64`)** or **Mobile 5-Tab Bottom Bar**:
1. **Live (`LiveMonitorPage`):** Real-time fleet map (campus + live buses), KPI strip (`Live GPS Buses`, `Total Students`, `Open Alerts`, `Pickup Requests`), severity-coded alerts (**SOS** with audible alarm + **Call Driver** + **Maps** links, **Overspeed**, **Off-Route**, **Long-Stop**, **Breakdown** with 1-click **Switch Bus** handover), read-only live attendance roster per bus, and Completed Trips safety log.
2. **Buses (`BusesPage`):** Manage Transport Levels & fleet. Enforces capacity lower-bound (cannot lower below assigned students), 1-driver-per-bus exclusivity, expired-license assignment block, and active-trip delete protection.
3. **Drivers (`DriversPage`):** Manage drivers, commercial license expiry warnings (expired / ≤60d), Police Verification (`verified`/`pending`/`expired` + ref + date), Medical Fitness expiry, Activate/Deactivate toggle, and **Copy Login** (`${origin}/${slug}` + User ID).
4. **Routes (`RoutesPage`):** Tap map to re-pin School Campus or add ordered pickup stops with expected times; edit Morning/Afternoon shift windows; manage **School Holidays** date list.
5. **Students (`StudentsPage`):** Searchable student cards with **DPDP Consent** status pills, **Pending Profile & Pickup Change Approvals** (Approve/Reject), **CSV Import/Export** (RFC 4180 + formula-injection safe + 1 MB / 500-row caps), **Export JSON** (single-student DPDP portability), and **Erase Student Data** (deletes student + requests + trip attendance + revokes Auth + logs audit).

### D. Driver Workflow (`/<slug>` — Uber/Shuttle Mobile-First UI)
1. **Header:** Bus number, plate, `On Duty` / `Off Duty` pill, live counters (`left`, `on bus`, `dropped`), **EN / हिंदी** toggle, Voice Alerts mute toggle, Exit button (Flask `testMode` is compiled out of production builds via `import.meta.env.DEV`).
2. **Shift & Duty Controls:** Morning (`Pickup → School`) / Afternoon (`School → Home`) switcher, big **START DUTY** / **END DUTY** primary CTA, **SOS** button, and **GPS** status pill (disabled while Off Duty).
   - If driver's license is expired → **START DUTY** is disabled with a rose warning banner.
   - On first ever Start Duty → displays one-time **Driver Location Tracking Notice & Consent** modal explaining strict On-Duty-only GPS.
3. **Live GPS & Background Recovery:**
   - Starts `navigator.geolocation.watchPosition` + **15-second heartbeat** using single-document `updateDoc` (`status`, `liveLocation`).
   - `visibilitychange` listener immediately re-pings GPS when returning from Google Maps or screen unlock.
   - Auto-disconnects GPS whenever `isOnDuty` becomes `false`.
4. **Navigation & Attendance:**
   - Blue turn-by-turn top banner showing Stop #, student name, road distance & ETA (OSRM), next maneuver, and 1-tap external Google Maps deep-link.
   - Map-first viewport (`320px–380px`) with active leg polyline (bold blue), upcoming chain (dashed light blue), 1 km amber proximity ring, and voice + chime alerts (`en-IN` or `hi-IN`) when entering 1 km.
   - Active Stop Action Card: `Board Student` / `Absent` (morning) or `Dropped Safely at Home` (afternoon) + Call Parent / Emergency Contact + floating 5.5s **Undo** toast + Offline **Pending Sync** badge.
   - Bottom sheet: **Shuttle Stops** timeline with `↑ / ↓` manual reorder & **Auto-Optimize Road** (OSRM Trip API) vs. **Completed** log.
5. **Hard Safety Lock on End Duty:** Cannot confirm End Duty while any student is still `boarded`; requires ticking the **Empty-Bus Walk-Through** checkbox. Ending duty stamps 30-day `ttlExpiresAt`, `serverEndedAt`, sets `gpsActive: false`, and immediately cuts Parent live bus visibility.

### E. Parent / Student Workflow (`/<slug>`)
1. **Multi-Child Switcher:** If 2+ siblings share the same verified parent email, a top pill bar lets the parent switch between children in 1 tap without signing out.
2. **DPDP Consent Gate:** Before seeing the tracking map, parent must review Notice `DPDP-2025-v1`, confirm adult/guardian identity, and grant consent (can withdraw anytime under **Bus & Log**).
3. **Holiday Banner:** Automatically displays `"School Holiday Today"` if today's date is in `school.holidays`.
4. **Live Track Tab:** Dynamic status banner (`Off Duty`, `En Route` with ETA, `Near <1 km` amber alert, `On Bus`, `Safely Dropped`, `Marked Absent`), `Live GPS` / `Signal Delayed` / `GPS Off` badge, stop-by-stop road route & accurate ETA (including 45s per intermediate stop), map showing ONLY campus, child's pickup stop, and child's assigned bus (ONLY while running), plus **Call Driver** & **Mark Absent Today** buttons.
5. **Update Req Tab:** Parent can request changes to student name, parent name/phone, emergency phone, home address, or tap-to-pin new pickup location—all locked until School Admin approves.
6. **Bus & Log Tab:** Assigned bus/driver/stop/campus summary, **Parental Consent & Data Privacy** card (with 2-step **Withdraw Parental Consent**), and Completed Trips attendance log.

---

## 5. Data Model & Firestore Schema

```text
organizations/{slug}                 # Super Admin + own School Admin read; Admin SDK write only
orgPublic/{slug}                     # Public read (non-PII: id, slug, name, status); Admin SDK write only
tenants/{slug}/
  ├── school/config                  # SchoolConfig (name, address, lat/lng, shift windows, holidays[])
  ├── transportLevels/{id}           # TransportLevel (id, name, description)
  ├── routes/{id}                    # Route (id, name, dropAtSchool, stops[])
  ├── buses/{id}                     # Bus (busNumber, plate, capacity, model, driverId, routeId, status, liveLocation)
  ├── drivers/{id}                   # Full Driver PII + license + policeVerification + medicalExpiry (Admin + own Driver ONLY)
  ├── driverPublic/{id}              # Sanitized contact ONLY (id, name, phone, assignedBusId) for Parents
  ├── students/{id}                  # Student profile + pickupLat/Lng + loginId + parentalConsent (Admin + bus Driver + own Parent)
  ├── trips/{id}                     # Trip (busId, driverId, routeId, type, status, attendance{}, safetyConfirmed, ttlExpiresAt)
  ├── pickupRequests/{id}            # PickupChangeRequest (pending/approved/rejected)
  ├── alerts/{id}                    # AlertItem (sos | breakdown | delay | overspeed | off_route | long_stop | late_start)
  └── auditLogs/{id}                 # Append-only Admin SDK audit trail (School Admin read-only)
```

---

## 6. UI / UX Design System & Theme Specification

### Strict Light Theme Policy (MANDATORY)
- **Never default to dark mode.** All backgrounds, headers, sidebars, cards, and modals must use a crisp, high-contrast **light theme** suitable for bright outdoor sunlight (bus drivers) and clean institutional trust (schools & parents).

### Color Palette (Tailwind Tokens)
| Role | Token / Hex | Usage |
|---|---|---|
| **Page Canvas** | `bg-slate-50` (`#f8fafc`) | App background across all portals |
| **Card / Surface** | `bg-white` (`#ffffff`) + `border-slate-200` (`#e2e8f0`) | Cards, modals, sticky headers, desktop sidebar, bottom nav |
| **Primary Brand (Admin / Driver)** | `blue-600` (`#2563eb`) / hover `blue-700` | Primary buttons, active nav, School pin, turn-by-turn banner |
| **Parent Portal Accent** | `indigo-600` (`#4f46e5`) / `indigo-50` | Parent portal tabs, assigned bus badge, consent gate |
| **Success / Live / Safe** | `emerald-600` (`#059669`) / `emerald-50` / `emerald-200` | Live GPS, Start Duty, Safely Dropped, Consent Granted, Active status |
| **Warning / Approaching / Pending** | `amber-500` (`#f59e0b`) / `amber-50` / `amber-300` | <1 km approaching stop, Signal Delayed, Pending requests, Holidays, Suspended |
| **Danger / SOS / Blocked** | `rose-600` (`#e11d48`) / `rose-50` / `rose-300` | SOS Emergency, Overspeed, GPS Off/Offline, Expired license, Delete actions |
| **Primary Text** | `text-slate-900` (`#0f172a`) | Headings, names, KPI figures |
| **Secondary / Muted Text** | `text-slate-500` / `text-slate-400` | Subtitles, metadata, timestamps |

### Typography, Spacing & Shape Language
- **Font Family:** System sans-serif stack (`Inter` / `-apple-system` / `Segoe UI` via Tailwind default); `font-mono` for slugs (`/sdav`), plates (`HR-26-...`), admission numbers, phone numbers, and emails.
- **Hierarchy:**
  - Page titles: `text-base` to `text-lg font-extrabold text-slate-900`
  - Card titles: `text-sm font-bold` / `font-extrabold`
  - Body / inputs: `text-xs` to `text-sm`
  - Status pills / micro-labels: `text-[10px]` to `text-[11px] font-bold uppercase tracking-wide`
- **Border Radii:**
  - Modals & major hero cards: `rounded-3xl` (`24px`) — bottom-sheet style on mobile (`rounded-t-3xl sm:rounded-3xl`)
  - Standard cards & primary CTAs: `rounded-2xl` (`16px`)
  - Inputs, small buttons, inner stat boxes: `rounded-xl` (`12px`)
  - Badges & status pills: `rounded-full`
- **Elevation:** Subtle `shadow-sm` on cards/buttons; `shadow-xl` on modals; `shadow-[0_-4px_20px_rgba(15,23,42,0.06)]` on mobile bottom nav.
- **Z-Index Layering (CRITICAL):**
  - Leaflet panes/controls are forced to `z-index: 10 !important` in `src/index.css`.
  - Floating map controls (Expand / Recenter): `z-[20]`
  - Sticky top headers: `z-20`
  - Mobile bottom navigation: `z-30`
  - Floating Undo toast / Install prompt: `z-40`
  - Modals & Full-Screen Map overlay: `z-50`

### Interaction & Accessibility Rules
- **Modal Closing:** Every modal MUST close on `Escape` key (`useEscapeKey`) AND backdrop click (`onClick` on overlay with `e.stopPropagation()` on inner card), except while a destructive/create network request is actively submitting.
- **Loading States:** Every server mutation (`Create School`, `Power Toggle`, `Reset Password`, `Delete`, `Sign In`) MUST show a spinner (`Loader2 animate-spin`) and disabled state to prevent double-submits.
- **Touch Targets & Mobile Ergonomics:** Driver primary CTAs (`START DUTY`, `Board Student`, `Dropped Safely at Home`) use tall `py-3` / `py-3.5` full-width buttons for one-handed thumb use. Bottom nav respects iOS safe area via `.safe-bottom`.
- **Accessibility:** Pinch-to-zoom is enabled (`index.html` has no `user-scalable=no`); all icon-only buttons carry `aria-label` or `title`.
- **Bilingual Support:** Driver and Parent portals include an **EN / हिंदी** toggle (`usePortalLang()`) that persists in `localStorage` and switches voice proximity announcements between `en-IN` and `hi-IN`.

---

## 7. Redesign Guardrails (What Any UI Designer / AI MUST Preserve)

When redesigning or upgrading the UI, **DO NOT break or remove** any of the following:
1. **Keep `TransportProvider` & `useTransport()` hook contracts intact** — all data, Firestore listeners, and safety guards live in `src/services/realtimeStore.tsx`.
2. **Never bypass `ParentalConsentGate`** in `StudentPortalPage.tsx` — required for DPDP Act 2023 compliance.
3. **Never render `bus_other` or off-duty bus coordinates** on `StudentPortalPage.tsx` (`isBusActive` must remain `bus && activeTrip?.status === 'running' && bus.status === 'running'`).
4. **Never interpolate raw strings into Leaflet HTML** — keep `escapeHtml()` in `createBadgeIcon` and DOM `textContent` in `createPopupContent` (`LeafletMap.tsx`).
5. **Keep `LegalFooterLinks` visible** on Login (`AuthScreen`) and inside every role portal (`SuperAdmin`, `SchoolAdmin`, `Driver`, `Parent`).
6. **Keep `testMode`, `+ Simulate Parent Request`, and `Quick Demo Sign-In` gated behind `import.meta.env.DEV`** so zero debug controls leak into production.
7. **Keep `ErrorBoundary` wrapping `<App />`** and `React.lazy()` code-splitting in `App.tsx`.
8. **Maintain strict TypeScript (`tsc -b`) and passing tests (`npm test`)** — every redesign PR must pass `.github/workflows/ci.yml`.

---

## 8. Environment Variables, Contacts & Operations Commands

### Frontend Environment Variables (`.env.local` & Vercel)
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` *(required)*
- `VITE_MAP_TILE_URL`, `VITE_MAP_TILE_ATTRIBUTION`, `VITE_OSRM_BASE_URL` *(optional — set for commercial map/routing provider)*
- `VITE_GRIEVANCE_OFFICER_NAME`, `VITE_GRIEVANCE_OFFICER_EMAIL`, `VITE_GRIEVANCE_OFFICER_PHONE` *(optional — shown in LegalModal)*
- `VITE_ERROR_REPORT_URL` *(optional — receives PII-scrubbed crash payloads from ErrorBoundary)*

### Server-Only Vercel Environment Variables (NEVER prefix with `VITE_`)
- `FIREBASE_SERVICE_ACCOUNT_JSON` *(required for `/api/admin`)*
- `AIS140_WEBHOOK_SECRET` *(optional — authenticates `x-telemetry-key` AIS-140 hardware GPS feeds)*
- `SOS_WEBHOOK_URL` *(optional — receives real-time JSON payload on SOS for SMS/WhatsApp/voice escalation)*

### Essential Developer Commands
```zsh
npm run dev                                        # Start local dev server (with cross-browser /__local_sync)
npm test                                           # Run Vitest unit & UAT logic tests (12 tests)
npm run build                                      # Strict TypeScript check (tsc -b) + Vite PWA production build
npx firebase-tools deploy --only firestore:rules   # Deploy Firestore Security Rules
npx vercel --prod                                  # Deploy production build to Vercel
node scripts/verify-live-security.mjs              # Live Firestore Rules & IDOR audit (TC-01 & TC-04)
node scripts/backup-firestore.mjs                  # Export full Firestore tenant backup to ./backups/
```

---

## 9. Related Documentation in This Repo
- `PRE_LAUNCH_AUDIT.md` — Full security, legal, functional, QA, ops, and safety audit report
- `LEGAL_TEMPLATES.md` — School DPA clauses, 72-hour Data Breach runbook, Firestore TTL setup, and Play/App Store checklist
- `UAT_TEST_RUNBOOK.md` — Step-by-step UAT verification sheet (TC-01 – TC-06) & Android field test matrix
- `CHANGELOG.md` — Release history starting at `v1.0.0`
