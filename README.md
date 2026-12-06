# Faculty_AdmeinPanel

Angular 20 Admin Panel frontend for the **Faculty** (`edu-platform-frontend`) and **WARP_Project** (ASP.NET Core 9 + PostgreSQL) full-stack academic platform.

> **Important:** This is a standalone frontend-only admin workspace. No files inside the main **Faculty** or **WARP_Project** projects were modified.

## Features

- **Overview Dashboard (`/overview`)** — Live KPI cards, course load & student group breakdowns, recent lecture notes, and live HTTP activity feed.
- **Teachers Management (`/teachers`)** — List, search (`GET /Teachers/search/{target}`), inspect profiles/notes, export CSV, create (`POST /Teachers`), edit (`PUT /Teachers/{id}`), and delete (`DELETE /Teachers/{id}`).
- **Students Management (`/students`)** — Filter by `Student_Group_Id`, search (`GET /Students/search/{target}`), bulk select & delete, inspect enrolled courses, export CSV, create (`POST /Students`), edit (`PUT /Students/{id}`), and delete (`DELETE /Students/{id}`).
- **Subjects & Rosters (`/subjects`)** — Manage academic courses, assign lead/co-instructors, and edit enrolled student rosters (syncs via `/Subjects` when available or operates locally while `SubjectController` is pending in `WARP_Project`).
- **Lecture Notes & Moderation (`/notes`)** — Filter by date (`GET /Notes/by-date/{date}`), subject, or keyword; publish notes (`POST /Notes`); delete notes (`DELETE /Notes/{id}`); inspect code snippets and view synced student comments (`GET /Comments`).
- **Reports & PDF Export** — Sync live report metrics (`GET /Reports/summary`) and download the QuestPDF report (`GET /api/Reports/faculty-pdf`) directly from the sidebar.
- **WARP_Project API Diagnostics (`/diagnostics`)** — Live endpoint probe matrix, interactive HTTP request console (`/api/*`), session request audit log, and `Auto` vs `Force Demo Mode` toggle.

## Proxy & Integration with WARP_Project

`proxy.conf.json` rewrites `/api/*` requests from the Angular dev server (`http://localhost:4200`) to `WARP_Project` (`http://localhost:5057`):

```json
{
  "/api": {
    "target": "http://localhost:5057",
    "secure": false,
    "changeOrigin": true,
    "pathRewrite": {
      "^/api": ""
    }
  }
}
```

When `WARP_Project` is offline, the panel automatically falls back to **Demo Mode** seeded with the **Faculty** dataset so every screen and action remains testable.

## Commands

```bash
# Start Angular dev server with /api proxy on http://localhost:4200
npm start

# Production build
npm run build

# Unit tests
npm test
```
