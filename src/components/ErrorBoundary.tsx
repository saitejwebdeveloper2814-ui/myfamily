import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#18181B] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E7E5E0] rounded-2xl p-8 shadow-sm">
            <p className="text-xs font-medium text-[#57534E] mb-2">
              Archive Notice
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#18181B] mb-3">
              Something interrupted the family archive
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1E4D3B] hover:bg-[#173B2D] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Return to My Family
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
