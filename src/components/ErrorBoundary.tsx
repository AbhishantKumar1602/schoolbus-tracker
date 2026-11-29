import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export function scrubPii(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/(?:\+?\d[\d\s()-]{7,}\d)/g, '[REDACTED_PHONE]')
    .replace(/-?\d{1,2}\.\d{2,},\s*-?\d{1,3}\.\d{2,}/g, '[REDACTED_GPS]');
}

/**
 * SEC-09: Strip free-text error messages (which may contain student names, addresses,
 * or admission numbers) and keep only safe structural stack frames (file/line/col).
 */
export function sanitizeStackTrace(stack: string): string {
  return stack
    .split('\n')
    .slice(1, 12)
    .map((line) => scrubPii(line.trim()))
    .join('\n')
    .slice(0, 1000);
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.name || 'ApplicationError',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const reportUrl = (import.meta.env.VITE_ERROR_REPORT_URL as string | undefined)?.trim();
    if (!reportUrl || !reportUrl.startsWith('https://')) return;
    fetch(reportUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'schoolbus-portal',
        errorName: error?.name || 'Error',
        stack: sanitizeStackTrace(error?.stack || ''),
        componentStack: sanitizeStackTrace(info?.componentStack || ''),
        path: window.location.pathname === '/' ? '/' : '/[school-portal]',
        timestamp: new Date().toISOString(),
      }),
    }).catch(() => {});
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-slate-50 px-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 text-center space-y-4 shadow-sm">
            <div className="h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">Something went wrong</h1>
              <p className="text-xs text-slate-500 mt-1">
                The portal encountered an unexpected error. Your saved data is safe—reload to
                continue.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Portal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
