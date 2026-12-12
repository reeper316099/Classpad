import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { copyText } from '../lib/clipboard.js';
import { DEFAULT_ACCENT, classTokens } from '../lib/color.js';
import { useConfirmStore } from '../lib/confirm.js';
import { pct } from '../lib/format.js';
import { useUi } from '../lib/store.js';
import type { GradeResult, Step } from '../lib/types.js';
import { Icon } from './Icon.js';

export const classStyle = (color: string | undefined): CSSProperties =>
  classTokens(color ?? DEFAULT_ACCENT) as CSSProperties;

export function ClassChip({ name, color, code }: { name: string; color?: string; code?: string }) {
  return (
    <span className="badge cc" style={classStyle(color)} title={name}>
      <span className="dot" />
      {code ?? name}
    </span>
  );
}

/** Marks a value as sensitive so "hide grades" can blur it. */
export const Sens = ({ children }: { children: ReactNode }) => (
  <span className="sens">{children}</span>
);

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  width,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // land on the first field, not the close button
      // (a dialog can mark its own target with data-autofocus: a destructive one marks Cancel)
      requestAnimationFrame(() =>
        (
          d.querySelector<HTMLElement>('[data-autofocus]') ??
          d.querySelector<HTMLElement>(
            '.dlg-body input:not([type=hidden]):not([disabled]), .dlg-body textarea, .dlg-body select',
          )
        )?.focus(),
      );
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="dlg"
      style={width ? { width: `min(${width}px, calc(100vw - 32px))` } : undefined}
      onClose={onClose}
      onCancel={onClose}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <>
          <div className="dlg-head">
            <h2>{title}</h2>
            <button className="btn ghost icon" onClick={onClose} aria-label="Close">
              <Icon name="x" />
            </button>
          </div>
          {children}
          {footer && <div className="dlg-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

export function Field({
  label,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  // Tie the label to its control automatically (accessible name, click-to-focus, and testable by label).
  const auto = useId();
  const only =
    Children.count(children) === 1 && isValidElement(children)
      ? (children as ReactElement<{ id?: string }>)
      : null;
  const id = htmlFor ?? only?.props.id ?? auto;
  const hintId = hint ? `${id}-hint` : undefined;
  const control = only
    ? cloneElement(only as ReactElement<Record<string, unknown>>, {
        id,
        ...(hintId ? { 'aria-describedby': hintId } : {}),
      })
    : children;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && (
        <span className="hint" id={hintId}>
          {hint}
        </span>
      )}
    </div>
  );
}

export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon?: Parameters<typeof Icon>[0]['name'];
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon && <Icon name={icon} size={32} />}
      <h2>{title}</h2>
      {children && <p style={{ maxWidth: 440 }}>{children}</p>}
      {action}
    </div>
  );
}

export function PageHead({
  title,
  sub,
  actions,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      <div className="row">{actions}</div>
    </div>
  );
}

export function GradePill({ grade, size }: { grade?: GradeResult | null; size?: 'sm' }) {
  const none = !grade || grade.status === 'none';
  return (
    <span
      className={`grade-letter ${size ?? ''} ${none ? 'none' : ''}`}
      title={none ? 'No graded work yet' : `${pct(grade!.percentRounded)}`}
    >
      <Sens>{none ? '–' : grade!.letter}</Sens>
    </span>
  );
}

