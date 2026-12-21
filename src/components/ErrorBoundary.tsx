import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  variant?: 'fullscreen' | 'section';
  resetKey?: string | number;
  onGoHome?: () => void;
  homeLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Penangkap error React agar kegagalan pada salah satu modul tidak membuat
 * seluruh layar menjadi kosong tanpa jalur pemulihan.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan tampilan yang tidak terduga.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, errorInfo);
  }

  public componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else {
      window.location.hash = '#/tugas-saya';
    }
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isFullscreen = (this.props.variant ?? 'fullscreen') === 'fullscreen';
    const homeLabel =
      this.props.homeLabel ??
      (isFullscreen ? 'Kembali ke beranda' : 'Kembali ke Tugas saya');

    const card = (
      <section
        role="alert"
        aria-live="assertive"
        className="w-full max-w-lg bg-white border border-red-200 rounded-xl shadow-xs p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
            <AlertTriangle
              className="w-5 h-5 text-red-700"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Terjadi Gangguan pada Halaman Ini
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed">
              Aplikasi mengalami kendala saat menampilkan halaman. Data Anda yang
              sudah tersimpan tetap aman. Silakan coba muat ulang atau kembali
              ke halaman utama.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={isFullscreen ? this.handleReload : this.handleRetry}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{isFullscreen ? 'Muat ulang aplikasi' : 'Coba tampilkan lagi'}</span>
          </button>

          <button
            type="button"
            onClick={this.handleGoHome}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{homeLabel}</span>
          </button>
        </div>

        <details className="border-t border-slate-200 pt-3 text-sm text-slate-600">
          <summary className="cursor-pointer font-medium text-slate-700 hover:text-slate-900 min-h-[36px] flex items-center">
            Lihat detail teknis
          </summary>
          <p className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 break-words">
            {this.state.errorMessage}
          </p>
        </details>
      </section>
    );

    if (isFullscreen) {
      return (
        <main className="min-h-screen bg-[#f3f6fa] flex items-center justify-center p-4 sm:p-6">
          {card}
        </main>
      );
    }

    return (
      <div className="py-8 flex items-center justify-center">{card}</div>
    );
  }
}
