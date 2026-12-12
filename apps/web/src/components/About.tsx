import { useQuery } from '@tanstack/react-query';
import { get } from '../lib/api.js';
import { fmtBytes } from '../lib/format.js';
import { useUi } from '../lib/store.js';
import { Dialog } from './ui.js';

const REPO = 'https://github.com/reeper316099/Classpad';

/** What the About screen says, kept apart from the markup so a test can read it. */
export const ABOUT = {
  name: 'Classpad',
  tagline: 'A calm place for classes, grades and notes. Everything stays on this computer.',
  license: 'MIT License',
  links: [
    ['Source code', REPO],
    ['License', `${REPO}/blob/main/LICENSE`],
    ['Third-party licenses', `${REPO}/blob/main/THIRD-PARTY-LICENSES.md`],
    ['Report a problem', `${REPO}/issues`],
  ] as const,
  /** what is bundled into the app; the full license texts are in the file linked above */
  bundled: [
    ['Inter', 'SIL Open Font License 1.1'],
    ['JetBrains Mono', 'SIL Open Font License 1.1'],
    ['KaTeX (math)', 'MIT License'],
  ] as const,
};

export function appVersion(): string {
  const v = window.classpad?.version;
  return !v || v === 'dev' ? 'development build' : v;
}

export function AboutDialog() {
  const open = useUi((s) => s.aboutOpen);
  const setAbout = useUi((s) => s.setAbout);
  const { data: log } = useQuery({
    queryKey: ['log-info'],
    queryFn: () => get<{ path: string; bytes: number }>('/log/info'),
    enabled: open,
  });
  return (
    <Dialog open={open} onClose={() => setAbout(false)} title="About Classpad" width={480}>
      <div className="dlg-body stack">
        <div className="stack tight">
          <h3>
            {ABOUT.name} <span className="muted">{appVersion()}</span>
          </h3>
          <p className="muted">{ABOUT.tagline}</p>
        </div>
        <dl className="kv">
          <dt>License</dt>
          <dd>{ABOUT.license}</dd>
          <dt>Bundled</dt>
          <dd>{ABOUT.bundled.map(([n, l]) => `${n} (${l})`).join(', ')}</dd>
          <dt>Platform</dt>
          <dd>{window.classpad?.platform ?? 'browser'}</dd>
          <dt>Problem log</dt>
          <dd>
            {log ? (
              <>
                <code className="small">{log.path}</code>{' '}
                <span className="muted small">
                  {log.bytes ? fmtBytes(log.bytes) : 'empty'}, never sent anywhere
                </span>
              </>
            ) : (
              '…'
            )}
          </dd>
        </dl>
        <ul className="row" style={{ listStyle: 'none', padding: 0, flexWrap: 'wrap' }}>
          {ABOUT.links.map(([label, href]) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
