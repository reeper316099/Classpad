# Changelog

## 1.8.0 (2026-12-30)

### Added

- **Canvas grade import.** Save a course's Grades page as HTML and import it under Import & export.
  The preview shows what will be added or changed and how the class grade moves; re-importing
  updates scores without duplicating, nothing is deleted, and the import can be undone. The steps
  for saving the page are on the screen and in `docs/CANVAS_IMPORT.md`.

### Security

- Updated dependencies with newly published advisories (PapaParse, parse5, es-toolkit, semver).

## 1.7.0 (2026-12-12)

### A new app shell

- **Grouped sidebar.** Daily screens first (Dashboard, Assignments, Planner, Notes), then **Courses** (Classes, Grades, GPA, Study), then a **Library** group for the optional modules that you can close. The sidebar can collapse to icons, and that choice is remembered.
- **Term card.** The semester picker moved from the top bar to the top of the sidebar and shows the term's dates.
- **A calmer top bar.** A breadcrumb, one search, a **New** menu (assignment, task, note, class, semester) and a **View options** menu for theme, density and hiding grades. Settings and the command palette still have all of these.
- Nothing about your data, shortcuts or the native menus changed.
- **Dashboard.** Upcoming deadlines now lead, with the next one shown large. Today and Study this week sit beside it, then GPA and grades. Same information as before, in a clearer order.
- **Assignments.** The status filter is a row of chips. In a wide window, clicking an assignment's title opens a side panel with its details, with Edit and Delete (Delete still offers Undo). In a narrower window the title opens the editor as before.
- **Settings.** A list of sections on the left (in wide windows) jumps straight to Appearance, Modules, Privacy, Calendar, Reminders, Pomodoro, Grading schemes, Your data or About. All the settings are the same.
- **Import & export.** The same section list on the left jumps between Import, Export, Export to a folder and Past imports.
- **Grades.** Your classes are chips at the top instead of a dropdown.

## 1.6.0 (2026-12-11)

This release also includes the redesign from the unpublished 1.5.0 draft ("A new look", below).

### Polish and reliability

A pass over the whole app for consistency, wording and what happens when things go wrong. The checks and the list of every finding are in [docs/POLISH-LEDGER.md](docs/POLISH-LEDGER.md).

- **Confirmations are inside the app.** All seven system pop-ups are replaced by a dialog that names the thing and what will happen, with a button that repeats the verb. Dangerous ones are red and start on Cancel.
- **Undo for study sessions**, like tasks and assignments. Undo puts the content back; the restored item gets a new id and creation time.
- **A calm crash screen.** If a screen fails to draw you get "Try again", "Go to the dashboard" and "Copy details" instead of a blank window. The rest of the app keeps working.
- **A local problem log** in your data folder (`logs/classpad.log`, three files of up to 512 KB). It is never sent anywhere and never holds what you wrote.
- **About Classpad:** version, license, bundled fonts and math library, links, and where the log is. Under Help on Windows and Linux, in the app menu on macOS, and in Settings.
- **Reset to defaults** for Appearance, Calendar and time, Reminders and Pomodoro, with Undo. It never touches your data.
- **Math in note tables** is drawn as math until you click into the cell.
- **Plain-words errors.** Failed saves and loads say what happened and what to do, not "Failed to fetch". A failed quick-add keeps what you typed.
- **Consistent wording and dates.** Delete is for data that is destroyed, Remove for taking something out of a place. "New" opens a dialog, "Add" puts something into something. One date format everywhere. "GPA level: AP", not "Ap".
- **Calmer screens.** Welcome suggests one first step. Import and export buttons are grouped by purpose. No "People 0" card above an empty contacts list. Top-bar controls line up.
- **Long names no longer break layouts** (semester pickers, titles, table cells).
- **You are told when Classpad repairs your data.** If a data file is damaged (a crash while saving, a bad sync, a bad hand edit), Classpad already restored it from a backup or set it aside. Now a banner says which file, what happened, that changes after the backup are not in it, and where the damaged copy is kept. It stays until you dismiss it. The log records that a repair happened, never the file's name.
- **Tested:** every screen opens empty without errors, at 200% zoom, with very long names, and when a request fails. Any console error in the keyboard walkthrough now fails the test.
- **Fixed:** the licenses file left out KaTeX (the math library).

