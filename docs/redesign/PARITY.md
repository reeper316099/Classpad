# Feature parity: the Full Redesign (structure only)

Every feature, setting and shortcut that existed before must still be reachable. This file records what
moved in each phase and how it was checked. Demo data only. "Not tested" means the code is unchanged but
no automated test covers it.

## Phase 3: app shell and navigation

| Feature                                                                     | Before                                    | Now                                                                                            | Checked by                                                     |
| --------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Go to Dashboard, Assignments, Planner, Notes                                | sidebar, flat list                        | sidebar, top group                                                                             | `appshell.spec.ts`; most other specs navigate with these links |
| Go to Classes, Grades, GPA, Study                                           | sidebar, flat list                        | sidebar, **Courses** group                                                                     | `appshell.spec.ts`                                             |
| Optional modules (Reading, Journal, Contacts, Activities, Jobs, Admissions) | sidebar, **Modules** heading              | sidebar, **Library** group (can be closed)                                                     | `appshell.spec.ts` (opens and closes), `modules.spec.ts`       |
| Import & export, Settings                                                   | sidebar footer                            | unchanged                                                                                      | `app.spec.ts` (import), `polish.spec.ts` (Settings)            |
| Pick the semester                                                           | top bar dropdown                          | **term card** at the top of the sidebar (a real `<select>` underneath)                         | `appshell.spec.ts`                                             |
| Theme (light, dark, system)                                                 | top bar icon, cycles                      | **View options** menu; Settings → Appearance unchanged                                         | `appshell.spec.ts`                                             |
| Density                                                                     | Settings → Appearance only                | also in **View options**; Settings unchanged                                                   | `appshell.spec.ts`                                             |
| Hide grades                                                                 | top bar icon                              | **View options** menu; Settings and command palette unchanged                                  | `appshell.spec.ts`                                             |
| New assignment, task, note                                                  | top bar "New", keys `A` `T` `N`           | **New** menu (also class, semester); the keys are unchanged                                    | `appshell.spec.ts` (menu); the keys: not tested                |
| Command palette, `/` search                                                 | top bar button, `Ctrl/⌘ K`, `/`           | unchanged                                                                                      | `keyboard.spec.ts` (focus walk-through)                        |
| Lock now                                                                    | top bar button (when a passphrase is set) | unchanged                                                                                      | `keyboard.spec.ts` (app lock test)                             |
| Native menu: Go, File, View, Help                                           | Wails menu                                | unchanged (`shell.go` not touched; the Go menu keeps its order, so `Cmd/Ctrl+1..8` still work) | not tested (the browser tests cannot drive a native menu)      |
| Narrow window                                                               | sidebar becomes icons                     | same, plus a collapse button in wide windows that is remembered                                | `appshell.spec.ts`                                             |

New in this phase: a breadcrumb in the top bar, and two remembered preferences (`sidebarCollapsed`,
`libraryOpen`) inside the existing preferences blob. No data format changed.
