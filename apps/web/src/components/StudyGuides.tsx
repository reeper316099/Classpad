import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon.js';
import { Empty, Skeleton } from './ui.js';
import { confirmAction } from '../lib/confirm.js';
import { del, get, post } from '../lib/api.js';
import { attachmentBlobUrl, attachmentText, toBase64 } from '../lib/attachments.js';
import { fmtBytes } from '../lib/format.js';
import { refreshAll } from '../lib/hooks.js';
import { useUi } from '../lib/store.js';
import type { Attachment, ClassEntity, Page } from '../lib/types.js';
import { friendlyError } from '../lib/messages.js';

const PdfViewer = lazy(() => import('./PdfViewer.js').then((m) => ({ default: m.PdfViewer })));

const isPdf = (a: Pick<Attachment, 'filename' | 'mime'>) =>
  a.mime === 'application/pdf' || /\.pdf$/i.test(a.filename);

/** The page's own scripts never run: the app's security policy blocks them, and the frame is sandboxed. */
function HtmlGuide({ hash, name, onClose }: { hash: string; name: string; onClose: () => void }) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setHtml(null);
    setError('');
    attachmentText(hash).then(
      (t) => live && setHtml(t),
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, [hash]);
  return (
    <div className="stack tight" style={{ height: '100%' }}>
      <div className="row">
        <b className="grow">{name}</b>
        <button className="btn sm" onClick={onClose}>
          Close
        </button>
      </div>
      {error ? (
        <p className="muted">{error}</p>
      ) : html === null ? (
        <Skeleton h={300} />
      ) : (
        <iframe
          title={name}
          sandbox=""
          srcDoc={html}
          style={{ flex: 1, width: '100%', border: 0, background: '#fff', borderRadius: 8 }}
        />
      )}
    </div>
  );
}