### A more professional look

A second pass on the visual design. Nothing about how Classpad works changed. Details are in [docs/DESIGN.md](docs/DESIGN.md).

- **Neutral palette:** the purple-tinted backgrounds are now cool gray, in light and dark, so content and class colors stand out.
- **Calmer controls:** the main button is a solid accent with a crisp edge instead of a glowing gradient (the gradient stays on the logo); buttons and cards use soft borders; fields keep a firm border and gain a focus ring; badges are small rounded tags.
- **Cleaner screens:** lighter table headers, a quieter sidebar highlight, tighter headings, and a dashboard laid out in two columns without gaps under short cards.

### Study guides and class storage

- **Study guides:** every class has a new Study guides tab for PDFs and single-file HTML guides. Add several at once, view them in the app, download or remove them. PDFs open in the built-in viewer. HTML guides show as static pages (their scripts and anything fetched from the web are blocked); download one to use it fully in your browser. Files are checked, so a renamed document is refused.
- **Class settings:** a new Settings tab on each class shows how much space the class uses (syllabus, study guides, assignment files, files in notes, note text) and lists its files, largest first. A file also used by another class is marked "shared" and counted in full for each.
- Deleting a class now also deletes its study guides, unless something else still uses the same file.
- `go run ./scripts/install-mac` builds the app and installs it as `/Applications/Classpad.app`, then removes its build files.

### A new look

A visual refresh of the whole interface. Nothing about how Classpad works changed: same data, same shortcuts, same screens. Details and the checks behind it are in [docs/DESIGN.md](docs/DESIGN.md).

- **A calmer, clearer design ("Aurora"):** the indigo-to-pink gradient and sparkle logo stay, but the gradient now marks only the logo and the main button on a screen. Inter (with a display cut for headings) and JetBrains Mono ship inside the app ([licenses](THIRD-PARTY-LICENSES.md)); nothing is loaded from the internet.
- **Assignments are a list, not a form:** each row is one line (about 11 rows fit where 6 did), and the score and status controls stay quiet until you point at them.
- **Easier to hit and read:** every button, link and field is at least 24 px tall (edit and delete in tables were 17 px); text and controls meet WCAG AA contrast in light and dark and with all eight accent colors; the keyboard focus ring is always visible; finished items are struck through instead of faded.
- **Small touches:** sections fade in, progress bars fill, checkboxes tick, the logo turns when you point at it. Everything stops if your system asks for reduced motion.
- **Fixes along the way:** the dashboard's "This week is heavy" banner had no accessible name for screen readers; the Study table's delete button was cut off; chart legends were hard to read; the Grades header chip stretched across the whole card.
- **Tested:** new checks for contrast, keyboard use, click-target size, window sizes down to 640 px (200% zoom) and motion rules. Windows and Linux appearance has not been tested yet.

## 1.4.0 and earlier

### Classpad is now one Go program

