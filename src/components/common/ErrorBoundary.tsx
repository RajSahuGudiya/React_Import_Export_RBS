import { Component, type ErrorInfo, type ReactNode } from 'react';
import { appLog } from '@/logging';
import { UnexpectedError } from '@/pages/status/UnexpectedError';

/** Last line of defence: an error while rendering shows a message instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    appLog.error('RENDER FAILED', error, { componentStack: info.componentStack });
  }

  override render() {
    return this.state.failed ? <UnexpectedError /> : this.props.children;
  }
}
