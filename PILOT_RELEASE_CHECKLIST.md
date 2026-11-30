# SafeRide Control: pilot release gates

Do not deploy this working tree to production or use real student data until the staging gates pass and the school approves the pilot. A passing build does not establish safety, privacy, or legal compliance.

## 1. Release candidate (engineering)

- [ ] Review and separate existing local changes from launch fixes. Verify a clean staging checkout with `npm ci`, `npm test`, and `npm run build`.
- [ ] Require the GitHub Actions **Verify Firestore access controls (required)** step before merging. Run the same checks locally with Node 20 and Java 21: `npx --yes firebase-tools@15.37.0 emulators:exec --project demo-schoolbus-rules --only firestore "npm run test:rules"`. This uses a demo project and must not use production Firebase credentials.
- [ ] Deploy the same reviewed app and Firestore rules to a separate staging project with synthetic accounts, no real child data, and a test-only SOS receiver. Sign off parent access during and after a trip, wrong-school access, and school suspension on staging.
- [ ] Configure an approved map tile provider and OSRM-compatible routing endpoint. Set `VITE_MAP_TILE_URL`, `VITE_MAP_TILE_ATTRIBUTION`, and `VITE_OSRM_BASE_URL`. Add only the approved provider origins to the relevant CSP directives in `vercel.json`. Empty routing settings keep coordinates local and suppress road ETA; do not use the public demo router. Verify peak capacity, attribution, and permitted coordinate handling. Set `VITE_PILOT_CONTACT_EMAIL` to the monitored pilot inbox if the public enquiry link should appear.
- [ ] Confirm uptime and quota alerts reach a named operator. Run a backup restore with synthetic data into the staging project, verify reads as the correct roles, and rehearse rollback. Record the deployment and rules revisions. See `OPS_RUNBOOK.md`.

## 2. School rehearsal (transport lead and QA)

- [ ] Use actual driver devices and operating conditions: at least one iPhone and each Android model planned for the pilot. Verify GPS while stationary, weak-network recovery, screen lock, switching to navigation, and reconnecting. The browser must never claim background coverage. If locked-screen tracking is required, verify an approved native or hardware feed before live use.
- [ ] Rehearse full morning and afternoon trips with synthetic accounts. Confirm attendance queues offline, reconciles on reconnect, and does not allow a trip to end with a student still marked onboard. Parents should see the last known time or no live location during GPS loss, never a stale ETA or near-bus badge.
- [ ] Use an approved test webhook and school desk number. With the dispatcher dashboard closed, trigger an agreed **test** SOS, confirm the named dispatcher receives it, opens the dashboard, and acknowledges it. Check the driver sees acknowledgement. Repeat with the receiver down and with the phone offline: the driver must see unconfirmed delivery or dashboard-only recording, plus the phone fallback. Do not test by calling public emergency services.
- [ ] Get school and privacy sign-off on notices, consent, access, retention, responding to removal requests, and incident contacts. Do not announce certification or emergency-response guarantees.

## 3. Go/no-go and launch day (school lead)

- [ ] Pilot one school and two buses for ten school days, with a named dispatcher and backup available during each route. Agree on GPS availability and ETA targets before day one; log gaps, accuracy, attendance reconciliation, and support incidents daily.
- [ ] Before each shift, verify devices are charged, the driver can sign in, recent GPS is visible, and dispatcher coverage and a working phone fallback are confirmed. If live tracking or escalation fails, use the school's normal transport channel, tell participants the app is unavailable, and stop relying on in-app status.
- [ ] Expand only after all critical drills pass, there are zero unauthorized reads, and the pilot meets its agreed reliability targets. Roll back or pause on an access-control failure, an unacknowledged test SOS, or unexplained attendance discrepancies.
