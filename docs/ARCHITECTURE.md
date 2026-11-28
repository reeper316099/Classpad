# Architecture

Classpad is one Go program: a desktop shell (Wails) that shows the web interface in the operating system's own
web view, with the local API in the same process. There is no cloud component.

```
┌──────── cmd/classpad (Wails) ───────┐      ┌──────────── System web view ────────────┐
│ window, menu, dialogs, single       │      │ React UI (apps/web), embedded in the app │
│ instance, window position           │◀────▶│ fetch → /api/v1 (same origin, no port)   │
│ serves the web view's requests      │ calls│ bridge.js: token, menu, live updates,    │
│ per-launch bearer token             │      │ dialogs; strict CSP, no remote requests  │
└──────────────┬──────────────────────┘      └─────────────────────────────────────────┘
               │ in process: the web view's requests go to the API's handler
       ┌───────▼─────────┐   ┌────────────┐   ┌───────────┐   ┌────────────┐
       │ internal/server │──▶│ jsonstore  │   │  grades   │   │ importers  │
       │ Go, net/http    │   │ files, I/O │   │ pure math │   │ pure parse │
       └───────┬─────────┘   └────────────┘   └───────────┘   └────────────┘
               └── internal/schema (the entity schemas), search, front matter, wiki links (all Go)
```

## Packages

| Package                   | Responsibility                                                                                                                                                                                                                                              | Depends on                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `packages/grades`         | **Frozen** TypeScript original of the Go package (see `FROZEN.md`). Exact-decimal grade and GPA engine with step breakdowns. No I/O.                                                                                                                        | decimal.js                         |
| `packages/jsonstore`      | **Frozen** TypeScript original of the Go package (see `FROZEN.md`). Atomic JSON/text files, validation, migrations, backups, quarantine, watcher, encryption. Knows nothing about Classpad's entities.                                                      | adm-zip, chokidar                  |
| `packages/shared`         | Entity schemas (Zod), enums, ULIDs, SM-2 scheduling, cloze extraction.                                                                                                                                                                                      | zod                                |
| `packages/importers`      | **Frozen** TypeScript original of the Go package (see `FROZEN.md`). Pure functions: Notion/CSV/ICS/Markdown/JSON in → `ImportPreview` drafts out. No file or network access.                                                                                | shared                             |
| `packages/server`         | **Frozen** TypeScript original of `internal/server` (see `FROZEN.md`), kept as the reference the Go server was checked against.                                                                                                                             | all of the above                   |
| `apps/web`                | React 18 + Vite UI, TanStack Query, Zustand for UI preferences.                                                                                                                                                                                             | —                                  |
| `cmd/classpad` (Go)       | The desktop app (Wails 3): window, menu, dialogs and the page bridge; runs the API in process. See [PACKAGING.md](PACKAGING.md).                                                                                                                            | server, web                        |
| `internal/editor` (Go)    | The note editor's core, ported from AppFlowy Editor: block document, Markdown ⇄ blocks, commands, undo. Built to WebAssembly by `cmd/editorwasm` and loaded by `apps/web/src/blockeditor`. See [EDITOR.md](EDITOR.md) and the [Go port](go-port/README.md). | Go standard library                |
| `internal/grades` (Go)    | The grade and GPA engine ported from `packages/grades`, digit for digit (exact decimals, same steps and warnings). Checked against the TypeScript engine on generated cases (`scripts/grades-parity.mjs`). Used by the Go API.                              | Go standard library                |
| `internal/jsonstore` (Go) | The data folder store ported from `packages/jsonstore`: same files byte for byte, same encryption and backups, both ways compatible (checked by `scripts/jsonstore-compat.mjs`). Used by the Go API.                                                        | x/crypto, x/text, fsnotify         |
| `internal/importers` (Go) | The importers ported from `packages/importers` (Notion, CSV, gradebook mappings, .ics, Markdown folders, backups), giving the same previews (checked by `scripts/importers-parity.mjs`). Used by the Go API.                                                | grades, jsonstore, x/text, yaml.v3 |
| `internal/server` (Go)    | The local API the app runs (`cmd/classpad-server`): every route of `packages/server` with the same JSON, plus repositories, search, import/export, folder sync and the app lock. Checked against the TypeScript server by `scripts/api-parity.mjs`.         | all the Go packages above          |

## Ideas that shape the code

