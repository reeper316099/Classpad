# Design

How Classpad looks and why, so a change to the interface stays consistent. The redesign (the
"Glow-Up") changed only how things look and feel: no logic, data format, API, storage, route or
shortcut was touched.

## The direction: "Slate"

A second pass on the look, aimed at a more professional, product-grade feel. The first pass
("Aurora") had a purple-tinted palette, a glowing gradient button and dark outlines on every control;
this one removes those.

- A neutral cool-gray palette (`--bg`, `--surface`, `--border` in `tokens.css`) so content and class
  colors stand out; the accent is used for the one primary action, links, focus and selection.
- **Solid primary button** with a crisp edge (`--shadow-primary`). The indigo-to-pink gradient is kept
  for the logo only.
- **Soft borders on buttons and cards, a firm boundary on fields.** A button is identified by its
  label, so a light border is enough. A text field or select has no label inside it, so it keeps a
  3:1 border (`--control-border`), which a test checks; it also gets a soft focus ring.
- Corners are 6 / 8 / 12 px. Elevation is a hairline plus a faint shadow (`--shadow-xs`, `--shadow-sm`);
  nothing glows.
- Small rounded tags instead of pills for badges; lighter table headers and row hover; a quiet
  sidebar highlight with no side bar.
- The dashboard is two stacks (numbers on the left, today and lighter cards on the right) instead of
  one grid with gaps under short cards.
- Type is Inter, with its optical-size ("display") cut for large headings. Code and formulas use
  JetBrains Mono. Both are bundled (see [THIRD-PARTY-LICENSES.md](../THIRD-PARTY-LICENSES.md)); the
  app loads nothing from the internet.

## Where things live

| What                                                                                               | Where                                              |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Colors, type scale, spacing, radii, shadows, durations, z-order                                    | `apps/web/src/styles/tokens.css`                   |
| Page-level rules: body, headings, links, focus ring, scrollbars, reduced motion, `.sr-only`        | `apps/web/src/styles/base.css`                     |
| Every shared component (buttons, fields, tables, badges, cards, dialogs, sidebar, empty states...) | `apps/web/src/styles/components.css`               |
| The editor                                                                                         | `editor.css`, `blockeditor.css`, `markdown.css`    |
| Accent colors and class chip colors, computed so text stays readable                               | `apps/web/src/lib/color.ts`                        |
| Applying the theme and accent at run time                                                          | `applyAppearance()` in `apps/web/src/lib/store.ts` |

Rules of thumb:

- Use a token (`var(--space-3)`, `var(--text-muted)`), never a raw value. Colors come in light and
  dark sets; the dark set is written twice in `tokens.css` (for `data-theme='dark'` and for
  `system` under `prefers-color-scheme`), and a test checks the two are identical.
- `--primary` is the accent as **text** (always readable on the page). `--primary-fill` is the accent
  as a **fill** with white text on it. They are different colors on purpose.
- Every new CSS block gets a comment saying why it exists.

## Components

A development-only gallery shows every component in every state, in both themes, so a change can be
checked in one place. It is not part of the production build (a test checks the built files for it).

```bash
cd apps/web && VITE_COMPONENT_GALLERY=1 npx vite build --outDir dist-gallery
```

Serve `dist-gallery` and open `#/dev/components`. `node scripts/screenshots.mjs --gallery --web apps/web/dist-gallery`
captures it.

Every shared component is in `components/ui.tsx` (and `Menu.tsx`, `Icon.tsx`). The ones added for states:

- `confirmAction()` and `ConfirmHost`: the app's own confirmation dialog (`lib/confirm.ts`). Destructive ones are red and focus Cancel.
- `ErrorState`: what happened, "Try again", "Copy details". `ErrorBoundary` shows it when a screen crashes.
- `IconButton`: one label is both the accessible name and the tooltip.
- `SkeletonRows`: loading rows the height of real ones.
- `RepairNotices`: a persistent banner when Classpad repaired or refused something in the user's data.
- Toasts have a kind (`info`, `success`, `error`); the last two get an icon and a colored edge, never color alone.

## Copy

The rules live in `apps/web/src/lib/messages.ts`, next to the function that turns errors into sentences.
In short:

- Sentence case for every label, button and heading.
- **Delete** destroys data. **Remove** takes something out of a place (a tag, a form row). **Clear** empties a field.
- **New** opens a dialog for a new thing ("New task"). **Add** puts something into a thing that exists
  ("Add study guide"). A dialog's confirm button repeats its verb ("Delete class").
