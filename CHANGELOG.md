# Changelog

All notable changes to the School Bus Portal are documented here using [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-11-29
### Security (SEC-01 – SEC-10)
- Enforced strict per-tenant, role-scoped `firestore.rules` with zero Super Admin access to child school data and zero cross-child IDOR.
- Moved all admin account provisioning, password resets, and tenant management to authenticated Vercel Serverless Function `/api/admin` using Firebase Admin SDK.
- Removed all hardcoded and plaintext passwords; enabled Firebase Auth JWT custom claims and token revocation.
- Patched Leaflet Stored XSS (`escapeHtml` + DOM `textContent` popups), gated dev-only GPS test mode, added strict HTTP security headers & CSP in `vercel.json`, added append-only `auditLogs`, neutralized CSV formula injection with RFC 4180 parsing, and patched High production dependency CVEs.

### Legal & Compliance (LEG-01 – LEG-07)
- Added DPDP Act 2023 Notice & Verifiable Parental Consent gate (`DPDP-2025-v1`) with parent withdrawal and school-verified onboarding status.
- Added in-app Privacy Policy, Terms of Use (with AIS-140 hardware disclaimer), Grievance Officer modal, and `LEGAL_TEMPLATES.md` (DPA, 72-hour breach runbook, Play/App Store checklist).
- Added 30-day native Firestore TTL (`ttlExpiresAt`) on ended trips, single-student JSON export, full student data erasure, configurable commercial map/routing env vars, Driver On-Duty-only GPS consent, and AIS-140 hardware telemetry webhook.

### Functionality, Safety, QA & Operations (FUN / SAF / QA / OPS)
- Fixed GPS write-amplification (`updateDoc` single-document writes) and driver rule compatibility.
- Added active-trip delete guards, bus capacity lower-bound checks, mid-trip student reassignment sync, `serverTimestamp()`, offline Pending Sync badge, and `React.lazy()` code-splitting.
- Added SOS Call Driver + Maps actions, automatic CBSE 40 km/h overspeed alerts, and Driver police-verification fields.
- Added Vitest unit & UAT logic test suite, live Firestore security verifier (`scripts/verify-live-security.mjs`), WCAG viewport fix, English/Hindi bilingual Driver & Parent portals with `hi-IN` voice alerts, GitHub Actions CI, `/api/health`, PII-scrubbing `ErrorBoundary`, Spark-compatible Firestore backup script, and `OPS_RUNBOOK.md`.