export function ClassStudyGuidesTab({ c }: { c: ClassEntity }) {
  const qc = useQueryClient();
  const toast = useUi((s) => s.toast);
  const pick = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<Attachment | null>(null);
  const { data: atts, isLoading } = useQuery({
    queryKey: ['attachments-all'],
    queryFn: async () => (await get<Page<Attachment>>('/attachments?limit=1000')).items,
  });
  const byId = new Map((atts ?? []).map((a) => [a.id, a]));
  const guides = (c.studyGuideIds ?? [])
    .map((id) => byId.get(id))
    .filter((a): a is Attachment => !!a)
    .sort((a, b) => a.filename.localeCompare(b.filename));

  const add = useMutation({
    mutationFn: async (files: File[]) => {
      const failed: string[] = [];
      for (const f of files) {
        try {
          await post(`/classes/${c.id}/study-guides`, {
            filename: f.name,
            dataBase64: toBase64(await f.arrayBuffer()),
          });
        } catch (e) {
          failed.push(`${f.name}. ${friendlyError(e)}`);
        }
      }
      await refreshAll(qc);
      if (failed.length) throw new Error(failed.join('\n'));
      toast(files.length === 1 ? 'Study guide added' : `${files.length} study guides added`);
    },
    onError: (e: Error) => toast(e.message),
  });
  const remove = async (a: Attachment) => {
    const ok = await confirmAction({
      title: `Delete “${a.filename}”?`,
      message: 'The file is deleted from Classpad and cannot be brought back.',
      confirmLabel: 'Delete study guide',
      destructive: true,
    });
    if (!ok) return;
    try {
      await del(`/classes/${c.id}/study-guides/${a.id}`);
      if (view?.id === a.id) setView(null);
      await refreshAll(qc);
      toast('Study guide deleted');
    } catch (e) {
      toast(friendlyError(e));
    }
  };
  const download = async (a: Attachment) => {
    const el = document.createElement('a');
    el.href = await attachmentBlobUrl(a.hash);
    el.download = a.filename;
    el.click();
  };

  return (
    <section className="stack" aria-label="Study guides">
      <div className="row">
        <span className="muted">
          {guides.length} {guides.length === 1 ? 'study guide' : 'study guides'}: PDF or single-file
          HTML
        </span>
        <span className="grow" />
        <button
          className="btn primary"
          onClick={() => pick.current?.click()}
          disabled={add.isPending}
        >
          <Icon name="plus" size={16} /> Add study guide
        </button>
        <input
          ref={pick}
          type="file"
          hidden
          multiple
          accept=".pdf,.html,.htm,application/pdf,text/html"
          aria-label="Choose study guide files"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) add.mutate(files);
          }}
        />
      </div>
      {isLoading ? (
        <Skeleton h={100} />
      ) : guides.length === 0 ? (
        <Empty
          icon="import"
          title="No study guides yet"
          action={
            <button className="btn primary" onClick={() => pick.current?.click()}>
              Add the first one
            </button>
          }
        >
          Keep PDFs and single-file HTML study guides with this class. They stay on this computer.
        </Empty>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table, scrollable">
          <table className="t">
            <thead>
              <tr>
                <th>Guide</th>
                <th>Type</th>
                <th className="num">Size</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {guides.map((a) => (
                <tr key={a.id}>
                  <td>{a.filename}</td>
                  <td className="muted">{isPdf(a) ? 'PDF' : 'HTML'}</td>
                  <td className="num">{fmtBytes(a.size)}</td>
                  <td className="actions">
                    <span className="row tight">
                      <button className="btn sm" onClick={() => setView(a)}>
                        View
                      </button>
                      <button className="btn sm" onClick={() => void download(a)}>
                        Download
                      </button>
                      <button
                        className="btn ghost sm"
                        aria-label={`Delete ${a.filename}`}
                        onClick={() => void remove(a)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view && (
        <div className="card" style={{ height: 640 }}>
          {isPdf(view) ? (
            <Suspense fallback={<Skeleton h={300} />}>
              <PdfViewer hash={view.hash} name={view.filename} onClose={() => setView(null)} />
            </Suspense>
          ) : (
            <HtmlGuide hash={view.hash} name={view.filename} onClose={() => setView(null)} />
          )}
        </div>
      )}
      {guides.some((a) => !isPdf(a)) && (
        <p className="muted small">
          HTML guides are shown as static pages. Their scripts and anything fetched from the web are
          blocked; use Download to open one in your browser with everything working.
        </p>
      )}
    </section>
  );
}

interface Storage {
  files: { id: string; filename: string; size: number; source: string; shared: boolean }[];
  fileBytes: number;
  noteTextBytes: number;
  totalBytes: number;
  bySource: Record<string, number>;
}

const SOURCE_LABEL: Record<string, string> = {
  syllabus: 'Syllabus',
  'study-guide': 'Study guides',
  assignment: 'Assignment files',
  note: 'Files in notes',
};

export function ClassSettingsTab({ c }: { c: ClassEntity }) {
  const { data: s, isLoading } = useQuery({
    queryKey: ['class-storage', c.id],
    queryFn: () => get<Storage>(`/classes/${c.id}/storage`),
  });
  return (
    <section className="stack" aria-label="Class settings">
      <div className="card stack">
        <h3>Storage</h3>
        {isLoading || !s ? (
          <Skeleton h={80} />
        ) : (
          <>
            <div className="grade-big">{fmtBytes(s.totalBytes)}</div>
            <p className="muted small">
              Space this class uses on this computer: its files plus the text of its notes. A file
              shared with another class counts in full for each.
            </p>
            <dl className="kv">
              {Object.keys(SOURCE_LABEL).map((k) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{SOURCE_LABEL[k]}</dt>
                  <dd>{fmtBytes(s.bySource[k] ?? 0)}</dd>
                </div>
              ))}
              <dt>Note text</dt>
              <dd>{fmtBytes(s.noteTextBytes)}</dd>
            </dl>
            {s.files.length > 0 && (
              <div className="table-wrap" tabIndex={0} role="region" aria-label="Table, scrollable">
                <table className="t compact">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>From</th>
                      <th className="num">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.files.map((f) => (
                      <tr key={f.id}>
                        <td>
                          {f.filename}
                          {f.shared && <span className="badge"> shared</span>}
                        </td>
                        <td className="muted">{SOURCE_LABEL[f.source]}</td>
                        <td className="num">{fmtBytes(f.size)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
