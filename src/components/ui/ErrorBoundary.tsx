import React from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: any) {
    console.error('ErrorBoundary capturou uma falha:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetStorage = () => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToRemove = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('as_')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(k => window.localStorage.removeItem(k));
      }
    } catch (e) {
      console.warn('Could not clear localStorage:', e);
    }
    window.location.href = window.location.pathname;
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-stone-50 p-6 font-sans select-none">
          <div className="w-full max-w-lg bg-white border border-stone-200 shadow-2xl rounded-3xl p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 mb-4 shadow-sm">
              <AlertTriangle size={32} />
            </div>

            <h2 className="text-2xl font-serif font-bold text-stone-900 mb-2">
              Ateliê Sagrado ERP
            </h2>
            <p className="text-xs uppercase tracking-wider text-amber-700 font-bold mb-4 font-mono">
              Recuperação de Inicialização
            </p>

            <p className="text-sm text-stone-600 mb-6 leading-relaxed">
              O sistema encontrou uma instabilidade ao inicializar componentes locais. Você pode recarregar a página ou restaurar os dados iniciais.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <RefreshCw size={14} />
                <span>Recarregar Página</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetStorage}
                className="px-5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Restaurar Dados e Iniciar</span>
              </button>
            </div>

            {this.state.error && (
              <details className="text-left bg-stone-50 border border-stone-200 rounded-xl p-3 text-[11px] font-mono text-stone-600 overflow-auto max-h-40">
                <summary className="font-bold cursor-pointer text-stone-700">
                  Detalhes Técnicos do Erro
                </summary>
                <div className="mt-2 text-rose-700 whitespace-pre-wrap">
                  {this.state.error.toString()}
                </div>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
