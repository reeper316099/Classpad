# Polish ledger

Every polish change traces to a row here. Findings come from a read-only audit of `main` at
`0c7ba9f` (baseline: ESLint, Prettier, `tsc`, 196 Vitest tests, `go vet`, `go test` and 94 Playwright
tests all passing). Screenshots are from `node scripts/screenshots.mjs --all` (demo data only); a
screenshot is named like `03-class-light`.

**Severity:** S1 blocks trust, S2 is noticeable, S3 is a nit.
**Status:** open, fixed, needs-approval (adds or changes behavior; waits for a yes), won't-fix.

## Findings

| ID   | Screen                        | Axis           | Finding                                                                                                     | Evidence                                                                           | Sev | Fix                                                                                                                                                                                                                                                      | Status                     | Score  |
| ---- | ----------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------ |
| P-01 | App-wide                      | 10 Reliability | No error boundary: a render error leaves a blank window                                                     | no `ErrorBoundary` anywhere in `apps/web/src`                                      | S1  | Friendly error screen with "Copy details" (local only) Component built in Phase 3 (`ErrorState`); the crash boundary is wired in Phase 6. Wired in Phase 6 (crash screen, local log).                                                                    | fixed (Phase 6)            | 1 -> ? |
| P-02 | App-wide                      | 4 Microcopy    | 21 toasts show raw error text such as "invalid template id"                                                 | 21 uses of `(e as Error).message` in `apps/web/src`                                | S1  | One `friendlyError()` that says what happened and what to do `friendlyError()` in `lib/messages.ts`, used at all 18 call sites; the global toast no longer says "Something went wrong".                                                                  | fixed (Phase 2)            | 1 -> ? |
| P-03 | App-wide                      | 5 Forgiveness  | 7 native `confirm()` popups with inconsistent wording and no consequence named                              | `Dialogs.tsx:469`, `Journal.tsx:182`, `Settings.tsx:257`, `StudyGuides.tsx:92`, +3 | S2  | In-app confirm dialog naming the thing and the consequence Component built in Phase 3 (`confirmAction` and `ConfirmHost`, red button, Cancel focused); the 7 call sites switch in Phase 6. Wired in Phase 6 (all 7 confirms in-app, study-session undo). | fixed (Phase 6)            | 1 -> ? |
| P-04 | App-wide                      | 1 Consistency  | "Delete" and "Remove" used for the same kind of action                                                      | `TasksView.tsx` (Delete) vs `StudyGuides.tsx` (Remove)                             | S2  | One verb per concept: Delete for data, Remove for links and tags Fixed in Phase 5.                                                                                                                                                                       | fixed (Phase 5)            | 2 -> ? |
| P-05 | Dashboard, Class, Notes       | 8 Data         | Three date styles: "Dec 3", "11-28", "11/15/2026"                                                           | `01-dashboard-light`, `03-class-light`, `07-notes-light`                           | S2  | One display format for dates Fixed in Phase 4 (dashboard, class notes).                                                                                                                                                                                  | fixed (Phase 4)            | 1 -> ? |
| P-06 | Class overview                | 8 Data         | "GPA level: Ap" shows a raw value                                                                           | `03-class-light`                                                                   | S2  | Show "AP" Fixed in Phase 5.                                                                                                                                                                                                                              | fixed (Phase 5)            | 1 -> ? |
| P-07 | Notes                         | 8 Data         | Math in table cells shows raw `$n$` and `$\bar{x}$`                                                         | `07-notes-light`                                                                   | S2  | Report only: it is editor behavior                                                                                                                                                                                                                       | fixed (Phase 6)            | 1 -> ? |
| P-08 | App chrome                    | 7 Chrome       | No About window; Windows and Linux only get a greyed "Version" line                                         | `cmd/classpad/shell.go:335`                                                        | S2  | About screen: name, version, license, links, third-party licenses                                                                                                                                                                                        | fixed (Phase 6)            | 1 -> ? |
| P-09 | App-wide                      | 10 Reliability | No local log file to attach to a bug report                                                                 | no logging code in `cmd/` or `internal/`                                           | S2  | Small rotated log in the data folder, never sent anywhere                                                                                                                                                                                                | fixed (Phase 6)            | 1 -> ? |
| P-10 | Welcome                       | 2 Hierarchy    | Three equal cards and no suggested first step                                                               | `00-welcome-light`                                                                 | S2  | One card is the quiet default; the others stay secondary Fixed in Phase 4.                                                                                                                                                                               | fixed (Phase 4)            | 1 -> ? |
| P-11 | Import & export               | 2 Hierarchy    | 11 equal chips, one filled with no reason                                                                   | `14-import-light`                                                                  | S2  | Group by purpose; no filled button unless it is the one main action Fixed in Phase 4.                                                                                                                                                                    | fixed (Phase 4)            | 1 -> ? |
| P-12 | App-wide                      | 10 Reliability | WebKit console error "Importing a module script failed" during the keyboard test                            | `e2e/keyboard.spec.ts` run, webkit                                                 | S2  | Find the cause; fix if it is the app, not the test The app was fine: reloading while a screen was still downloading aborts the download. The test now waits first, and fails on any console error.                                                       | fixed (Phase 7, test only) | 1 -> ? |
| P-13 | Contacts                      | 3 States       | A "People 0" card above an empty state that says the same thing                                             | `13-contacts-empty-light`                                                          | S3  | Hide the stat card when there is nothing to count Fixed in Phase 4.                                                                                                                                                                                      | fixed (Phase 4)            | 2 -> ? |
| P-14 | App-wide                      | 1 Consistency  | Hard-coded colors outside the tokens in 2 files; one `console.warn`                                         | `components/ui.tsx`, `blockeditor/core.ts:151`                                     | S3  | Use tokens; add the consistency lint `scripts/lint-consistency` (in CI, non-blocking); stray colors and off-scale radii removed. The one `console.warn` stays until A1/A5 route it.                                                                      | fixed (Phase 2)            | 2 -> ? |
| P-15 | App shell                     | 1 Consistency  | The term picker looks shorter than the New button beside it                                                 | any screenshot's top bar                                                           | S3  | Measure, then match the shared control height Top bar fixed in Phase 4 (all 36 px); forms follow.                                                                                                                                                        | fixed (Phase 4)            | 2 -> ? |
| P-16 | App-wide                      | 10 Reliability | Very long names push the layout sideways (semester picker, page-header pickers, title buttons, table cells) | `e2e/unhappy.spec.ts`                                                              | S2  | Cap and wrap long text in CSS                                                                                                                                                                                                                            | fixed (Phase 7)            | 1 -> ? |
| P-17 | Dashboard, Assignments, Tasks | 10 Reliability | A failed quick-add threw an unhandled error and showed the raw "internal error"                             | `e2e/unhappy.spec.ts`                                                              | S2  | Catch it, keep the typed text, show the friendly message                                                                                                                                                                                                 | fixed (Phase 7)            | 1 -> ? |
| P-18 | App-wide                      | 3 States       | A damaged data file is restored from backup or quarantined, but nothing tells the user                      | `internal/jsonstore` events are never shown                                        | S2  | Show a notice saying which file and where it went                                                                                                                                                                                                        | needs-approval             | 1 -> ? |

