## Processity Hiring Task — AI‑Powered Mail Web App (Gmail + OpenAI)

Build a mail client where an AI assistant **controls the UI** (compose, search/filter, navigation, open email, reply) and new mail **syncs in real time** via Gmail push notifications.

### Tech stack
- **Next.js (App Router)**
- **Auth.js / NextAuth** for Google OAuth
- **Gmail API** for read/send + Gmail push via `users.watch`
- **Google Pub/Sub push** → `POST /api/gmail/push` webhook
- **OpenAI** for action-generating assistant
- **Prisma** (SQLite in dev) for auth persistence + mailbox versioning

### Live demo
- **URL**: [processity-mail-app-git-main-shantanudwvds-projects.vercel.app](https://processity-mail-app-git-main-shantanudwvds-projects.vercel.app)

### Quick start (local)
1) Install deps

```bash
npm install
```

2) Create `.env.local`

```bash
cp .env.example .env.local
```

3) Google OAuth + Gmail API
- In Google Cloud Console:
  - Enable **Gmail API**
  - Create OAuth Client (Web application)
  - Add authorized redirect URI:
    - `http://localhost:3000/api/auth/callback/google`
- Put `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env.local`

4) Database (Prisma)
- For local dev, use Postgres and set:
  - `DATABASE_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public"`
  - `DIRECT_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public"`
- Run migrations:

```bash
npx prisma migrate dev
```

5) OpenAI
- Set `OPENAI_API_KEY` in `.env.local`

6) Run

```bash
npm run dev
```

Open `http://localhost:3000`.

### Deploy (Vercel + Vercel Postgres)
1) Create a Vercel Postgres database (Vercel Dashboard → **Storage** → **Postgres**) and connect it to this project.

2) Set these Vercel env vars (copy values from the Postgres integration vars):
- `DATABASE_URL` = `POSTGRES_PRISMA_URL`
- `DIRECT_URL` = `POSTGRES_URL_NON_POOLING`

3) Deploy. Vercel will run `prisma migrate deploy` automatically via the `vercel-build` script.

### Tests

```bash
npm test
```

### End-to-end testing
See [`TESTING.md`](./TESTING.md) for a full frontend→backend test walkthrough (assistant + Gmail + realtime push).

### Theme (light / dark)
- Toggle the theme using the sun/moon button in the UI.
- Preference is saved in `localStorage` (`processity-theme`) and applied before hydration.

### Real-time mail sync (Gmail push via Pub/Sub)
This app uses Gmail push notifications:
- The app calls Gmail `users.watch` with a Pub/Sub topic
- Pub/Sub push delivers notifications to `POST /api/gmail/push`
- The backend bumps a per-user `mailboxVersion`
- The UI polls `/api/mail/version` and refetches message lists when it changes

Local dev requires a public HTTPS callback URL.

1) Start an HTTPS tunnel (example using ngrok)

```bash
ngrok http 3000
```

2) Create a Pub/Sub topic (example topic name: `gmail-push`) in your GCP project

3) Create a Pub/Sub **push subscription**
- Push endpoint:
  - `https://<your-ngrok-domain>/api/gmail/push?token=<PUBSUB_VERIFICATION_TOKEN>`

4) Set these in `.env.local`
- `GCP_PROJECT_ID`
- `PUBSUB_TOPIC` (topic name only)
- `PUBSUB_VERIFICATION_TOKEN`

5) In the app UI, enable / refresh the Gmail watch

### Demo script (what to record)
- **Compose by assistant**
  - "Send an email to <you> with subject 'Meeting Tomorrow' and body 'Let’s meet at 3pm'"
  - Verify: compose view opens and fields fill **visibly**
- **Search/filter**
  - "Show me emails from the last 10 days"
  - "Show only unread emails from this week"
  - Verify: the main list updates (not just chat text)
- **Navigate/open**
  - "Open the latest email from <sender>"
  - Verify: email detail opens
- **Context awareness**
  - While viewing an email: "Reply to this"
  - Verify: reply compose is prefilled
- **Real-time sync**
  - Send yourself an email from another account/device
  - Verify: inbox updates without manual refresh

### Architecture notes (trade-offs)
- **Gmail query language** is used as the filter/search engine (fast and expressive)
- The assistant returns a **typed list of UI actions** (validated server-side) instead of freeform UI mutations
- Realtime is implemented as **provider push → version bump → client refetch** (serverless-friendly; avoids websockets)

### What I’d improve with more time
- Incremental sync using Gmail `history.list` to avoid refetching on every push
- Thread/conversation view polish (better MIME handling, attachments, and quoting)
- Full test coverage (assistant action planner, query builder, parsing edge cases)
- Production-grade push verification (OIDC push tokens, signature checks, and replay protection)

### Screenshots / video
- (Add screenshots or a short screen recording here once implemented)
