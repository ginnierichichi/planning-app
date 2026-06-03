# Planning Tracker – Setup Guide

## Project structure
```
planning-app/
├── backend/    ← Node.js + Express (scraper + push notifications)
└── mobile/     ← React Native + Expo (iOS app)
```

---

## 1. Backend

### Run locally
```bash
cd backend
cp .env.example .env      # already done
npm run dev               # starts on http://localhost:3001
```

### Deploy to Railway (free tier – recommended for always-on polling)
1. Go to https://railway.app → New Project → Deploy from GitHub
2. Point it at the `backend/` folder
3. Set env var: `PORT=3001`, `POLL_INTERVAL_MINUTES=5`
4. Copy the public URL (e.g. `https://planning-tracker-backend.up.railway.app`)

---

## 2. Mobile App

### First-time setup
```bash
cd mobile
npm install
```

### Run on your iPhone
1. Install **Expo Go** from the App Store on your iPhone
2. Make sure your phone and Mac are on the same Wi-Fi
3. Run: `npm start`
4. Scan the QR code with your iPhone camera

### Connect to your backend
- Open the app → **Settings** tab
- Enter your backend URL (e.g. `http://192.168.1.x:3001` for local, or your Railway URL)
- Tap **Test Connection** → should show "Connected"
- Tap **Register for Notifications** to enable push alerts

---

## 3. Push Notifications (production)

To receive notifications when the app is closed, you need:
1. A deployed backend (Railway/Render – free tier works)
2. Build a standalone app via EAS (not just Expo Go):
   ```bash
   npm install -g eas-cli
   eas login
   eas build --platform ios --profile preview
   ```
   This creates a .ipa you install via TestFlight or direct install.

3. In `mobile/services/notifications.ts`, replace `'your-eas-project-id-here'`
   with your real EAS project ID (shown after running `eas build`).

---

## What gets tracked

The app pre-loads **26/000075/PIP** (Corner Farm, Heather).
Add more applications from the **+** button on the Search screen — paste:
- A NW Leics planning portal URL, e.g.:
  `https://plans.nwleics.gov.uk/public-access/applicationDetails.do?activeTab=details&keyVal=XXXX`
- Or just the reference number, e.g.: `26/000076/PIP`

## Polling schedule

The backend polls every **5 minutes** (configurable via `POLL_INTERVAL_MINUTES` env var).
When something changes (status, new document, timeline milestone), it fires a
push notification to your phone.