## Rubric scores before (0 broken, 1 rough, 2 fine, 3 polished)

Estimated from screenshots and code; "after" is filled in as screens are done.

| Screen           | Consistency | Hierarchy | States | Microcopy | Data | Keyboard |
| ---------------- | ----------- | --------- | ------ | --------- | ---- | -------- |
| Welcome          | 2           | 1         | 2      | 3         | -    | 2        |
| Dashboard        | 2           | 2         | 2      | 2         | 1    | 3        |
| Class page       | 2           | 2         | 2      | 2         | 1    | 3        |
| Assignments      | 2           | 3         | 2      | 2         | 2    | 3        |
| Grades           | 2           | 2         | 2      | 3         | 3    | 3        |
| Notes            | 2           | 2         | 2      | 2         | 1    | 2        |
| Study            | 2           | 2         | 2      | 2         | 2    | 3        |
| Import & export  | 2           | 1         | 2      | 3         | -    | 3        |
| Contacts (empty) | 2           | 3         | 3      | 2         | -    | 3        |

App-wide: forgiveness 2, chrome 2, reliability 1, project finish 2, perceived performance 2 (not measured).

## Rubric scores after

My own estimates from the final screenshots and tests, on the same scale (a different reviewer may score differently).
"Before" is above. A dash means the axis does not apply.

| Screen           | Consistency | Hierarchy | States | Microcopy | Data | Keyboard |
| ---------------- | ----------- | --------- | ------ | --------- | ---- | -------- |
| Welcome          | 3           | 3         | 2      | 3         | -    | 2        |
| Dashboard        | 3           | 2         | 3      | 3         | 3    | 3        |
| Class page       | 3           | 2         | 2      | 3         | 3    | 3        |
| Assignments      | 3           | 3         | 3      | 3         | 3    | 3        |
| Grades           | 3           | 2         | 2      | 3         | 3    | 3        |
| Notes            | 2           | 2         | 2      | 2         | 3    | 2        |
| Study            | 3           | 2         | 3      | 3         | 3    | 3        |
| Import & export  | 3           | 3         | 2      | 3         | -    | 3        |
| Contacts (empty) | 3           | 3         | 3      | 3         | -    | 3        |

App-wide: forgiveness 3 (undo, in-app confirms, reset with undo), chrome 3 (About, menu), reliability 2
(crash screen, log and unhappy-path tests; damaged files are still fixed silently, P-18), project finish 3,
perceived performance 2 (not measured).

**Not scored higher, on purpose:** Notes stays at 2 on consistency and keyboard (the editor was out of scope
beyond the table math). No screen is at 3 for states where only the empty state was checked. Nothing was
seen on Windows or Linux.
