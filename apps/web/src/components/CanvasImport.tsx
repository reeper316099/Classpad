import type { CanvasSummary } from '../lib/types.js';

/** How to save the page the Canvas importer reads. */
export function CanvasSteps() {
  return (
    <div className="stack tight">
      <h3>How to get the file from Canvas</h3>
      <ol className="small" style={{ margin: 0, paddingLeft: 20 }}>
        <li>In your web browser, open one course in Canvas and click Grades in its menu.</li>
        <li>If there is a grading period menu, choose All Grading Periods.</li>
        <li>Wait for the page to load, then press ⌘S on a Mac or Ctrl+S on Windows and Linux.</li>
        <li>
          Choose the format: “Webpage, HTML Only” in Chrome, Edge or Firefox, or “Page Source” in
          Safari. Do not choose Web Archive or PDF.
        </li>
        <li>Save it, then choose that .html file here. Repeat for each course.</li>
      </ol>
      <p className="muted small">
        The file is read on this computer and never uploaded. It contains your name and grades, so
        delete it when you are done. To refresh your grades later, save the page again and import it
        again: nothing is duplicated.
      </p>
    </div>
  );
}

const grade = (g: CanvasSummary['before']) =>
  g ? `${g.percent}%${g.letter ? ` ${g.letter}` : ''}` : 'no grade yet';

function Changes({ title, rows }: { title: string; rows: { title: string; detail: string }[] }) {
  if (rows.length === 0) return null;
  return (
    <details>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
        {title} ({rows.length})
      </summary>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={title}>
        <table className="t">
          <thead>
            <tr>
              <th>Assignment</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{r.title}</td>
                <td>{r.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function CanvasPreview({
  canvas,
  classes,
  busy,
  onChange,
}: {
  canvas: CanvasSummary;
  classes: { id: string; name: string }[];
  busy: boolean;
  onChange: (classId: string, useGrading: boolean) => void;
}) {
  return (
    <div className="stack">
      {canvas.course && <p className="muted small">Page: {canvas.course}</p>}
      <label className="row">
        <span>Class</span>
        <select
          className="select"
          style={{ width: 'auto' }}
          aria-label="Class"
          value={canvas.classId}
          disabled={busy}
          onChange={(e) => onChange(e.target.value, canvas.useGrading)}
        >
          {!canvas.classId && <option value="">Choose a class…</option>}
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {classes.length === 0 && <p>Add the class on the Classes page first, then import again.</p>}
      <label className="row">
        <input
          type="checkbox"
          checked={canvas.useGrading}
          disabled={busy}
          onChange={(e) => onChange(canvas.classId, e.target.checked)}
        />
        <span>Use Canvas&apos;s grading setup (category weights and drop rules)</span>
      </label>
      {canvas.classId && (
        <>
          <p role="status">
            Class grade: {grade(canvas.before)} → <strong>{grade(canvas.after)}</strong>
          </p>
          {canvas.grading && <p className="small">New grading setup: {canvas.grading}.</p>}
          <p className="muted small">
            {canvas.add?.length ?? 0} to add, {canvas.update?.length ?? 0} to update,{' '}
            {canvas.unchanged ?? 0} unchanged
            {canvas.onlyInClasspad
              ? `, ${canvas.onlyInClasspad} only in Classpad (left as they are)`
              : ''}
            . Unscored work that isn&apos;t due yet stays open; other new items are marked complete.
          </p>
          {canvas.warnings?.map((w) => (
            <div key={w} className="badge warning" style={{ alignSelf: 'flex-start' }}>
              {w}
            </div>
          ))}
          <Changes title="To add" rows={canvas.add ?? []} />
          <Changes title="To update" rows={canvas.update ?? []} />
        </>
      )}
    </div>
  );
}