- **The disk is the database.** Repositories keep an in-memory map and write through to files. A file
  watcher reloads hand edits (after validating them) and publishes an event over SSE, so the UI refreshes.
- **Every request is authenticated and local.** The API binds to loopback, requires a random bearer
  token created at launch, and rejects unexpected `Host` headers. While the app lock is on, everything
  except lock status/unlock returns `423 LOCKED`.
- **Errors have one shape**: `{ "error": { "code", "message", "requestId" } }`. Logs never contain
  note, journal or grade content.
- **Imports are drafts first.** Importers return previews with an `importRef` per item; committing
  writes a manifest so the whole import can be undone, after a pre-import backup.
- **Explainable numbers.** The grade engine returns steps as data; the UI renders them.
- **No network by design.** The page's Content-Security-Policy allows only the app itself, and the API has no
  network port in the desktop app.

## Extension boundary

Classpad has no plugin system in v1. The supported seams for contributors are:

1. **A CSV format**: write a JSON mapping plugin (no code, see [PLUGINS.md](PLUGINS.md)). This is the supported way for users to extend importing.
2. **An optional module**: add its schema in `internal/schema/entities.go` (what the server checks) and its type in
   `packages/shared/src/modules.ts` (for the interface; `scripts/schema-parity.mjs` checks the two agree), a
   repository line in `internal/server/context.go` and a `crud` line in `internal/server/routes.go`, then a
   definition in `apps/web/src/lib/modules.ts`. The generic table page handles the rest.
3. **An importer**: add a pure parser in `internal/importers` that returns `ImportPreview` drafts, with tests.
4. **A grading mode or GPA scale**: `internal/grades` (schemes and presets) with tests; recorded answers in its
   `testdata` change only on purpose.

Anything that needs network access, accounts or sync is out of scope for v1.

## Diagram

