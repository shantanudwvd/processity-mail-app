## End-to-end testing guide (frontend → backend)

This guide walks through validating the app end-to-end:
- **Frontend UI** (Inbox/Sent/Detail/Compose + filters)
- **Backend API routes** (`/api/mail/*`, `/api/assistant`, `/api/gmail/*`)
- **Assistant UI control** (visible typing + navigation + open latest + reply drafting)
- **Realtime refresh** (Gmail watch → Pub/Sub push → mailbox version bump → UI refresh)

### 0) Prerequisites
- **Two Gmail accounts recommended**:
  - **Account A**: the Gmail account you will sign into the app with
  - **Account B**: a second account (or any mail source) to send new emails to A for realtime sync testing
- Google Cloud project with:
  - Gmail API enabled
  - OAuth client configured (web)
- OpenAI API key (for the assistant)

### 1) Local environment setup
1) Install dependencies:

```bash
npm install
```

2) Create your env file:

```bash
cp .env.example .env.local
```

3) Set required variables in `.env.local`:
- `NEXTAUTH_URL=http://localhost:3000`
- `NEXTAUTH_SECRET=...`
- `GOOGLE_CLIENT_ID=...`
- `GOOGLE_CLIENT_SECRET=...`
- `OPENAI_API_KEY=...`

4) Create the local database and run migrations.
Prisma CLI may not read `.env.local` in some setups; the safest approach is to pass `DATABASE_URL` inline:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public" \
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public" \
npx prisma migrate dev
```

5) Start the dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

### 2) Baseline UI + Mail API tests (no assistant required)

#### 2.1 Sign-in
- Go to `/` and click **Continue with Google**
- Sign in as **Account A**
- You should land on the Mail UI shell

Expected:
- No errors in the UI
- Left sidebar shows your signed-in email

#### 2.2 Inbox list (GET `/api/mail/messages`)
- Confirm **Inbox** loads a list of emails (sender, subject, snippet, date)
- Click **Refresh** in Filters (forces a list refetch)

Expected:
- List updates without a full page reload
- Unread emails show an unread indicator

#### 2.3 UI filters → Gmail query
In the left filters panel:
- **From**: set a sender email/name you know exists (e.g. `sarah@example.com`)
- **Keyword**: set a word in a known email subject/body (e.g. `project`)
- **Unread only**: toggle on/off
- **Date range**: try “Last 7 days”, “Last 30 days”, then “Custom (after/before)”

Expected:
- The message list changes based on filters after a refresh (or automatically shortly after changes)

#### 2.4 Email detail (GET `/api/mail/message`)
- Click any email in the list

Expected:
- Detail view loads with:
  - subject, from, to, date
  - body (plain text preferred, otherwise HTML rendered)

#### 2.5 Compose + send (POST `/api/mail/send`)
- Click **Compose**
- Fill:
  - To: your **Account B** email
  - Subject: “E2E test”
  - Body: “Hello from Processity mail app”
- Click **Send**

Expected:
- You return to the list view
- The email appears in **Sent** (switch to Sent)
- Account B receives the email

### 3) Assistant-driven UI tests (core evaluation)

Open the **Assistant** panel (right side on desktop width).

#### 3.1 Assistant composes (visible typing)
Prompt:
- `Send an email to <account_b_email> with subject "Meeting Tomorrow" and body "Let’s meet at 3pm"`

Expected:
- The app switches to **Compose**
- Fields fill **visibly** (typing animation)
- A banner indicates the assistant prepared the draft (human-in-the-loop)
- You click **Send** manually to confirm

#### 3.2 Assistant search/filter updates the main UI
Prompts:
- `Show me emails from the last 10 days`
- `Show only unread emails from this week`
- `Find the email from Sarah about the project update`

Expected:
- Inbox view is selected
- Filters update and list refreshes
- Results show in the main list (not only as chat text)

#### 3.3 Assistant opens the latest matching email
Prompt:
- `Open the latest email from David`

Expected:
- Assistant resolves “latest” using Gmail search and opens the detail view

#### 3.4 Context-aware reply
While viewing an email in **Detail**, prompt:
- `Reply to this`

Expected:
- Compose opens
- To is set to the sender
- Subject is `Re: <original subject>` (no double “Re:”)
- Draft includes quoted context
- Sending requires you to click **Send**

### 4) Backend verification from the browser (optional, but useful)
Because routes require your authenticated cookies, the easiest way to test them directly is from the browser console:

- Open DevTools → Console:

```js
await fetch("/api/mail/version").then(r => r.json())
```

```js
await fetch("/api/mail/messages?mailbox=inbox").then(r => r.json())
```

```js
await fetch("/api/assistant", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ utterance: "Show me emails from the last 10 days", uiContext: {} }),
}).then(r => r.json())
```

### 5) Realtime refresh (Gmail watch → Pub/Sub push)

#### 5.1 Enable watch from UI
- Click **Enable realtime sync** in the left sidebar

Expected:
- Button changes to “Realtime sync enabled”
- No error toast/banner

If it fails:
- Ensure `.env.local` includes `GCP_PROJECT_ID`, `PUBSUB_TOPIC`
- Ensure the Pub/Sub topic exists and the Gmail API service account has permission to publish

#### 5.2 Run a public tunnel (required for real Pub/Sub push)
Pub/Sub needs a public HTTPS URL to reach your webhook:

```bash
ngrok http 3000
```

Configure your Pub/Sub **push subscription** to:
- `https://<your-ngrok-domain>/api/gmail/push?token=<PUBSUB_VERIFICATION_TOKEN>`

Set in `.env.local`:
- `PUBSUB_VERIFICATION_TOKEN`

#### 5.3 Trigger a new email
- From **Account B**, send an email to **Account A**

Expected:
- Within ~0–3 seconds (poll interval), the Inbox list refreshes automatically

#### 5.4 Simulate Pub/Sub push locally (no GCP required)
You can test the webhook + version bump logic by sending a fake push:

1) Replace `<YOUR_TOKEN>` and `<YOUR_GMAIL>`:

```bash
curl -sS -X POST "http://localhost:3000/api/gmail/push?token=<YOUR_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "data": "eyJlbWFpbEFkZHJlc3MiOiI8WUVSX0dNQUlMPiIsImhpc3RvcnlJZCI6MTIzfQ=="
    }
  }'
```

2) In the browser console, re-check:

```js
await fetch("/api/mail/version").then(r => r.json())
```

Expected:
- `mailboxVersion` increases after the webhook call

### 6) DB inspection (optional)
To verify persistence (NextAuth tables + MailboxState):

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public" \
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/processity?schema=public" \
npx prisma studio
```

Check:
- `User`, `Account`, `Session` tables exist and are populated after sign-in
- `MailboxState` exists for your user and `mailboxVersion` increments after pushes

### 7) Automated checks

```bash
npm run lint
npm test
npm run build
```

Expected:
- Lint passes
- Unit tests pass
- Build completes successfully

