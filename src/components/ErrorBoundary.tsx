import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cream text-ink flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[24px] bg-surface border border-line p-8 text-center space-y-4 shadow-card">
            <div className="w-12 h-12 mx-auto rounded-full bg-error-soft text-error flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="type-h2">Something went wrong</h1>
            <p className="type-small text-muted-text leading-relaxed prose-measure mx-auto">
              We ran into an unexpected page error. Reloading usually clears it right away.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-full bg-forest text-white text-sm font-medium px-6 py-2.5 hover:bg-forest-hover cursor-pointer min-h-[44px] transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reload page</span>
              </button>
              <a
                href="/"
                className="inline-flex items-center justify-center rounded-full border border-line text-sm font-medium px-6 py-2.5 hover:border-forest min-h-[44px] transition-colors"
              >
                Return home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
