import React from 'react';
import { RotateCcw } from 'lucide-react';
import BlurText from './reactbits/BlurText';
import GlareHover from './reactbits/GlareHover';
import StatusMark from './reactbits/StatusMark';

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
        <div className="min-h-dvh flex items-center justify-center bg-[#FAF8F3] text-[#141820] px-4">
          <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E6E1D6] rounded-3xl p-6 text-center space-y-4 shadow-xl shadow-stone-900/5">
            <div className="h-14 w-14 rounded-2xl bg-rose-50 border border-rose-200 text-[#DC2626] flex items-center justify-center mx-auto">
              <StatusMark status="failed" errorColor="#DC2626" size={32} />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-[#141820]">
                <BlurText text="Something went wrong" trigger="load" delay={25} stepDuration={0.22} />
              </h1>
              <p className="text-xs text-[#475569] mt-1">
                The portal encountered an unexpected error. Your saved data is safe—reload to
                continue.
              </p>
            </div>
            <GlareHover
              width="100%"
              borderRadius="0.75rem"
              borderColor="transparent"
              background="transparent"
              glareColor="#FBBF24"
              glareOpacity={0.22}
            >
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] py-3 rounded-xl bg-[#141820] hover:bg-[#1E293B] text-[#FAF8F3] text-sm font-bold transition cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-[#D97706]" />
                Reload Portal
              </button>
            </GlareHover>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
