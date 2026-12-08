import { Component } from 'react';
import { GUEST_STORAGE_KEY } from '../lib/authConfig.js';

/**
 * Error boundary (Dec 8, 2026 — typing-crash fix): a render error used to
 * unmount the whole app and leave a white page, because nothing caught
 * it. The boundary turns any future render bug into a readable message
 * with a reset, instead of a blank page. Reset clears the guest
 * local-storage key (the only client-side state the calculator keeps)
 * and reloads, so a bad saved state cannot re-crash the page on load.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(error, info?.componentStack);
  }

  handleReset = () => {
    try {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
      // Storage unavailable — reload anyway.
    }
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="panel" data-testid="error-boundary" role="alert" style={{ margin: '32px auto', maxWidth: 560, padding: 24 }}>
        <h2 style={{ color: '#1d385b', margin: '0 0 8px', fontSize: 18 }}>Something went wrong with the calculator</h2>
        <p style={{ color: '#63758b', fontSize: 13, lineHeight: 1.5, margin: '0 0 8px' }}>
          Your numbers are safe — this is a display problem, not a data problem. Try resetting the calculator;
          if the problem keeps happening, the page will still work from a fresh load.
        </p>
        <p className="error-text" style={{ wordBreak: 'break-word' }}>
          {String(error?.message ?? error)}
        </p>
        <button
          type="button"
          onClick={this.handleReset}
          style={{
            marginTop: 12,
            background: '#1d385b',
            color: '#fff',
            border: 0,
            borderRadius: 8,
            padding: '10px 16px',
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 650,
            cursor: 'pointer',
          }}
        >
          Reset calculator
        </button>
      </div>
    );
  }
}
