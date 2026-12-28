# Firebase Admin (FCM)

1. Firebase console → **Project settings** → **Service accounts** → **Generate new private key**.
2. Save the download as **`service-account.json`** in this folder (same level as this README).
3. Set in `env/.env.dev`:
   - `FIREBASE_SERVICE_ACCOUNT_PATH=config/firebase/service-account.json`
   - `FIREBASE_PROJECT_ID=<project_id from JSON>`
   - `GOOGLE_APPLICATION_CREDENTIALS=config/firebase/service-account.json` (optional; some tools use this)
4. Turn on pushes: `FCM_ENABLED=true`

**`service-account.json` is gitignored.** Commit only `service-account.example.json` as a shape reference.

Never commit real keys. If a key was ever pushed to git, rotate it in Firebase and update this file.