import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  parsedDetail: {
    error?: string;
    operationType?: string;
    path?: string | null;
  } | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      parsedDetail: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedDetail: ErrorBoundaryState['parsedDetail'] = null;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        parsedDetail = parsed;
      }
    } catch {
      // Standard non-JSON runtime error
    }

    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
      parsedDetail,
    };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B0D10] text-[#E6E8EC] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#13171E] border border-[#282E3A] rounded-lg p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="font-display text-2xl font-semibold text-[#F5F6F8]">
              Desk Operation Interrupted
            </h1>
          </div>

          <p className="text-sm text-[#9AA3B2] leading-relaxed">
            {this.state.parsedDetail?.error
              ? `Firestore rejected a ${this.state.parsedDetail.operationType} request on "${this.state.parsedDetail.path ?? 'unknown'}": ${this.state.parsedDetail.error}`
              : this.state.errorMessage}
          </p>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Desk
            </button>
          </div>
        </div>
      </div>
    );
  }
}
