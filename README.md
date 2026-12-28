# Riavâte scheduler

Standalone worker for **push notifications**. Uses the **same MongoDB** as `riavate_backend`.

| Job | Data | When |
| --- | --- | --- |
| Daily routine | `RoutineNotificationSchedule` + `HairQuizSubmission.analysis.weeklyCalendar` + `User.fcmToken` | Morning/evening `nextRunAtUtc` |
| Weekly treatment | `Reminder` + `User` | Legacy weekly MI/treatment slot |

Backend API still owns schedule CRUD (`/api/v1/routine-notifications/schedule`). This service only **reads** schedules and **sends** FCM.

---

## Quick start

```bash
cd /Users/denish/Projects/Riavate/riavate_scheduler
cp env/.env.example env/.env.dev
# Set MONGODB_URI to match riavate_backend (e.g. mongodb://127.0.0.1:27017/riavate_dev)

npm install
npm run ensure-indexes
npm run dev
```

One-shot (no loop):

```bash
npm run run-once
```

### Docker (development only, no HTTP port)

```bash
cp env/.env.example env/.env.dev
# MONGODB_URI must be reachable from the container (not localhost if DB is on the host — use host IP or host.docker.internal)
# config/firebase/service-account.json on the host

docker compose up --build
# or: docker compose up -d --build && docker compose logs -f scheduler
```

Bind-mounts source for `npm run dev`. No `ports:` — only MongoDB and FCM outbound.

---

## Environment

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Same DB as API |
| `TICK_INTERVAL_MS` | Poll interval (default `60000`) |
| `DUE_GRACE_MINUTES` | Only send if `nextRunAtUtc` is within this window in the past (default `20`) — avoids burst if worker was down for days |
| `FCM_ENABLED` | `false` = log + `dry_run` delivery rows, no Firebase call |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Relative to project root; default `config/firebase/service-account.json` |
| `FIREBASE_PROJECT_ID` | Firebase project id (optional if present in JSON) |
| `GOOGLE_APPLICATION_CREDENTIALS` | Same path as above (optional) |
| `PUSH_APP_NAME` | Prefix in notification title |

---

## Send rules (daily routine)

1. Each user’s **morning** and **evening** `HH:mm` in their **timezone** (`RoutineNotificationSchedule`) → `nextRunAtUtc` decides when the worker fires.
2. At fire time, **today’s** steps come from their Hair Check `weeklyCalendar` (same weekday in that timezone).
3. **Title + body** match step type — wash day, scalp mask, serum, micro-infusion, red light, pre-wash oil, supplement, etc. Multiple steps → primary action in the title; others in the body (`notificationCopy.service.js`).
4. User `isActive`, `notifications.treatmentReminders !== false`, has `fcmToken`.
5. **Dedup:** one send per user + period + local `dateLocal` (`NotificationDelivery`).
6. After send/skip/fail, **`nextRunAtUtc`** advances via `nextDailyRunAt` (same as API).

Invalid FCM tokens are cleared on the user document.

---

## Ops

- **Delivery audit:** MongoDB `notificationdeliveries` (sent / skipped / failed / dry_run).
- **Indexes:** `npm run ensure-indexes` after deploy.
- **Backend doc:** `riavate_backend/docs/ROUTINE_NOTIFICATIONS.md` (mobile contract).

---

## Firebase setup

1. Firebase console → Project settings → Service accounts → Generate new private key.
2. Save as **`config/firebase/service-account.json`** (see `config/firebase/README.md`). A committed **`service-account.example.json`** shows the expected shape only.
3. Env (`env/.env.dev`):

   ```env
   FCM_ENABLED=true
   FIREBASE_SERVICE_ACCOUNT_PATH=config/firebase/service-account.json
   FIREBASE_PROJECT_ID=riavate
   GOOGLE_APPLICATION_CREDENTIALS=config/firebase/service-account.json
   ```

4. Mobile app must register `fcmToken` on login (already supported by API).

Android: create notification channel id `routine_reminders` (matches FCM payload).