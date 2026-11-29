# Operations & Launch Readiness Runbook (`OPS_RUNBOOK.md`)

**Service:** SchoolBus Transport Portal (`schoolbus-tracker`)  
**Production URL:** `https://schoolbus-tracker-six.vercel.app`  
**Health Probe:** `https://schoolbus-tracker-six.vercel.app/api/health` (optional `?deep=1` checks Admin SDK env config without DB reads)  
**Firebase Project:** `transport-service-3041f` (`asia-south1`, Mumbai)  
**Vercel Function Region:** `bom1` (Mumbai, configured in `vercel.json`)

---

## 1. Recovery Objectives (Spark Free Plan)
- **RPO (Recovery Point Objective):** **24 hours** (daily automated or scheduled manual backup via `scripts/backup-firestore.mjs`).
- **RTO (Recovery Time Objective):** **4 hours** (restore via `scripts/restore-firestore.mjs` + Vercel rollback).

## 2. Backup & Restore Drill
1. **Export Backup (encrypted at rest recommended):**
   ```zsh
   export FIREBASE_SERVICE_ACCOUNT_JSON="$(cat /path/to/service-account.json)"
   node scripts/backup-firestore.mjs
   ```
   > **Quota Note:** Full-tenant backup reads every document in Firestore. Run once daily *outside* peak school hours (e.g., 23:00 IST) to stay within Spark's 50,000 reads/day allowance.
2. **Dry-Run Restore Test (Monthly Drill):**
   ```zsh
   node scripts/restore-firestore.mjs backups/firestore-backup-<stamp>.json
   ```
3. **Live Restore (only with `--confirm`, ideally to staging first):**
   ```zsh
   node scripts/restore-firestore.mjs backups/firestore-backup-<stamp>.json --confirm
   ```
4. **Backup Retention:** Purge local/off-site JSON backups older than **30 days** to align with DPDP Act 2023 data minimisation & erasure obligations.

## 3. Monitoring, Quotas & Rollback
- **Uptime:** Configure UptimeRobot / BetterStack on `GET /api/health` (1-minute interval, 0 Firestore reads).
- **Spark Quota Watch:** Monitor Firebase Console → Firestore → Usage during peak windows (`07:00–08:30 IST` and `14:00–15:30 IST`). If daily reads approach 40,000/day, keep pilot ≤ 5 buses or upgrade to Blaze with a budget alert.
- **Instant Rollback:** In Vercel Dashboard → Deployments, click **Promote to Production** on the previous healthy deployment; for Firestore Rules, restore `firestore.rules` from Git and run `npx firebase-tools deploy --only firestore:rules`.

## 4. Security & Breach Escalation
- Follow the 72-hour DPDP / 6-hour CERT-In Data Breach Runbook in [`LEGAL_TEMPLATES.md`](./LEGAL_TEMPLATES.md).
- After initial Super Admin setup, set `DISABLE_SUPER_ADMIN_BOOTSTRAP=true` in Vercel Production env vars to permanently lock `bootstrapSuperAdmin`.
