# Importing grades from Canvas

Classpad reads a course's **Grades** page that you save from your browser. It never signs in to
Canvas and makes no network calls.

## Get the file

1. In your web browser, open one course in Canvas and click **Grades** in its menu.
2. If there is a grading period menu, choose **All Grading Periods**.
3. Wait for the page to load, then press **⌘S** (Mac) or **Ctrl+S** (Windows, Linux).
4. Pick the format:
   - Chrome, Edge, Firefox: **Webpage, HTML Only**
   - Safari: **Page Source**
   - Web Archive and PDF do not work.
5. Save. Repeat for each course.

The file contains your name and grades. Delete it when you are done.

## Import it

1. Add the class in Classpad first, if it isn't there.
2. Open **Import & export**, choose **Canvas grades page (.html)**, then **Choose file…**.
3. Check the class. Classpad picks it when the class code is in the page title.
4. Read the preview: what will be added and changed, and the class grade before and after.
5. Click **Import**. **Undo** is on the same screen and under past imports.

## What it does

|                                             |                                                                                                                       |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| New assignments                             | Added with title, due date, points, score and category                                                                |
| Already there                               | Matched by Canvas id, or by title the first time. Score, points and due date follow Canvas; your title and notes stay |
| Scores you entered that Canvas doesn't have | Kept                                                                                                                  |
| Items only in Classpad                      | Left alone                                                                                                            |
| Unscored work                               | Open if it isn't due yet, otherwise marked complete                                                                   |
| Grading setup                               | Category weights and "drop lowest" rules, or total points. Untick the box to keep yours                               |

Letter cutoffs are not on the page, so the class keeps its own: check them against your syllabus.
"Drop highest" and "never drop" rules are not supported; the preview says when a course uses them.
