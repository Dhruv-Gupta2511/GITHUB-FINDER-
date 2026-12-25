# GitHub Finder

A minimal full-stack GitHub profile explorer built with React, Vite, Tailwind CSS, DaisyUI, Node.js, and Express. Search real GitHub profiles, browse up to 100 public repositories with filtering and sorting, and customize your workspace with four themes across light and dark modes.

## Features

- **Real GitHub REST API integration**: Fetch live user profiles and up to 100 public repositories via Express.
- **Profile dashboard**: Avatar (with graceful fallback), username, display name, bio, location, company, followers, following, public repository count, join date, and direct GitHub link.
- **Repository explorer**: Search by name, filter by language, sort by stars or recently updated, with responsive grid cards.
- **Refined UI & interactions**: Obsidian Black × Champagne Gold default theme, subtle cursor ambient glow (disabled on touch devices), gentle 3D hover tilt on repository cards, and `prefers-reduced-motion` support.
- **Themes & display modes**: Four palettes (`Champagne Gold`, `Emerald`, `Sapphire`, `Platinum`), each working in both Dark and Light modes, with an always-accessible navbar toggle and `localStorage` persistence.
- **Optional MongoDB search history**: Saves searched usernames and timestamps, displays recent searches, and lets you clear history from Settings.
- **Optional Upstash Redis caching**: Caches profile and repository responses with a configurable TTL to reduce GitHub API calls.

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, DaisyUI, Lucide React
- **Backend**: Node.js (ES Modules), Express, CORS
- **Optional Services**: MongoDB (`mongodb` official driver), Upstash Redis (`@upstash/redis`)
- **External API**: GitHub REST API

## Folder Structure

```text
github-finder/
  frontend/
    index.html
    package.json
    src/
      main.jsx
      App.jsx
      config.js
      style.css
      components/
        CursorGlow.jsx
        Navbar.jsx
        ProfileCard.jsx
        RepoCard.jsx
        SettingsDrawer.jsx
      hooks/
        useMotionPreference.js
      utils/
        format.js
  backend/
    package.json
    config.js
    server.js
    routes/
      github.js
    services/
      github.js
      mongo.js
      redis.js
  render.yaml
  .gitignore
  README.md
```

## Installation

Install dependencies separately for backend and frontend:

```bash
cd backend
npm install

cd ../frontend
npm install
```

## Running Locally

Start the backend server (default port `5000`):

```bash
cd backend
npm start
```

In a second terminal, start the frontend dev server (default port `5173`):

```bash
cd frontend
npm run dev
```

To create a production build of the frontend:

```bash
cd frontend
npm run build
```

## Environment Variables

Configure these in your operating system or hosting platform (do not commit credentials):

### Backend

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Port for the Express server |
| `CORS_ORIGIN` | No | Localhost dev ports | Comma-separated allowed frontend origin(s) |
| `GITHUB_TOKEN` | No | — | Optional GitHub personal access token for higher rate limits |
| `MONGODB_URI` | No | — | MongoDB connection string for search history |
| `MONGODB_DB` | No | `github_finder` | MongoDB database name |
| `UPSTASH_REDIS_REST_URL` | No | — | Upstash Redis REST URL for caching |
| `UPSTASH_REDIS_REST_TOKEN` | No | — | Upstash Redis REST token for caching |
| `CACHE_TTL_SECONDS` | No | `600` | Cache expiration duration in seconds |

### Frontend

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://localhost:5000/api` | Base URL for the Express API |

## Optional Service Setup

### MongoDB

1. Create a local MongoDB instance or a free cluster on MongoDB Atlas.
2. Copy the connection string and set `MONGODB_URI` in your environment before starting the backend.
3. Only normalized usernames and timestamps are stored in the `search_history` collection. If `MONGODB_URI` is not set, the app runs normally without history.

### Upstash Redis

1. Create a free Redis database at Upstash.
2. Copy the REST URL and REST Token from the database dashboard.
3. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` before starting the backend.
4. If omitted, the backend safely skips caching and queries the GitHub API directly.

## API Endpoints

- `GET /api/health` — Server status and optional service availability.
- `GET /api/github/:username` — Fetch profile and up to 100 public repositories.
- `GET /api/history` — Retrieve recent search history (if MongoDB is connected).
- `DELETE /api/history` — Clear search history (if MongoDB is connected).

## Deploying on Render

This repository includes a `render.yaml` Blueprint for deploying both services on Render:

1. Push this repository to GitHub or GitLab (`.gitignore` excludes `node_modules/` and `dist/`).
2. In the Render dashboard, choose **New → Blueprint** and select this repository.
3. During setup (or in each service's **Environment** tab), fill in:
   - **`github-finder-api` (Web Service)**:
     - `CORS_ORIGIN`: your deployed frontend URL (e.g. `https://github-finder-web.onrender.com`, without trailing slash).
     - Optional: `GITHUB_TOKEN`, `MONGODB_URI`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
   - **`github-finder-web` (Static Site)**:
     - `VITE_API_BASE_URL`: your deployed backend URL ending in `/api` (e.g. `https://github-finder-api.onrender.com/api`).
4. After setting `VITE_API_BASE_URL` on `github-finder-web`, trigger a **Manual Deploy → Clear build cache & deploy** so Vite embeds the production API URL into the bundle.

> **Note:** On Render's free plan, the backend Web Service spins down after inactivity, so the first request after idle may take ~30–60 seconds to wake up.

## GitHub API Notes

Unauthenticated GitHub REST API requests are limited to **60 requests per hour per IP**. Setting `GITHUB_TOKEN` on the backend increases the limit to 5,000 requests per hour, and configuring Upstash Redis reduces repeated calls for recently searched usernames.
