# MyDeck

Your personal workspace: projects, tasks, learning, apps and quick notes in one place, on any device, with one login.

- **Front end:** React (Vite + TypeScript) in `frontend/`
- **Back end:** Django REST API + PostgreSQL in `backend/`

## What's inside

- **Overview** and **Home**: everything at a glance, today's tasks, active projects, this week's chart, pinned apps.
- **Inbox**: quick capture from anywhere (+ Capture or Alt+N): notes, links, ideas, tasks, files, screenshots, voice notes.
- **Apps & sites**: your websites and laptop software in folders, most-used first.
- **Projects**: status, progress, tech, links, milestones and a timer.
- **Tasks**: board, list and calendar, with deadlines, reminders and repeating tasks.
- **Learning**: words, concepts, notes, videos, articles, screenshots, documents and code, with tags, topics and flashcards.
- **Activity**: tasks done, focus time, learning streak and most-opened apps over 7, 30 or 90 days, with a CSV export.
- **Search** (Ctrl K): titles, notes, tags and the text inside PDFs and Word files.
- **Settings**: look, account, install on your phone, reminders, and one-click **backup and restore**.

Files can be up to 20 MB each. MyDeck never stores passwords for other apps. See `docs/android-app.md` for the phone app.

## Run it on your computer

You need Python 3.13 and Node 24. Open two terminals, both starting in the MyDeck folder.

**Terminal 1, the API** (first time only: make the virtual environment, install, copy settings, create the database):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
copy .env.example .env
.venv\Scripts\python manage.py migrate
```

Then, every time:

```powershell
cd backend; .venv\Scripts\python manage.py runserver 127.0.0.1:8010
```

**Terminal 2, the app** (first time: `npm install`):

```powershell
cd frontend; npm run dev
```

Open http://localhost:5173 and create your account.

Locally the API uses a small SQLite file instead of PostgreSQL. That is only allowed while `DEBUG=true`; online, MyDeck refuses to start without a real PostgreSQL database, so your data can't silently vanish.

The API uses port 8010 because 8000 is often taken. To use another port, start the API on it and set `MYDECK_API=http://127.0.0.1:<port>` before `npm run dev`.

## Run the tests

```powershell
cd backend; .venv\Scripts\pytest
```

```powershell
cd frontend; npm test
```

## How the pieces fit

The browser only ever talks to one address. Requests for `/api`, `/_allauth` (login), `/accounts` (Google/GitHub return here), `/admin` and `/static` are passed through to Django; everything else is the React app. Locally Vite does this; online, Netlify does it (`frontend/scripts/write-redirects.mjs`); on the home server, nginx will. One address means login uses ordinary secure cookies.

Free servers sleep when unused. When the API is asleep, the app shows "Waking up MyDeck…" and keeps trying for up to 90 seconds.

## Settings (environment variables)

| Name | What it is | Example |
| --- | --- | --- |
| `DEBUG` | `true` only on your computer | `false` |
| `SECRET_KEY` | Long random string, keep it secret | (generate one) |
| `DATABASE_URL` | PostgreSQL address (required online) | `postgres://user:pass@host:5432/mydeck` |
| `ALLOWED_HOSTS` | The API's own host name(s) | `mydeck-api.example.com` |
| `FRONTEND_URL` | Where the app lives | `https://mydeck.netlify.app` |
| `CSRF_TRUSTED_ORIGINS` | Usually the same as `FRONTEND_URL` | `https://mydeck.netlify.app` |
| `SIGNUP_OPEN` | Let new people sign up | `true` now, `false` after you join |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google login (button hidden if empty) | |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub login (button hidden if empty) | |
| `MYDECK_API_ORIGIN` | Netlify only: the API's https address | `https://mydeck-api.example.com` |
| `FILE_STORAGE_BUCKET` (and `_ENDPOINT`, `_REGION`, `_ACCESS_KEY`, `_SECRET_KEY`) | Where uploads go online (any S3-compatible storage). Empty = the server's disk | `mydeck-files` |

## Use your own copy

Anyone can run a private MyDeck of their own from this code. Your copy has its own database and file storage, so the person who wrote the code cannot see anything you save.

1. Fork or download this repository.
2. To try it on your computer, follow "Run it on your computer" above.
3. To use it on your phone too, follow "Going online (free)" below with your own accounts.

Each account only ever sees its own things. If several people share one copy, know that whoever hosts it controls the server and database, so they could technically read what is stored there. Set `SIGNUP_OPEN=false` if you don't want new people to register on your copy.

## Going online (free)

Use this for your own copy, so your phone and laptop reach the same MyDeck. You need a GitHub account and three free accounts. Don't add a bank card to any of them.

| Service | What it does for MyDeck |
| --- | --- |
| [Supabase](https://supabase.com) | Keeps your data and uploaded files |
| [Render](https://render.com) | Runs the server |
| [Netlify](https://netlify.com) | Shows the website |

**1. Get the code.** On this repository's GitHub page, press **Fork**.

**2. Supabase: data and files**
1. Make a new project. Press **Generate** for the database password and save it.
2. Press **Connect**, choose **Session pooler**, and copy the address. Put your password in it and add `?sslmode=require` at the end. This is your `DATABASE_URL`.
3. Under **Storage**, make a bucket called `mydeck-files`. Leave **Public** switched off.
4. In the Storage settings, open the **S3** section. Note the endpoint and region, and make a new access key. Copy both parts of the key.

**3. Render: the server**
1. Choose **New**, then **Blueprint**, and pick your forked repository. Render reads `render.yaml`.
2. Fill in the boxes it shows: `DATABASE_URL`, the five `FILE_STORAGE_*` values from step 2, and `SIGNUP_OPEN` = `true`. For `FRONTEND_URL`, type `https://example.com` for now.
3. When it has started, copy its address (it ends in `.onrender.com`).

**4. Netlify: the website**
1. Import your forked repository. Netlify reads `netlify.toml`.
2. Add an environment variable `MYDECK_API_ORIGIN` with your Render address, then deploy.
3. Copy the website's address.

**5. Finish**
1. In Render, change `FRONTEND_URL` to your website's address.
2. Open the website and create your account.
3. In Render, change `SIGNUP_OPEN` to `false`, so nobody else can register on your copy.

**Good to know**
- The free server sleeps after 15 minutes without use. The next visit takes about a minute.
- Supabase pauses a free project after about a week without use. Restart it from its dashboard.
- "Forgot password" needs an email service, which isn't set up by these steps.
- Google and GitHub login are optional. Set `GOOGLE_CLIENT_ID`/`_SECRET` or `GITHUB_CLIENT_ID`/`_SECRET` in Render. The return address is `https://<your-website>/accounts/google/login/callback/` (or `github`).
- For the Android app, follow `docs/android-app.md`.

## Home server later

`docker-compose.yml` runs the API and PostgreSQL together: put `POSTGRES_PASSWORD`, `SECRET_KEY` and the other settings in a `.env` file next to it, then `docker compose up -d --build`.
