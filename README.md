# Personal Learning Tracker

A simple, dark-themed web app to track your 12-month software engineering learning journey.
Built with HTML, CSS, and vanilla JavaScript. Data is stored in Supabase (cloud PostgreSQL).
Hosted on Netlify. Works on both desktop and mobile.

---

## What you can track

| Section              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| **Dashboard**        | Today's tasks at a glance — total, completed, pending                |
| **Daily Tracker**    | Add/edit/delete daily learning tasks with category, time, and status |
| **DSA Problems**     | Log coding problems from LeetCode, GFG, etc.                         |
| **System Design**    | Track LLD and HLD topics                                             |
| **Backend & AI**     | Track Java, Spring Boot, Cloud, and AI learning                      |
| **Monthly Roadmap**  | 12-month plan — edit goals and mark progress                         |
| **Backup & Restore** | Export all data to JSON; import it back any time                     |

---

## Setup — Step by step

Follow these steps in order. Each step is short and explained clearly.

---

### Step 1 — Create a Supabase project

Supabase is a free cloud database service. You need an account to store your data.

1. Open [https://supabase.com](https://supabase.com) in your browser.
2. Click **Start your project** and sign up for a free account.
3. After signing in, click **New project**.
4. Fill in:
   - **Project name**: anything you like, e.g. `learning-tracker`
   - **Database password**: create a strong password and save it somewhere safe
   - **Region**: choose the one closest to you
5. Click **Create new project**.
6. Wait about 1–2 minutes for the project to be ready.

---

### Step 2 — Run the database schema

This creates all the tables your app needs.

1. In your Supabase project, click **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open the file `schema.sql` from this project folder.
4. Copy the entire contents and paste them into the SQL editor.
5. Click **Run** (or press `Ctrl + Enter`).
6. You should see **"Success. No rows returned"** for each statement.

If you see any errors, check that you copied the entire file, then try again.

---

### Step 3 — Get your Supabase credentials

1. In your Supabase project, click **Project Settings** (gear icon) in the left sidebar.
2. Click **API**.
3. You will see two values you need:
   - **Project URL** — looks like `https://xyzabcdefg.supabase.co`
   - **anon public** key — a long string starting with `eyJ…`
4. Copy both values. You will use them in the next step.

> ⚠️ **Important:** Only use the **anon public** key. Never use the **service_role** key
> in your frontend code. The service_role key bypasses security rules.

---

### Step 4 — Configure the application

1. In this project folder, find the file called `config.example.js`.
2. Make a copy of it and rename the copy to `config.js`.
3. Open `config.js` in a text editor (Notepad, VS Code, etc.).
4. Replace the placeholder values:

```js
const APP_CONFIG = {
  SUPABASE_URL: "https://xyzabcdefg.supabase.co", // ← paste your Project URL
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR..." // ← paste your anon public key
}
```

5. Save the file.

> `config.js` is listed in `.gitignore` so it will **not** be uploaded to GitHub.
> Your credentials stay private.

---

### Step 5 — Run the app locally

You do not need to install anything to run this app locally.

**Option A — Open directly in your browser (simplest):**

1. In your project folder, double-click `index.html`.
2. It will open in your default browser.
3. The app will work, but the service worker (PWA install feature) will not
   activate on a `file://` URL. That is fine for local testing.

**Option B — Use a simple local server (recommended):**

If you have [VS Code](https://code.visualstudio.com) installed:

1. Install the **Live Server** extension (search for it in the Extensions panel).
2. Right-click `index.html` and select **Open with Live Server**.
3. The app opens at `http://127.0.0.1:5500`.

If you have Python installed:

```
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

---

### Step 6 — Create your account

1. Open the app in your browser.
2. Click the **Sign Up** tab.
3. Enter your email address and a password (at least 6 characters).
4. Click **Create Account**.
5. Check your email inbox for a confirmation email from Supabase.
6. Click the confirmation link in the email.
7. Return to the app and log in with the **Log In** tab.

> After your first login, the app automatically seeds your 12-month roadmap.

---

### Step 7 — Upload to GitHub

GitHub stores your code so Netlify can deploy it.

1. If you do not have Git installed, download it from [https://git-scm.com](https://git-scm.com).
2. If you do not have a GitHub account, create one at [https://github.com](https://github.com).
3. Create a new repository on GitHub:
   - Go to [https://github.com/new](https://github.com/new)
   - Name it `learning-tracker` (or anything you like)
   - Set it to **Private** (so your code is not public)
   - Click **Create repository**
4. Open a terminal (Command Prompt on Windows) in your project folder and run:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/learning-tracker.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

> `config.js` is in `.gitignore` so it will **not** be pushed. Your credentials are safe.
> You will add your credentials to Netlify separately in the next step.

---

### Step 8 — Deploy on Netlify

Netlify hosts your app for free and gives you a public URL.

1. Go to [https://app.netlify.com](https://app.netlify.com) and sign up (you can use your GitHub account).
2. Click **Add new site** → **Import an existing project**.
3. Click **GitHub** and authorise Netlify to access your repositories.
4. Find and select your `learning-tracker` repository.
5. Leave the build settings empty (this is a plain HTML project — no build step needed):
   - **Build command**: leave blank
   - **Publish directory**: leave blank (or type `.`)
6. Click **Deploy site**.
7. Netlify will give you a URL like `https://your-site-name.netlify.app`.

**Add your credentials to Netlify (important):**

Because `config.js` is not in your repository, you need to tell Netlify to create it during deployment.

1. In your Netlify site dashboard, go to **Site configuration** → **Build & deploy** → **Environment variables**.
2. Add two environment variables:
   - `SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_ANON_KEY` = your Supabase anon public key

Then create a `netlify.toml` file in your project root:

```toml
[build]
  publish = "."

[[redirects]]
  from = "/*"
  to   = "/index.html"
  status = 200
```

And update your `config.js` generation using a Netlify build plugin or simply:

> **Simpler approach for a personal project:** Since this is only your app,
> you can safely commit `config.js` to a **private** GitHub repository.
> Private repos are not visible to anyone except you.
>
> To do this:
>
> 1. Remove `config.js` from `.gitignore`.
> 2. Run `git add config.js && git commit -m "Add config" && git push`.
> 3. Netlify will pick it up automatically on the next deploy.
>
> This is acceptable because:
>
> - The repo is private.
> - The anon key is designed to be used in frontend code when RLS is enabled.
> - Your Supabase RLS policies ensure no other user can access your data.

---

### Step 9 — Access from your mobile phone

Once deployed to Netlify:

1. Open the Netlify URL (e.g. `https://your-site-name.netlify.app`) on your phone's browser.
2. Log in with your account.
3. All your data will be there — it syncs automatically via Supabase.

**Install as an app on Android:**

1. Open the site in Chrome on your Android phone.
2. Tap the browser menu (three dots in the top right).
3. Tap **Add to Home screen** (or **Install app** if it appears).
4. The app icon will appear on your home screen.

**Install as an app on iPhone (Safari):**

1. Open the site in Safari.
2. Tap the Share button (the box with an arrow pointing up).
3. Tap **Add to Home Screen**.
4. Tap **Add**.

---

## Project file structure

```
tracker/
├── index.html          ← Main HTML file (all pages in one file)
├── style.css           ← All styles (dark theme, responsive layout)
├── app.js              ← All application logic (auth, CRUD, import/export)
├── config.example.js   ← Credentials template — copy this to config.js
├── config.js           ← YOUR credentials — not committed to git (private repo: ok to commit)
├── schema.sql          ← Run this once in Supabase SQL Editor
├── manifest.json       ← PWA manifest (makes app installable)
├── service-worker.js   ← PWA service worker (offline shell, no data caching)
├── netlify.toml        ← Netlify deployment config (publish dir, redirects, security headers)
├── .gitignore          ← Keeps config.js out of git by default
├── icons/
│   ├── README.txt      ← Instructions for creating app icons
│   ├── icon-192.png    ← PWA icon (you create this — see icons/README.txt)
│   └── icon-512.png    ← PWA icon (you create this — see icons/README.txt)
└── README.md           ← This file
```

---

## Keeping your data safe

- **Data lives in Supabase** — not on your device. It is always available after login.
- **Export regularly** — use the Backup & Restore page to download a JSON backup.
- **Row Level Security** is enabled on all tables — only your account can see your data.
- **Never share your `service_role` key** — the app only uses the safe `anon` key.

---

## Updating the app

If you edit any file locally:

```bash
git add .
git commit -m "Describe your change"
git push
```

Netlify detects the push and redeploys automatically within about 30 seconds.

---

## Troubleshooting

| Problem                                | Solution                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| "Missing config.js" error              | Copy `config.example.js` to `config.js` and fill in your credentials                          |
| Login says "Invalid login credentials" | Check your email and password. Make sure you confirmed your email                             |
| Data not saving                        | Check the browser console (F12) for errors. Verify your Supabase URL and anon key are correct |
| App not loading on Netlify             | Make sure `config.js` is present in the deployed files                                        |
| Offline banner appears                 | You are offline. The app will not save changes until you reconnect                            |
| Roadmap is empty                       | Log out and log back in — the roadmap seeds on first login                                    |
| Import fails                           | Make sure you are using a JSON file exported by this app                                      |

---

## Technology choices (for reference)

| Technology        | Why                                                                |
| ----------------- | ------------------------------------------------------------------ |
| Plain HTML/CSS/JS | No build step, easy to understand and modify                       |
| Supabase          | Free PostgreSQL database with built-in auth and Row Level Security |
| Netlify           | Free static hosting with automatic GitHub deploys                  |
| No backend server | Supabase handles everything — simpler and cheaper                  |
| No frameworks     | Less to learn, easier to debug, nothing to update                  |
| Supabase          | Free PostgreSQL database with built-in auth and Row Level Security |
| Netlify           | Free static hosting with automatic GitHub deploys                  |
| No backend server | Supabase handles everything — simpler and cheaper                  |
| No frameworks     | Less to learn, easier to debug, nothing to update                  |
