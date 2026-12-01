import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Error details intentionally withheld from rendered UI to avoid leaking internals
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  private handleReturnHome = () => {
    this.setState({ hasError: false });
    this.props.onGoHome?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
          <div
            role="alert"
            className="rounded-3xl border border-[#C88A55]/35 bg-[#221712] p-6 sm:p-8 text-center space-y-5"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C88A55]/20 text-[#E6B88A]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-mono text-[#C88A55]">Kairo Recovery</p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Something went wrong loading this view
              </h2>
              <p className="text-sm leading-relaxed text-[#C7B5A1]">
                Please try reloading this section or return to the Kairo Anime India home page.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C88A55] px-5 py-2.5 text-xs font-semibold text-[#160F0C] hover:bg-[#D99B66] transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Try Again</span>
              </button>
              {this.props.onGoHome && (
                <button
                  type="button"
                  onClick={this.handleReturnHome}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#F5EFE6]/18 bg-[#17100C] px-5 py-2.5 text-xs font-medium text-[#F5EFE6] hover:border-[#C88A55] transition-colors"
                >
                  <Home className="h-4 w-4 text-[#C88A55]" />
                  <span>Go to Home</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
