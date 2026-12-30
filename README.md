# Classpad

A calm, fast, open-source student workspace that runs entirely on your machine: classes,
assignments, a serious grade calculator, Markdown notes, and a planner. Local-first, no accounts,
no telemetry, no network calls.

> Status: first public release candidate. Everything below is built and tested; builds are unsigned for now.

![Dashboard with demo data](docs/screenshots/dashboard-light.png)
![Step-by-step grade breakdown (dark theme)](docs/screenshots/grades-dark.png)

_Screenshots use the built-in demo data. Regenerate with `node scripts/screenshots.mjs`._

## What's in it

- **Grades you can trust**: exact-decimal engine, three grading modes, step-by-step "how was this calculated", what-if, "what do I need?", GPA planner. See [docs/GRADING.md](docs/GRADING.md).
- **Notes** as real Markdown files, written in one live view like Notion: type `/` for blocks, drag to reorder, toggles, code, equations and tables. Plus wiki links, backlinks, templates and a PDF viewer. See [docs/EDITOR.md](docs/EDITOR.md).
- **Planner**: timetable, calendar, tasks, workload heatmap, study timer and stats.
- **Canvas grades**: save a course's Grades page from your browser and import it: scores, due dates, category weights and drop rules, with a preview and undo. See [docs/CANVAS_IMPORT.md](docs/CANVAS_IMPORT.md).
- **Import** from a Notion export, CSV, ICS, Markdown or a JSON backup, with preview and undo. See [docs/NOTION_IMPORT.md](docs/NOTION_IMPORT.md).
- **Optional modules** (off by default except Reading): journal, contacts, activities, jobs & internships, admissions, budget, flashcards with spaced repetition.
- **Bring your data in and out**: gradebook CSV import, declarative [plugins](docs/PLUGINS.md) for other layouts, and a one-way export folder for your other apps.
- **Study guides**: add PDFs and single-file HTML guides to a class, and see how much space each class uses.
- **Privacy**: no network, no telemetry, no accounts. Optional app lock and encryption at rest ([SECURITY.md](SECURITY.md)). A small problem log stays in your data folder and is never sent anywhere; **About Classpad** shows where.

More: [design](docs/DESIGN.md) · [architecture](docs/ARCHITECTURE.md) · [data format](docs/DATA_FORMAT.md) · [good first issues](docs/GOOD_FIRST_ISSUES.md) · [changelog](CHANGELOG.md)

## Develop

Needs Node 22+ and Go 1.26+. The app is Go ([how it got there](docs/go-port/README.md)); Node.js builds the
interface. On Linux the desktop app also needs GTK 4 and WebKitGTK 6.0 (`libgtk-4-dev libwebkitgtk-6.0-dev`).

```bash
npm install
npm test
npm run typecheck
npm run lint
go test ./cmd/... ./internal/...
```

## Run it

```bash
npm run dev       # API + web UI in your browser (http://127.0.0.1:5173)
npm run dev:stop  # stop leftover dev servers if a port is busy
npm run desktop   # build and open the desktop app
npm run e2e       # end-to-end tests (WebKit and Chromium)
```

See `docs/PACKAGING.md` for installers and releases.

## Layout

- `cmd/classpad` – the desktop app (Wails) · `apps/web` – the interface (React)
- `internal/server`, `cmd/classpad-server` – the local API
- `internal/grades` – exact-decimal grade and GPA engine · `internal/jsonstore` – the data folder store
- `internal/importers` – Notion/CSV/ICS/Markdown importers · `internal/editor` – the note editor's core
- `packages/shared` – entity types for the interface
- `packages/grades`, `jsonstore`, `importers`, `server` – the frozen TypeScript originals (see `FROZEN.md`)
- `fixtures/synthetic` – generated fake data (public)

Your own data never belongs in this repo: `private-fixtures/` is gitignored and a guard
(`npm run guard`) blocks private exports from being committed.

Licensed under MIT.
