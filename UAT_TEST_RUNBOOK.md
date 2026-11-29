# Pre-Launch UAT & Security Verification Runbook (TC-01 – TC-06)

Production URL: `https://schoolbus-tracker-six.vercel.app`  
Firebase Project: `transport-service-3041f`

---

## Automated Verification (Run in Terminal First)

```bash
# 1. Unit & business-logic tests (TC-02, TC-03, TC-05, SEC-09)
npm test

# 2. Live Firestore Rules & IDOR check (TC-01 & TC-04)
source .env.local
node scripts/verify-live-security.mjs

# Optional: include Super Admin & Parent IDOR live token checks:
# SUPER_ADMIN_EMAIL=admin@admin.com SUPER_ADMIN_PASS='...' \
# PARENT_EMAIL='parent@sdav.com' PARENT_PASS='...' \
# OTHER_STUDENT_ID='stu-2' OTHER_BUS_ID='bus-2' ASSIGNED_BUS_ID='bus-1' DRIVER_ID='drv-1' \
# node scripts/verify-live-security.mjs
```

---

## Manual End-to-End Sign-Off Checklist

| ID | Test Case | Steps | Expected Result | Status |
|---|---|---|---|---|
| **TC-01** | Auth & Tenant Isolation | 1. Sign in as `admin@sdav.com` at `/sdav`, `/dps`, and `/`.<br>2. Sign in as Super Admin at `/`.<br>3. Run `verify-live-security.mjs` with Super Admin creds. | `/sdav` passes; `/dps` & `/` fail; Super Admin passes on `/` and gets `403 PERMISSION_DENIED` on `tenants/sdav/*`. | [ ] |
| **TC-02** | Bus Capacity & Referential Integrity | 1. Assign students up to `bus.capacity`, then attempt `capacity + 1`.<br>2. Attempt lowering capacity below assigned count.<br>3. Assign Driver A to Bus 2 while on Bus 1.<br>4. Attempt deleting Bus 1 during a running trip. | `capacity + 1` blocked; lowering capacity blocked; Bus 1 cleanly unassigned from Driver A; deleting active bus blocked. | [ ] |
| **TC-03** | Start Trip & Live GPS | 1. Driver accepts one-time Tracking Notice and taps **START DUTY**.<br>2. Stay stationary 60s.<br>3. Turn GPS OFF. | Admin & Parent see **Live GPS** within 5s; 15s heartbeat keeps **Live GPS** steady; turning GPS OFF flips to **GPS Off** within 5s. | [ ] |
| **TC-04** | Server-Side Access Control (IDOR) | Run `verify-live-security.mjs` with Parent A's credentials against Student B, Bus 2, off-duty Bus 1, and `drivers/{id}`. | All 4 return `HTTP 403 PERMISSION_DENIED`. | [ ] |
| **TC-05** | End Trip & Safety Lock | 1. With 1 student still `boarded`, tap **END DUTY**.<br>2. Mark student `dropped`, tick empty-bus walk-through, confirm. | Confirm stays disabled while `boarded > 0`; after confirm, `trip.status == 'ended'`, `gpsActive == false`, Parent immediately loses live bus pin. | [ ] |
| **TC-06** | Device & Poor Network Field Matrix | Run a 45-min trip on Redmi/MIUI, Vivo, Oppo, and Samsung OneUI on throttled 3G/2G with screen lock, incoming call, and 2-min tunnel drop. | Battery drain `<8%` per 1-hr trip; GPS auto-recovers on screen unlock (`visibilitychange`); offline attendance badge shows `Pending Sync` and syncs on reconnect. | [ ] |

---

## TC-06 Field Test Log (Real Android Handsets)

| Device / OS | Network | Screen-Lock Recovery | Incoming Call Recovery | 2-Min Offline Sync | Battery Drain (1 hr) | Pass/Fail |
|---|---|---|---|---|---|---|
| Redmi / MIUI | 3G/2G | | | | % | [ ] |
| Vivo / FuntouchOS | 3G/2G | | | | % | [ ] |
| Oppo / ColorOS | 3G/2G | | | | % | [ ] |
| Samsung / OneUI | 3G/2G | | | | % | [ ] |
