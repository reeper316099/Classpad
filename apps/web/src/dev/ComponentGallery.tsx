/**
 * Component gallery: every shared component in every state it has, in the current theme.
 * Development only. App.tsx loads this page when the build sets VITE_COMPONENT_GALLERY=1; a normal
 * (production) build drops the page and its stylesheet entirely, and e2e/gallery.spec.ts checks that.
 *
 *   VITE_COMPONENT_GALLERY=1 npm run dev       then open  #/dev/components
 *
 * Hover, pressed and keyboard focus can't be shown statically: point at a control or press Tab.
 */
import { useState, type ReactNode } from 'react';
import {
  ConfirmHost,
  Dialog,
  Empty,
  ErrorState,
  Field,
  IconButton,
  PageHead,
  Skeleton,
  SkeletonRows,
  Toasts,
  classStyle,
  ClassChip,
} from '../components/ui.js';
import { RepairNoticesView } from '../components/RepairNotices.js';
import { confirmAction } from '../lib/confirm.js';
import { Icon } from '../components/Icon.js';
import { ACCENTS, CLASS_COLORS } from '../lib/color.js';
import './gallery.css';

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="card gal-block">
      <div className="card-title">
        <h2>{title}</h2>
        {note && <span className="muted small">{note}</span>}
      </div>
      {children}
    </section>
  );
}
const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="gal-cell">
    {children}
    <span className="muted small">{label}</span>
  </div>
);

const TOKENS = [
  'bg',
  'rail',
  'surface',
  'surface-2',
  'surface-3',
  'border',
  'border-strong',
  'control-border',
  'text',
  'text-muted',
  'primary',
  'primary-fill',
  'accent-tint',
  'success',
  'warning',
  'danger',
  'info',
];

