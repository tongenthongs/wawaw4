import React, { ErrorInfo, ReactNode } from 'react';
import { RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('System Error Captured by ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b141a] text-slate-100 flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="w-full max-w-md bg-[#111b21] border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-[#00E676]/30 flex items-center justify-center text-[#00E676] mx-auto mb-4">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <h2 className="text-lg font-black text-slate-100 mb-1">Entong Store System Protection</h2>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              Sistem telah mendeteksi gangguan sementara. Halaman terlindungi dari error fatal dan server hosting tetap stabil.
            </p>

            <div className="bg-[#202c33] p-3 rounded-xl border border-slate-700/60 text-left text-[11px] font-mono text-amber-300 mb-6 max-h-24 overflow-y-auto">
              <AlertTriangle className="w-4 h-4 inline mr-1 text-amber-400" />
              {this.state.error?.message || 'Sistem dipulihkan secara otomatis'}
            </div>

            <button
              onClick={this.handleReset}
              className="w-full py-3 bg-[#00E676] hover:bg-[#00c853] text-[#111b21] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#00E676]/20 transition-all active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Sistem Entong Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
