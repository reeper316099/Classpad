import { Component, type ErrorInfo, type ReactNode } from 'react';
import { describeError, logEvent } from '../lib/diagnostics.js';
import { ErrorState } from './ui.js';

interface Props {
  /** "app" covers everything; "screen" covers one page and leaves the sidebar working */
  scope: 'app' | 'screen';
  /** when this changes (the route, usually), a screen that crashed gets a fresh try */
  resetKey?: string;
  children: ReactNode;
}
interface State {
  error: Error | null;
  details: string;
}

/**
 * Catches a crash while drawing, shows a calm screen instead of a blank window, and writes the
 * details to the local log. A crash while drawing cannot change saved data.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, details: '' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const details = describeError(error, { componentStack: info.componentStack ?? undefined });
    this.setState({ details });
    logEvent('error', `crash (${this.props.scope})\n${details}`);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null, details: '' });
    }
  }

  private reset = () => this.setState({ error: null, details: '' });

  render() {
    if (!this.state.error) return this.props.children;
    const app = this.props.scope === 'app';
    return (
      <div className={app ? 'crash-page' : undefined}>
        <ErrorState
          title={app ? 'Classpad ran into a problem' : 'This screen ran into a problem'}
          message="This was a display problem, so your saved data was not changed. Try again. If it keeps happening, copy the details and restart Classpad."
          onRetry={this.reset}
          details={this.state.details || describeError(this.state.error)}
        >
          <button
            className="btn"
            onClick={() => {
              window.location.hash = '#/';
              this.reset();
            }}
          >
            Go to the dashboard
          </button>
        </ErrorState>
      </div>
    );
  }
}
