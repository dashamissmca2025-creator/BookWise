import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('BookWise ErrorBoundary caught:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-surface-ivory px-4 py-12">
          <div className="max-w-md w-full rounded-editorial border border-border-soft bg-surface-white p-7 text-center shadow-soft space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-status-error" />
            <h1 className="font-serif text-2xl font-semibold text-ink-primary">Something went wrong</h1>
            <p className="text-xs text-ink-secondary">{this.state.message}</p>
            <Button onClick={() => window.location.reload()} className="w-full">
              Reload BookWise
            </Button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
