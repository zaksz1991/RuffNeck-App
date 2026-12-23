import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { RUFFNECK_ASSETS } from '../brand';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error && parsed.operationType) {
        display = `Database ${parsed.operationType} failed on ${parsed.path || 'record'}: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3F5F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full surface-card p-8 space-y-5">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment"
              className="w-11 h-11 rounded-xl object-cover ring-1 ring-[#00B4FF]/45 shadow-sm"
            />
            <div>
              <h1 className="text-xl font-semibold text-[#0F172A]">Something went wrong</h1>
              <p className="mt-2 text-sm text-[#475569] leading-relaxed">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl btn-primary-modern cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload RuffNeck Entertainment App</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