- The desktop app no longer bundles Electron (a copy of Chromium and Node.js). It is a single Go program that shows the interface in your system's own web view: WebKit on macOS, WebView2 on Windows, WebKitGTK on Linux.
- **Smaller and faster:** the macOS download is 23.7 MB instead of 231.7 MB. The app's server starts in about 35 ms instead of about 350 ms and uses about 22 MB of memory instead of about 143 MB, and it answers about as fast or faster on every page measured.
- **Safer:** the server now runs inside the app and no longer listens on a network port at all, so no other program on your computer can reach it. The rule that the app never contacts the internet still holds (the page's security policy blocks anything outside the app); links open in your browser.
- **Your data folder doesn't change.** Notes stay Markdown files and everything else stays where it was; the new app reads the folder as it is. The old Electron app's own files (the `electron` folder inside your data folder) are no longer used and can be deleted.
- **Save Grade Report as PDF** is now **Print Grade Report…**: the system print dialog can save it as a PDF on all three systems.
- **Installers:** a universal `.dmg` for macOS; for Windows an installer that needs no administrator rights (it adds Microsoft's WebView2 if Windows 10 lacks it) and a portable `.exe`; for Linux `.deb`, `.rpm` and a `.tar.gz` (they need GTK 4, WebKitGTK 6.0 and glibc 2.38 or newer: Ubuntu 24.04+, Debian 13+, Fedora 39+). There is no AppImage any more: putting WebKitGTK inside one is not reliable.
- Exports (CSV, calendars, backups, notes) are saved through a normal Save dialog.

### Fixes

- Typing right after opening a note could be lost: the note showed a moment before it could be edited. A click made while the editor is still opening now puts the cursor in once it is ready, and if the editor's core cannot start, it says so instead of loading forever.
- Menus no longer pick the row under a mouse that merely rests where they open (for example the `/` menu: Enter now takes the first match). The mouse moves the highlight only when it actually moves.
- The note's save label said "Saved" for a moment after you typed, before your words had been handed over for saving. It now says "Unsaved changes" straight away.
- A link to a note made a moment ago elsewhere (an import, another window) could show "Pick a note" instead of the note.
- Dialogs reset their fields before they appear, so typing as soon as one opens is never cleared.
- A key pressed as a flashcard review opens is no longer missed.
- Items created together (an import, the demo data) now keep the order they were made in lists sorted by creation.
- Windows: backups failed in the new desktop app because of a lock file the system browser engine keeps in the data folder; such lock files are now left out of backups.
- Settings now stick between launches: which modules are switched on, theme and accent, the chosen semester, week start, reminders, Pomodoro lengths, the export folder and Source mode. They were kept in the window's browser storage, which the desktop app lost on every launch (it opens on a new local port each time, and browser storage belongs to one address). They are now saved in the data folder (`config/settings.json`), so they are also in backups. Settings from before this fix are moved over the first time the app opens.

### Security

- Updated zod (data validation) to 4.6.7 for GHSA-mrhx-c7xc-m3w5, where a very large list could exhaust memory during validation. Plugin files without a `wide` section still get its defaults.

### Note editor: blocks, like AppFlowy

- Notes are now a page of blocks you write in directly, modelled on AppFlowy's editor: the `/` menu (with a hint for every block), Markdown shortcuts as you type (`# `, `- `, `[] `, `1. `, `> ` toggle, `" ` quote, ` ```python `, `---`, `$$`, `**bold**`, `$x$`, `[[Note]]`), a hover `+` and drag handle, a block menu (Turn into, Duplicate, Move, Delete), a selection toolbar with underline, and in-place editors for equations, tables, images and links.
- The editor's core is written in Go and runs in the page as WebAssembly: the block document, selection, undo and every editing rule. Typing takes under 1 ms per key even on a 1,200-block note. This is the first part of [moving Classpad to Go](docs/go-port/README.md).
- Notes are still plain Markdown files. Opening a note never changes it; the first edit saves it in a tidy Markdown style, and a fuzz test checks that saving never loses text. Toggle fold state is now saved in the note.
- Source mode (raw Markdown) is still in the `⋯` menu.
- Building Classpad now needs Go 1.24+ as well as Node.js.

### Go port, step 2: the grade engine

- The grade and GPA engine is now also written in Go (`internal/grades`): current grade with its step-by-step breakdown, what-if, the score needed for a target, sensitivity, projection, GPA, retakes and the GPA planner. It gives the same answers as the TypeScript engine digit for digit, checked on 45,000 generated cases, and CI checks the two still agree on every change.
- The app uses it since the server moved to Go (see above). See [docs/go-port](docs/go-port/README.md).

### Go port, step 3: storage

- The data folder store is now also written in Go (`internal/jsonstore`): atomic saves, per-file locking, recovery of corrupt files from backups, migrations, encryption at rest, zipped backups and the watcher for hand edits.
- Data folders don't change: the Go store writes the same bytes as today's store and the same encrypted files, and each reads the other's files and backups. CI checks both directions on every change.
- Building Classpad now needs Go 1.26 or newer.

### Go port, step 4: importers

- The importers are now also written in Go (`internal/importers`): Notion exports (zipped, nested or as a folder), CSV files, gradebook mappings, calendars (.ics in and out), Markdown folders and Classpad backups.
- They give the same preview as today's importers for the same file, down to how odd CSVs are split and how calendar times are read. This was checked on about 110,000 generated cases and on a real Notion export. CI checks the two still agree on every change.
- The importers moved ahead of the API in the port plan, since the API uses them; the app uses them since the server moved to Go.

### Grading

- Typing a bare score such as `18` on a 20-point assignment now records 18/20 (it was read as 18%, which dragged grades down). Write `90%` for a percent. Scores already saved as percents are not changed; re-enter them.
- Set a class's own category weights: **Grades → Set up grading** lets you add categories (Homework, Exams…), give each a weight, drop the lowest scores, choose how a category is combined, and sort assignments into categories (with a "match by type or title" shortcut). Before, the category mode had no way to create categories, so every assignment needed its own weight. See [docs/GRADING.md](docs/GRADING.md).

### Note editor: one view, like Notion

- Edit and preview are now a single live view. The page looks finished as you type; Markdown syntax shows only where your caret is. The file on disk is never reshaped (opening a note leaves it byte-for-byte unchanged).
- Type `/` for blocks (text, headings, to-do, lists, toggle list and toggle headings, quote, callout, code, equation, table, divider, image or file). Hover handles to add a block or drag to reorder; right-click or click the grip for Turn into, Duplicate, Move and Delete; select text for a floating formatting toolbar.
- Enter starts a new block; lists continue and step out the way you expect; Tab nests and moves between table cells; `[] ` becomes a to-do and a typed code fence closes itself.
- Code blocks have a language picker and a Copy button. Equations, tables, images and attachments render in place.
- The tidy header: title, class/date/tags, save status and a single `⋯` menu (outline, focus mode, source mode, flashcard from selection, delete). See [docs/EDITOR.md](docs/EDITOR.md).

### Notes

- Collapsible toggles like Notion's: toggle list and toggle headings 1, 2 and 3 (stored as portable `<details>`, nestable). Insert them from the new **Toggle** menu in the note toolbar.
- Code blocks: a toolbar button with a language picker, and rendered blocks show their language with a Copy button.

### Class page

- The Notes, Readings and Files tabs are real: a class's notes, its reading list with progress (add readings right there), and its syllabus plus attached files.

### Notion import

- A note's class now falls back to the class page's list of notes, then to its related assignment or reading, and anything unresolved is reported as a warning. Assignments and readings get the same fallbacks.
- Toggles stay collapsible. More Status and reading-status wordings are understood.
- Class Type accepts any value (it was limited to Core, Gen Ed and Elective, which hid other imported types).

### Import and export helpers

- Gradebook CSV import for LMS-style exports (a row per assignment, or a column per assignment), with a preview, warnings for anything skipped, and undo.
- Declarative plugins: drop a JSON file in `plugins/` to teach Classpad a new CSV layout. Plugins contain no code. See [docs/PLUGINS.md](docs/PLUGINS.md).
- Gradebook CSV export (one row per assignment, with class percent and letter).
- One-way "Export to a folder" for other apps: backup, spreadsheet, calendar files and Markdown notes. Asks before writing unencrypted copies of encrypted data.

## 0.1.0 (first public release)

Local-first student workspace. No network, no telemetry, no accounts.

### Grades

- Exact-decimal engine with assignment-weight, category-weight and points modes, drop-lowest, extra
  credit, late penalties, curves and pass/fail.
- Step-by-step breakdown for every number; what-if (never saved); "what do I need?" solver; sensitivity.
- GPA: unweighted, weighted, credit-weighted, per semester and cumulative, retakes, target planner.

### Notes and planner

- Markdown notes as real `.md` files: math (KaTeX), wiki links and backlinks, templates, PDF viewer.
- Timetable, calendar, tasks, workload heatmap, study timer and statistics, dashboard.

### Import and export

- Notion export, CSV, ICS, Markdown folders and JSON backups with preview, conflict strategies and undo.
- JSON, CSV, ICS, Markdown and printable report exports.

### Optional modules

- Reading (on by default), journal, contacts, activities, jobs & internships, admissions, budget.
- Flashcards with SM-2 style spaced repetition and `{{c1::cloze}}` cards generated from notes.

### Privacy and security

- App lock with optional AES-256-GCM encryption at rest (scrypt). Lost passphrases cannot be recovered.
- Sandboxed renderer, token-protected loopback API, all non-local requests blocked.

### Quality

- Accessibility audit (axe) passes in light and dark themes across all pages.
- Performance budgets verified at 10,000 notes and 5,000 assignments.

### Known limitations

- Builds are unsigned; your OS will warn on first launch.
- Attachments are not encrypted at rest.
- English only. No sync between devices.
