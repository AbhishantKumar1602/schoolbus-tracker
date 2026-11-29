# Legal, Compliance & App Store Readiness Templates (Draft for Counsel Review)

> **Important:** These templates are engineering/operational drafts prepared for review and customization by qualified Indian legal counsel before commercial school onboarding.

---

## 1. School Data Processing Agreement (DPA) — Key Clauses (LEG-02)

Execute a signed DPA with every onboarded school before activating `/<schoolslug>`:

1. **Roles:**
   - **School** = *Data Fiduciary* under the Digital Personal Data Protection Act, 2023 (DPDP Act).
   - **Platform Operator** = *Data Processor*, processing personal data strictly on documented instructions of the School.
2. **Scope & Purpose Limitation:**
   - Categories of Data Principals: Students (minors <18), Parents/Lawful Guardians, Drivers, School Transport Staff.
   - Permitted Purpose: Strictly child commute safety during active school bus trips, live ETA notifications, boarding/drop attendance verification, and SOS/delay alerts (Fourth Schedule / Rule 12 safety carve-out). No behavioural monitoring, profiling, or advertising.
3. **Verifiable Parental Consent (Section 9 / Rule 10):**
   - School warrants that verifiable parental consent is obtained prior to onboarding any child, either via school-verified guardian documentation or the in-app Parental Consent Gate (`DPDP-2025-v1`).
4. **Security Safeguards:**
   - Per-tenant Firestore isolation (`tenants/{slug}/...`), role-scoped Firestore Security Rules, Firebase Auth JWT claims, TLS/HSTS transport encryption, zero plaintext passwords, and append-only `auditLogs`.
5. **Sub-Processors (LEG-04):**
   - Google Cloud / Firebase (`asia-south1`, Mumbai) — Auth & Firestore
   - Vercel Inc. — Web Hosting & Serverless Admin API
   - Configured Commercial Map Tile & Routing Provider (replace public OSM/OSRM before commercial launch via `VITE_MAP_TILE_URL` and `VITE_OSRM_BASE_URL`).
6. **Data Retention & Erasure (LEG-03):**
   - Completed trip records carry a `ttlExpiresAt` timestamp (default 30 days) for automatic Firestore TTL deletion.
   - Upon parent withdrawal or school offboarding, School Admin can export portable JSON (`Export JSON`) and erase student records (`Delete / Erase`), with full offboarding purge within 30 days.
7. **AIS-140 Hardware Disclaimer (LEG-06):**
   - School acknowledges this platform supplements and does not replace legally mandated MoRTH AIS-140 ARAI-certified vehicle GPS hardware, physical SOS buttons, speed governors, CCTV, or attendants.
8. **Data Breach Notification SLA (<24 Hours):**
   - Processor notifies School's designated contact within **24 hours** of confirming any personal data breach, enabling School to meet DPDP's **72-hour** reporting window to the Data Protection Board of India and affected parents.

---

## 2. 72-Hour Data Breach Response Runbook (LEG-02)

| Window | Action Owner | Mandatory Step |
|---|---|---|
| **0 – 4 hours** | Platform Engineering | Isolate affected tenant/credentials, revoke Firebase Auth refresh tokens (`revokeRefreshTokens`), rotate `FIREBASE_SERVICE_ACCOUNT_JSON` / `AIS140_WEBHOOK_SECRET` if compromised, preserve `auditLogs`. |
| **4 – 24 hours** | Platform Grievance Officer | Deliver written Breach Notice to affected School's Data Fiduciary contact detailing: nature of breach, affected data categories, approximate record count, containment steps taken, and recommended parent actions. |
| **24 – 72 hours** | School (Data Fiduciary) + Counsel | File statutory intimation with the Data Protection Board of India (DPBI) and CERT-In (note: CERT-In requires 6-hour reporting for qualifying cyber incidents) and notify affected parents in plain language. |
| **Post-Incident** | Platform + School | Root-cause postmortem, Firestore Rules / API hardening, and documented closure in compliance register. |

---

## 3. Firestore Native TTL Setup (LEG-03 — Free on Spark Plan)

Every ended trip written to `tenants/{slug}/trips/{tripId}` includes a native Firestore Timestamp field `ttlExpiresAt` set to **30 days** after trip completion. To activate automatic server-side deletion:
1. Open **Firebase Console → Firestore Database → Time-to-live (TTL)**.
2. Create a TTL policy on collection group `trips` using field `ttlExpiresAt`.
3. Firestore automatically purges expired trip documents without requiring Cloud Functions or Blaze billing.

---

## 4. Play Store & App Store Readiness Checklist (LEG-07)

If wrapping this PWA into native Android/iOS builds (e.g., Capacitor / React Native):

- **Zero Ad / Analytics SDKs:** Confirmed — no ad networks, Firebase Analytics, or third-party tracking SDKs are bundled.
- **Google Play Background Location Declaration:**
  - Record a short screen-capture video showing the **Driver Location Tracking Notice** prominent disclosure screen appearing *before* the OS location permission prompt, followed by the Driver tapping **START DUTY** and live bus tracking appearing on the Parent map, then GPS stopping automatically on **END DUTY**.
- **Google Play Data Safety Form:**
  - Precise Location: Collected (Driver app only, while On Duty), not shared with third parties, encrypted in transit, user-deletable.
  - Personal Info (Name, Phone, Address): Collected for App Functionality (School Transport Safety), encrypted in transit, deletion supported.
  - Families Policy: Parent/School account-gated; zero ads; zero third-party SDKs.
- **Apple App Store `Info.plist` Strings:**
  - `NSLocationWhenInUseUsageDescription`: *"Used strictly while the driver is On Duty to share live school bus location and accurate arrival times with authorized parents and school transport staff."*
  - `NSLocationAlwaysAndWhenInUseUsageDescription`: *"Used strictly while a school bus trip is actively running so live arrival updates continue if the driver's screen locks. Location sharing stops automatically when duty ends."*
