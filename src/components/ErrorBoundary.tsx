import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    isQuotaError: false,
    isPermissionError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    const raw = error.message || 'Terjadi kesalahan pada aplikasi.';
    const isQuotaError = /quota exceeded/i.test(raw);
    const isPermissionError = /missing or insufficient permissions|permission_denied/i.test(raw);
    let readable = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `${parsed.error} (${parsed.operationType || 'operasi'} pada ${parsed.path || '-'})`;
      }
    } catch {
      // Keep original message
    }
    return {
      hasError: true,
      errorMessage: readable,
      isQuotaError,
      isPermissionError,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  private handleReset = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
      isPermissionError: false,
    });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F9] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-lg p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <h1 className="text-base font-semibold text-[#0F172A]">
                  {this.state.isQuotaError
                    ? 'Kuota Penyimpanan Harian Tercapai'
                    : this.state.isPermissionError
                      ? 'Akses Ditolak'
                      : 'Terjadi Kendala Aplikasi'}
                </h1>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                  {this.state.isQuotaError
                    ? 'Kuota harian gratis Firestore telah habis dan akan direset besok tengah malam waktu Pasifik.'
                    : this.state.isPermissionError
                      ? 'Pastikan Anda sudah masuk menggunakan akun Google terverifikasi yang memiliki akses ke data ini.'
                      : 'Halaman mengalami kendala saat memuat atau menyimpan data. Silakan muat ulang.'}
                </p>
                <p className="mt-3 text-xs font-mono text-[#64748B] break-words bg-[#F6F8F9] border border-[#E2E8F0] rounded p-2.5">
                  {this.state.errorMessage}
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={this.handleReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Coba Lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Muat Ulang
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