export default function ComponentGallery() {
  const [open, setOpen] = useState(false);
  const [seg, setSeg] = useState('table');
  const [tab, setTab] = useState('current');
  return (
    <div className="gallery stack">
      <PageHead
        title="Component gallery"
        sub="Every shared component and its states. Development only."
        actions={<button className="btn primary">Primary action</button>}
      />

      <Block title="Colors" note="the roles every component uses">
        <div className="gal-swatches">
          {TOKENS.map((t) => (
            <div key={t} className="gal-swatch">
              <span style={{ background: `var(--${t})` }} />
              <code>--{t}</code>
            </div>
          ))}
        </div>
        <div className="row">
          {ACCENTS.map((a) => (
            <span
              key={a.name}
              className="gal-accent"
              style={{ background: a.hex }}
              title={a.name}
            />
          ))}
          <span className="muted small">the eight accents (as chosen in Settings)</span>
        </div>
      </Block>

      <Block title="Type" note="Inter, JetBrains Mono for code">
        <h1>Heading one</h1>
        <h2>Heading two</h2>
        <h3>Heading three</h3>
        <p>
          Body text at the base size. A <a href="#/dev/components">link in a sentence</a> is
          underlined. <span className="muted">Muted text.</span>{' '}
          <span className="small">Small text.</span> <code>code 3.14</code> <kbd>⌘K</kbd>
        </p>
        <p className="mono">Tabular figures: 1,111.11 · 8,888.88 · 84.84%</p>
      </Block>

      <Block title="Buttons" note="hover and press: point at one; focus: press Tab">
        <div className="gal-row">
          <Cell label="default">
            <button className="btn">Save</button>
          </Cell>
          <Cell label="primary">
            <button className="btn primary">
              <Icon name="plus" size={16} /> Add
            </button>
          </Cell>
          <Cell label="ghost">
            <button className="btn ghost">Cancel</button>
          </Cell>
          <Cell label="danger">
            <button className="btn danger">Delete</button>
          </Cell>
          <Cell label="small">
            <button className="btn sm">Small</button>
          </Cell>
          <Cell label="icon">
            <button className="btn ghost icon" aria-label="Edit">
              <Icon name="edit" />
            </button>
          </Cell>
          <Cell label="loading">
            <button className="btn primary" aria-busy="true">
              Saving
            </button>
          </Cell>
          <Cell label="disabled">
            <button className="btn" disabled>
              Disabled
            </button>
          </Cell>
          <Cell label="primary disabled">
            <button className="btn primary" disabled>
              Disabled
            </button>
          </Cell>
        </div>
      </Block>

      <Block title="Fields">
        <div className="gal-grid">
          <Field label="Text" hint="A hint under the field">
            <input className="input" defaultValue="Intro to Lorem Studies" />
          </Field>
          <Field label="Placeholder">
            <input className="input" placeholder="Filter by title" />
          </Field>
          <Field label="Number" hint="Figures line up">
            <input className="input num" defaultValue="84.84" />
          </Field>
          <Field label="Error" hint="Score can't be negative">
            <input className="input" aria-invalid="true" defaultValue="-3" />
          </Field>
          <Field label="Disabled">
            <input className="input" disabled defaultValue="Locked" />
          </Field>
          <Field label="Select">
            <select className="select" defaultValue="b">
              <option value="a">All classes</option>
              <option value="b">Intro to Lorem Studies</option>
            </select>
          </Field>
          <Field label="Select, disabled">
            <select className="select" disabled>
              <option>Unavailable</option>
            </select>
          </Field>
          <Field label="Multi-line">
            <textarea className="textarea" defaultValue={'Notes about the course\nOn two lines'} />
          </Field>
        </div>
        <div className="gal-row">
          <label className="check">
            <input type="checkbox" /> Off
          </label>
          <label className="check">
            <input type="checkbox" defaultChecked /> On
          </label>
          <label className="check">
            <input
              type="checkbox"
              ref={(el) => {
                if (el) el.indeterminate = true;
              }}
            />{' '}
            Some
          </label>
          <label className="check">
            <input type="checkbox" disabled /> Disabled
          </label>
          <label className="check">
            <input type="checkbox" disabled defaultChecked /> Disabled, on
          </label>
          <label className="check">
            <input type="radio" name="gal-r" /> Radio
          </label>
          <label className="check">
            <input type="radio" name="gal-r" defaultChecked /> Radio, on
          </label>
        </div>
      </Block>

      <Block title="Selection controls">
        <div className="gal-row">
          <div className="segmented" role="group" aria-label="View">
            {['table', 'board'].map((v) => (
              <button key={v} aria-pressed={seg === v} onClick={() => setSeg(v)}>
                {v === 'table' ? 'Table' : 'Board'}
              </button>
            ))}
          </div>
          <div className="tabs" role="tablist" aria-label="Grade tools">
            {[
              ['current', 'Current'],
              ['whatif', 'What-if'],
              ['need', 'What do I need?'],
            ].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k!)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </Block>

      <Block title="Badges, chips and grades">
        <div className="gal-row">
          <span className="badge">neutral</span>
          <span className="badge success">success</span>
          <span className="badge warning">warning</span>
          <span className="badge danger">danger</span>
          <span className="badge info">info</span>
          <span className="badge accent">accent</span>
          {CLASS_COLORS.slice(0, 5).map((c, i) => (
            <ClassChip key={c} name={`Class ${i + 1}`} code={`LOR ${101 + i}`} color={c} />
          ))}
        </div>
        <div className="gal-row">
          <span className="grade-letter">A−</span>
          <span className="grade-letter sm">B</span>
          <span className="grade-letter none">–</span>
          <span className="grade-big">84.84%</span>
          <span className="delta up">▲ 0.4</span>
          <span className="delta down">▼ 3.2</span>
          <div style={{ width: 200 }}>
            <div className="meter">
              <i style={{ width: '62%' }} />
            </div>
          </div>
        </div>
      </Block>

      <Block title="Surfaces">
        <div className="gal-grid">
          <div className="card">Card</div>
          <div className="card hover">Card, hover</div>
          <div className="card stripe" style={classStyle('#10b981')}>
            Card with class stripe
          </div>
        </div>
      </Block>

      <Block title="Table">
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Assignment</th>
                <th>Class</th>
                <th>Due</th>
                <th className="num">Weight</th>
                <th className="num">Score</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Reading response 1', 'LOR 101', 'Oct 2', '8%', '92%'],
                ['Homework 1', 'IPS 210', 'Oct 6', '50 pts', '46 / 50'],
                ['Lab 1', 'DOL 150', 'Oct 8', '20 pts', '18 / 20'],
              ].map(([t, c, d, w, s], i) => (
                <tr key={t}>
                  <td>{t}</td>
                  <td>
                    <ClassChip name={c!} code={c} color={CLASS_COLORS[i]} />
                  </td>
                  <td>{d}</td>
                  <td className="num">{w}</td>
                  <td className="num">{s}</td>
                  <td className="actions">
                    <button className="btn ghost sm icon" aria-label={`Edit ${t}`}>
                      <Icon name="edit" size={14} />
                    </button>
                    <button className="btn ghost sm icon" aria-label={`Delete ${t}`}>
                      <Icon name="trash" size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      <Block title="Feedback and overlays">
        <div className="gal-row">
          <button className="btn" onClick={() => setOpen(true)}>
            Open a dialog
          </button>
          <button
            className="btn"
            onClick={() =>
              void confirmAction({
                title: 'Delete “Biology 101”?',
                message: '14 notes and 6 assignments will be removed. A backup is taken first.',
                confirmLabel: 'Delete class',
                destructive: true,
              })
            }
          >
            Confirm a delete
          </button>
          <button
            className="btn"
            onClick={() =>
              void confirmAction({
                title: 'Export anyway?',
                message: 'Exported files are not encrypted.',
                confirmLabel: 'Export',
              })
            }
          >
            Confirm something safe
          </button>
          <IconButton label="Edit" icon="edit" />
          <IconButton label="Delete" icon="trash" />
          <IconButton label="Disabled" icon="trash" disabled />
        </div>
        <Toasts
          toasts={[
            { id: 1, message: 'Assignment saved' },
            { id: 2, message: 'Deleted “Lab 3”', actionLabel: 'Undo' },
            { id: 3, message: 'Saved', kind: 'success' },
            { id: 4, message: 'Could not save. The file is read-only.', kind: 'error' },
          ]}
          dismiss={() => undefined}
        />
        <div className="gal-grid">
          <Cell label="skeleton">
            <Skeleton h={64} />
          </Cell>
          <Cell label="skeleton rows (a list or table while loading)">
            <SkeletonRows rows={3} />
          </Cell>
          <Cell label="repair notice (a damaged file was restored)">
            <RepairNoticesView
              items={[
                {
                  id: 'n1',
                  kind: 'restored',
                  file: 'data/semesters.json',
                  message:
                    '“semesters.json” was damaged, so Classpad restored it from its newest backup. Changes made after that backup are not in it.',
                  where: 'quarantine/2026-12-12T03-18-42-data__semesters.json',
                  at: '2026-12-12T03:18:42Z',
                },
              ]}
              onDismiss={() => undefined}
              onShowFolder={() => undefined}
            />
          </Cell>
          <Cell label="error state">
            <ErrorState
              message="Classpad cannot reach its built-in server. Quit and reopen Classpad."
              onRetry={() => undefined}
              details="NETWORK 0"
            />
          </Cell>
          <Cell label="empty state">
            <Empty
              icon="book"
              title="No notes yet"
              action={<button className="btn primary">New note</button>}
            >
              Notes you write show up here, and you can link them to classes.
            </Empty>
          </Cell>
        </div>
      </Block>

      <ConfirmHost />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="New assignment"
        footer={
          <>
            <button className="btn ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn primary" onClick={() => setOpen(false)}>
              Save
            </button>
          </>
        }
      >
        <div className="dlg-body">
          <Field label="Title">
            <input className="input" defaultValue="Homework 5" />
          </Field>
          <Field label="Weight" hint="Percent of the course grade">
            <input className="input num" defaultValue="8" />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
