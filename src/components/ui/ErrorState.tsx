import React from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Ocorreu um erro ao carregar os dados',
  message,
  onRetry,
  className = '',
}) => {
  return (
    <div className={`p-6 sm:p-8 text-center rounded-2xl border border-rose-500/25 bg-rose-500/10 flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}>
      <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
        <AlertOctagon size={24} />
      </div>

      <h4 className="text-sm sm:text-base font-bold text-[var(--fg)] mb-1">
        {title}
      </h4>

      <p className="text-xs sm:text-sm text-[var(--fg-secondary)] max-w-sm mb-5 leading-relaxed">
        {message}
      </p>

      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RotateCcw size={14} />}
          className="border-rose-500/40 hover:bg-rose-500/15 text-rose-700 dark:text-rose-300"
        >
          Tentar Novamente
        </Button>
      )}
    </div>
  );
};
