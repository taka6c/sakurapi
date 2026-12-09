import { Component } from 'react';
import { formatErrorLogsReport, recordErrorLog } from '../lib/errorTracker.js';
import { lockVault } from '../lib/securityVault.js';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      copied: false
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi gangguan saat merender tampilan.'
    };
  }

  componentDidCatch(error, errorInfo) {
    recordErrorLog('ReactErrorBoundary', error, {
      extra: errorInfo?.componentStack || ''
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleLockAndReload = () => {
    try {
      lockVault();
    } catch {
      // ignore
    }
    window.location.reload();
  };

  handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(formatErrorLogsReport());
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    } catch {
      // ignore clipboard permission error
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-dvh flex items-center justify-center px-4 py-8"
        style={{ backgroundColor: '#080D1A', color: '#F8FAFC' }}
      >
        <div
          className="w-full max-w-md rounded-3xl p-6 sm:p-7 border space-y-4"
          style={{ backgroundColor: '#111827', borderColor: '#334155' }}
        >
          <h1 className="font-display font-bold text-lg text-rose-400">
            Aplikasi Mengalami Gangguan Tampilan
          </h1>
          <p className="text-xs leading-relaxed text-slate-300">
            Data keuangan dan brankas terenkripsi Anda tetap aman di perangkat. Silakan muat ulang halaman atau salin log diagnostik untuk diperiksa.
          </p>
          <div
            className="rounded-2xl p-3 text-xs font-mono break-words border"
            style={{ backgroundColor: '#0B1220', borderColor: '#334155', color: '#FCA5A5' }}
          >
            {this.state.errorMessage}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white"
              style={{ backgroundColor: '#10B981' }}
            >
              Muat Ulang Aplikasi
            </button>
            <button
              type="button"
              onClick={this.handleLockAndReload}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-600 text-slate-200"
            >
              Kunci Brankas &amp; Ulangi
            </button>
            <button
              type="button"
              onClick={this.handleCopyDiagnostics}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-600 text-slate-200"
            >
              {this.state.copied ? 'Log Tersalin' : 'Salin Log Error'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