```mermaid
%% Generated by https://gitdiagram.com/reeper316099/classpad
flowchart TD

subgraph group_client["Workspace interface"]
  node_webapp["Web application<br/>[App.tsx]"]
  node_api_client["API client<br/>[api.ts]"]
  node_ui_state["UI preferences<br/>[store.ts]"]
  node_notes_ui["Notes workspace<br/>[Notes.tsx]"]
  node_planner_ui["Planner views<br/>[PlannerViews.tsx]"]
  node_tasks_ui["Task workspace<br/>[TasksView.tsx]"]
  node_grades_ui["Grades workspace"]
end

subgraph group_domain["Student workflows"]
  node_editor["Block editor<br/>[BlockEditor.tsx]"]
  node_grades["Grade engine"]
  node_planner["Planner and study<br/>[planner.go]"]
  node_modules["Optional modules<br/>[modules.ts]"]
end

subgraph group_services["Local API services"]
  node_http_api["Local API<br/>[routes.go]"]
  node_server_app["Server application<br/>[app.ts]"]
  node_import_service["Import service<br/>[importService.ts]"]
  node_export_service["Export service<br/>[exportService.ts]"]
  node_grading_service["Grading service<br/>[grading.ts]"]
  node_plugins["Mapping plugins<br/>[plugins.ts]"]
  node_context["Domain context<br/>[context.ts]"]
end

subgraph group_storage["Data and persistence"]
  node_repo["Entity repositories<br/>[repo.ts]"]
  node_json_store[("File data store<br/>[store.ts]")]
  node_attachments["Attachment service<br/>[attachments.ts]"]
end

subgraph group_integrations["Import and export"]
  node_importers["Import parsers"]
  node_backup_io["Backup formats<br/>[backup.ts]"]
end

node_user(("Student"))

node_user -->|"uses"| node_webapp
node_webapp -.->|"requests data"| node_api_client
node_webapp -->|"initializes"| node_ui_state
node_webapp -->|"routes to"| node_notes_ui
node_webapp -->|"routes to"| node_planner_ui
node_webapp -.->|"routes to"| node_tasks_ui
node_webapp -.->|"routes to"| node_grades_ui
node_notes_ui -.->|"edits with"| node_editor
node_api_client -.->|"calls"| node_http_api
node_http_api -.->|"serves locally"| node_server_app
node_server_app -->|"creates"| node_context
node_server_app -->|"configures"| node_import_service
node_server_app -->|"uses"| node_export_service
node_server_app -->|"lists"| node_plugins
node_context -->|"creates"| node_repo
node_repo -->|"persists"| node_json_store
node_context -->|"provides"| node_grading_service
node_import_service -->|"previews"| node_importers
node_import_service -->|"finds mappings"| node_plugins
node_export_service -->|"formats data"| node_importers
node_grading_service -.->|"calculates"| node_grades
node_import_service -->|"commits entities"| node_repo
node_server_app -->|"configures"| node_attachments
node_attachments -->|"uses"| node_repo
node_planner_ui -.->|"supports"| node_planner
node_grades_ui -.->|"uses"| node_grades
node_modules -.->|"enables"| node_webapp
node_backup_io -.->|"is parsed by"| node_import_service

click node_webapp "https://github.com/reeper316099/classpad/blob/main/apps/web/src/App.tsx"
click node_api_client "https://github.com/reeper316099/classpad/blob/main/apps/web/src/lib/api.ts"
click node_ui_state "https://github.com/reeper316099/classpad/blob/main/apps/web/src/lib/store.ts"
click node_notes_ui "https://github.com/reeper316099/classpad/blob/main/apps/web/src/pages/Notes.tsx"
click node_planner_ui "https://github.com/reeper316099/classpad/blob/main/apps/web/src/components/PlannerViews.tsx"
click node_tasks_ui "https://github.com/reeper316099/classpad/blob/main/apps/web/src/components/TasksView.tsx"
click node_grades_ui "https://github.com/reeper316099/classpad/blob/main/apps/web/src/components/GradesWorkspace.tsx"
click node_editor "https://github.com/reeper316099/classpad/blob/main/apps/web/src/blockeditor/BlockEditor.tsx"
click node_grades "https://github.com/reeper316099/classpad/tree/main/internal/grades"
click node_planner "https://github.com/reeper316099/classpad/blob/main/internal/server/planner.go"
click node_modules "https://github.com/reeper316099/classpad/blob/main/packages/shared/src/modules.ts"
click node_http_api "https://github.com/reeper316099/classpad/blob/main/internal/server/routes.go"
click node_server_app "https://github.com/reeper316099/classpad/blob/main/packages/server/src/app.ts"
click node_import_service "https://github.com/reeper316099/classpad/blob/main/packages/server/src/importService.ts"
click node_export_service "https://github.com/reeper316099/classpad/blob/main/packages/server/src/exportService.ts"
click node_grading_service "https://github.com/reeper316099/classpad/blob/main/packages/server/src/grading.ts"
click node_plugins "https://github.com/reeper316099/classpad/blob/main/packages/server/src/plugins.ts"
click node_context "https://github.com/reeper316099/classpad/blob/main/packages/server/src/context.ts"
click node_repo "https://github.com/reeper316099/classpad/blob/main/packages/server/src/repo.ts"
click node_json_store "https://github.com/reeper316099/classpad/blob/main/packages/jsonstore/src/store.ts"
click node_attachments "https://github.com/reeper316099/classpad/blob/main/packages/server/src/attachments.ts"
click node_importers "https://github.com/reeper316099/classpad/tree/main/packages/importers/src"
click node_backup_io "https://github.com/reeper316099/classpad/blob/main/packages/importers/src/backup.ts"

classDef toneNeutral fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
classDef toneBlue fill:#dbeafe,stroke:#2563eb,stroke-width:1.5px,color:#172554
classDef toneAmber fill:#fef3c7,stroke:#d97706,stroke-width:1.5px,color:#78350f
classDef toneMint fill:#dcfce7,stroke:#16a34a,stroke-width:1.5px,color:#14532d
classDef toneRose fill:#ffe4e6,stroke:#e11d48,stroke-width:1.5px,color:#881337
classDef toneIndigo fill:#e0e7ff,stroke:#4f46e5,stroke-width:1.5px,color:#312e81
classDef toneTeal fill:#ccfbf1,stroke:#0f766e,stroke-width:1.5px,color:#134e4a
class node_webapp,node_api_client,node_ui_state,node_notes_ui,node_planner_ui,node_tasks_ui,node_grades_ui toneBlue
class node_editor,node_grades,node_planner,node_modules toneAmber
class node_http_api,node_server_app,node_import_service,node_export_service,node_grading_service,node_plugins,node_context toneMint
class node_repo,node_json_store,node_attachments toneRose
class node_importers,node_backup_io,node_user toneIndigo
```
