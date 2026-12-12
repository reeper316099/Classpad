import { useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get } from '../lib/api.js';
import { Icon } from './Icon.js';

export interface RepairNotice {
  id: string;
  kind: 'restored' | 'quarantined' | 'edit-refused';
  file: string;
  message: string;
  /** where a damaged copy was kept, inside the data folder */
  where: string;
  at: string;
}

/** The words above the list. Says how many files, and what to do about it. */
export function noticeTitle(items: RepairNotice[]): string {
  const edits = items.filter((i) => i.kind === 'edit-refused').length;
  if (edits === items.length)
    return edits === 1 ? 'An edit was ignored' : `${edits} edits were ignored`;
  return items.length === 1
    ? 'A data file needed repair'
    : `${items.length} data files needed attention`;
}

/** Persistent, never auto-hides: this is about the user's data and they should read it. */
export function RepairNoticesView({
  items,
  onDismiss,
  onShowFolder,
}: {
  items: RepairNotice[];
  onDismiss: () => void;
  onShowFolder?: () => void;
}) {
  if (!items.length) return null;
  const kept = items.some((i) => i.where);
  return (
    <section className="notice-banner" role="alert" aria-labelledby="notice-title">
      <Icon name="alert" size={18} />
      <div className="stack tight grow">
        <h2 id="notice-title">{noticeTitle(items)}</h2>
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              {i.message}
              {i.where && (
                <>
                  {' '}
                  <span className="muted">
                    The damaged copy is kept at <code>{i.where}</code>.
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className="row tight">
          {onShowFolder && kept && (
            <button className="btn sm" onClick={onShowFolder}>
              Show data folder
            </button>
          )}
          <button className="btn sm" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </section>
  );
}

/** Asks the app what it repaired. Nothing is shown when nothing happened. */
export function RepairNotices() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notices'],
    queryFn: () => get<{ items: RepairNotice[] }>('/notices'),
  });
  return (
    <RepairNoticesView
      items={data?.items ?? []}
      onShowFolder={window.classpad ? () => void window.classpad!.openDataFolder() : undefined}
      onDismiss={() => {
        void del('/notices').then(() => qc.invalidateQueries({ queryKey: ['notices'] }));
      }}
    />
  );
}