- An error says what happened and what to do. No "Oops", no exclamation marks, no promises it cannot keep.
- A confirmation names the thing and the consequence ("Delete "Biology 101"? Its assignments are deleted
  with it.").
- One date format on screen ("Nov 28", "Nov 28, 4:00 PM"). `scripts/lint-consistency` checks for leftovers.

## Motion

Short and quiet: 120-220 ms, `transform` and `opacity` only. Nothing animates layout (width,
height, margins), so it stays smooth on slow machines. A section fades in and rises 8 px when
you open it; bars fill in once; a checkbox tick pops; the logo sparkle turns on hover; the first-run
choices rise in one after another. Everything stops for `prefers-reduced-motion` (one rule in
`base.css`, which also zeroes animation delays). `apps/web/src/lib/motion.test.ts` fails if any
transition or keyframe touches a layout property.

## Accessibility

- **Contrast** (WCAG AA): text 4.5:1, large text and control edges 3:1. `theme.test.ts` checks 226
  foreground/background pairs read from `tokens.css` itself: text and muted text on every surface,
  control borders, status colors and their badges, heatmap cells, and for all 8 accents plus a
  custom one: links and focus on every surface and on the accent tint, the active sidebar item, code
  text, and button text on both ends of the gradient. In both themes. Tightest pair: 4.6 against a
  4.5 minimum (dark theme, emerald link on its tint). Class chip colors are checked in
  `color.test.ts`.
- **Focus** is always visible: a 2 px ring in the accent text color, offset from the control.
- **Keyboard**: `e2e/keyboard.spec.ts` walks nine screens with only Tab: every stop has a ring, focus
  never gets stuck, and both sidebar and page are reachable.
- **Targets**: every button, link, field and select is at least 24 x 24 px (`e2e/targets.spec.ts`).
  The 16 px checkboxes and radios are the exception: they sit inside a label that toggles them.
- **Not color alone**: done items are struck through, urgency has words ("In 2d", "Overdue"), status
  has text.
- **Text size and zoom**: `e2e/layout.spec.ts` checks ten screens from 640 to 2560 px wide; 640 x 400
  is a 1280 x 800 window at 200% zoom. No page scrolls sideways (tables scroll inside their own box).
- **Screen readers**: `e2e` runs axe on the main screens in both themes: no serious or critical
  violations.

## The structural redesign (after 1.6.0)

Layout and navigation only: the Slate palette, fonts and every behavior and data file are unchanged.
The feature-by-feature record (before, now, which test covers it) is in
[redesign/PARITY.md](redesign/PARITY.md).

- **Shell** (`components/Shell.tsx`): grouped sidebar (daily screens, **Courses**, a closable
  **Library** group for the optional modules), a term card with the semester picker, a collapsible
  icon rail, and a top bar with a breadcrumb, one search, a **New** menu and a **View options** menu.
  Layout-critical rules (the rail under 860 px) are pure CSS media queries; JavaScript only stores
  the user's choice (`sidebarCollapsed`, `libraryOpen`, in the existing preferences blob).
- **Dashboard**: a 12-column grid with upcoming deadlines as the lead card.
- **Assignments**: status chips, and in windows 1100 px or wider a detail panel beside the table.
- **Settings and Import & export**: a section list on the left (`components/SectionNav.tsx`, 1000 px
  and wider) that jumps to each card. Narrower, the page is the same single column as before.
- **Grades**: classes as chips instead of a dropdown.
- Left as they were: Notes, Planner, Study, Classes, the Class page, GPA and the optional modules.
  Each already had its own structure and the new shell and cards apply to them.

Build size against the 1.6.0 baseline: main script 428 KB gzip (was 443 KB), CSS 89.5 KB raw (was
86 KB), whole build 25.5 MB (was 25 MB). Startup time was not re-measured after this change.

## Checking a design change

```bash
npm run lint && npm run typecheck && npm test
CI=1 npm run e2e          # Chromium and WebKit, headless
go vet ./... && go test ./...
node scripts/screenshots.mjs --all --out /some/folder   # every screen, both themes, demo data
```

Screenshots always use the built-in demo data and a fixed clock, so they are the same every run.
Never put real notes, grades or titles in a screenshot.

## Verified, and what was not

Measured on the redesign branch against `main`, on macOS (WebKit and Chromium):

|                                               | `main`                 | redesign               |
| --------------------------------------------- | ---------------------- | ---------------------- |
| Total build                                   | 24.78 MB               | 24.85 MB (+0.3%)       |
| CSS                                           | 76.3 KB (14.1 KB gzip) | 83.6 KB (15.6 KB gzip) |
| JavaScript                                    | 3,581 KB               | 3,582 KB               |
| Fonts                                         | 33 files, 564 KB       | 34 files, 637 KB       |
| Dashboard heading shown after reload (median) | 110-121 ms             | 104-109 ms             |
| First paint (median)                          | 84-100 ms              | 76 ms                  |

The startup numbers are within noise of each other: no regression, not a measured speed-up.

**Not tested:** Windows and Linux (scrollbars, font rendering and focus rings may differ there);
real-device frame rate (the tests prove nothing animates layout, not that every frame is 60 fps);
macOS's "keyboard navigation" setting, which changes whether Tab reaches buttons in Safari-like views.
Browser support: the CSS relies on `color-mix()` (Chrome 111, Safari 16.2, Firefox 113) and
`:focus-visible`, with **no fallback** for anything older; the only `@supports` guard is the dialog
backdrop blur. WebView2 and WebKitGTK 6.0 are newer than that, but the oldest macOS the app still
supports has not been checked, and none of the three web views has been run on its own system.

## Known gaps

- Checkboxes and radios are 16 px.
- Out-of-month days in the calendar are still faded with opacity (the one remaining faded-text case).
- The planner's week view clips the time on narrow event blocks.
- Dates inside the note editor use the system date picker, so they follow the computer's locale.

## What I'd do next

1. Run the app on Windows (WebView2) and Linux (WebKitGTK) and fix whatever differs. Nothing here has
   been seen on either.
2. Measure real frame rate and startup on a slow machine.
3. Larger checkboxes, or a larger label hit area that makes the 16 px box moot.
4. A status icon (not just text) in the assignments table, so status is scannable at a glance.
5. Re-flow the planner's narrow event blocks (title first, time on hover or when there is room).
6. Make undo faithful: restoring a deleted assignment gives it a new id, so notes that linked to it lose
   the link. The server would have to accept an id on create.
7. The mockup ideas I left out because they add content, not style: a "this week" panel on the
   dashboard, "week 10 of 17" in the term header, trend numbers on the grade cards, a grade cutoff
   bar, and reorderable dashboard cards.