/** "How this was calculated": renders the engine's structured breakdown. */
export function Breakdown({
  steps,
  title = 'How this was calculated',
}: {
  steps: Step[];
  title?: string;
}) {
  if (!steps.length) return null;
  return (
    <details className="stack tight" open>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{title}</summary>
      <div className="steps">
        {steps.map((s, i) => (
          <div className="step" key={i}>
            <div className="lbl">
              <span>{s.label}</span>
              {s.value !== undefined && <b className="sens">{s.value}</b>}
              {s.formula && <code className="muted sens">{s.formula}</code>}
            </div>
            {s.terms && s.terms.length > 0 && (
              <table className="sens">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Score</th>
                    <th>Weight</th>
                    <th>Product</th>
                    <th>
                      <span className="sr-only">Note</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {s.terms.map((t, j) => (
                    <tr key={j}>
                      <td>{t.label}</td>
                      <td>{t.score}</td>
                      <td>{t.weight}</td>
                      <td>{t.product}</td>
                      <td className="muted">{t.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {s.note && <div className="note">{s.note}</div>}
          </div>
        ))}
      </div>
    </details>
  );
}

export function Toasts({
  toasts,
  dismiss,
}: {
  toasts: {
    id: number;
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    kind?: 'info' | 'error' | 'success';
  }[];
  dismiss: (id: number) => void;
}) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          className={`toast ${t.kind ?? ''}`}
          key={t.id}
          role={t.kind === 'error' ? 'alert' : undefined}
        >
          {t.kind === 'error' && <Icon name="alert" size={16} />}
          {t.kind === 'success' && <Icon name="check" size={16} />}
          <span>{t.message}</span>
          {t.actionLabel && (
            <button
              className="btn sm"
              onClick={() => {
                t.onAction?.();
                dismiss(t.id);
              }}
            >
              {t.actionLabel}
            </button>
          )}
          <button className="btn ghost sm icon" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export const Skeleton = ({ h = 20 }: { h?: number }) => (
  <div className="skeleton" style={{ height: h }} />
);

/** A loading list or table: rows the height of real ones, so nothing jumps when the data arrives. */
export function SkeletonRows({ rows = 5, h = 36 }: { rows?: number; h?: number }) {
  return (
    <div className="stack tight" role="status" aria-label="Loading" style={{ width: '100%' }}>
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton" key={i} style={{ height: h }} aria-hidden="true" />
      ))}
    </div>
  );
}

/** An icon-only button. The label is both its accessible name and its tooltip, so they cannot drift apart. */
export function IconButton({
  label,
  icon,
  size = 16,
  className = '',
  ...rest
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]['name'];
  size?: number;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title' | 'children'>) {
  return (
    <button {...rest} className={`btn ghost sm icon ${className}`} aria-label={label} title={label}>
      <Icon name={icon} size={size} />
    </button>
  );
}

/**
 * Something failed. Says what happened and what to do; "Try again" and "Copy details" are shown only
 * when the caller can do them. Details stay on this computer: nothing is sent anywhere.
 */
export function ErrorState({
  title = 'That did not load',
  message,
  onRetry,
  details,
  children,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  details?: string;
  /** more actions, shown after the standard ones */
  children?: ReactNode;
}) {
  const toast = useUi((st) => st.toast);
  return (
    <div className="empty error" role="alert">
      <Icon name="alert" size={32} />
      <h2>{title}</h2>
      <p style={{ maxWidth: 440 }}>{message}</p>
      {(onRetry || details || children) && (
        <div className="row tight">
          {onRetry && (
            <button className="btn primary" onClick={onRetry}>
              Try again
            </button>
          )}
          {details && (
            <button
              className="btn"
              onClick={() =>
                void copyText(details).then((ok) =>
                  toast(
                    ok ? 'Details copied' : 'Could not copy. Select the text and copy it by hand.',
                    {
                      kind: ok ? 'success' : 'error',
                    },
                  ),
                )
              }
            >
              Copy details
            </button>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

/** The app's own confirmation dialog; ask for it with confirmAction() from lib/confirm.ts. */
export function ConfirmHost() {
  const req = useConfirmStore((st) => st.req);
  const settle = useConfirmStore((st) => st.settle);
  return (
    <Dialog
      open={!!req}
      onClose={() => settle(false)}
      title={req?.title ?? ''}
      width={440}
      footer={
        req && (
          <>
            <button
              className="btn"
              data-autofocus={req.destructive ? '' : undefined}
              onClick={() => settle(false)}
            >
              {req.cancelLabel ?? 'Cancel'}
            </button>
            <button
              className={`btn ${req.destructive ? 'danger solid' : 'primary'}`}
              data-autofocus={req.destructive ? undefined : ''}
              onClick={() => settle(true)}
            >
              {req.confirmLabel}
            </button>
          </>
        )
      }
    >
      {req && (
        <div className="dlg-body">
          <p>{req.message}</p>
        </div>
      )}
    </Dialog>
  );
}
