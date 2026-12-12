import { useState, type ReactNode } from 'react';

/** One section of a long page; the list on the left jumps to it by id. */
export function Sec({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={`sec-${id}`} className="set-sec">
      {children}
    </div>
  );
}

/** A long page with a list of its sections on the left (wide windows only; narrower, just the page). */
export function SectionLayout({
  label,
  items,
  children,
}: {
  label: string;
  items: [string, string][];
  children: ReactNode;
}) {
  const [current, setCurrent] = useState(items[0]?.[0] ?? '');
  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label={label}>
        {items.map(([id, text]) => (
          <button
            key={id}
            aria-current={current === id ? 'true' : undefined}
            onClick={() => {
              setCurrent(id);
              document.getElementById(`sec-${id}`)?.scrollIntoView({ block: 'start' });
            }}
          >
            {text}
          </button>
        ))}
      </nav>
      <div className="settings-body">{children}</div>
    </div>
  );
}
