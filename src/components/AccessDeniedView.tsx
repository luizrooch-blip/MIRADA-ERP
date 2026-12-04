import React from 'react';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { Button } from './ui/Button';

interface AccessDeniedViewProps {
  moduleName?: string;
  userRole?: string;
  onGoBack: () => void;
}

export const AccessDeniedView: React.FC<AccessDeniedViewProps> = ({
  moduleName = 'este módulo',
  userRole = 'Operador',
  onGoBack,
}) => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex items-center justify-center mb-6 shadow-xs text-[var(--primary)]">
        <ShieldAlert className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[var(--surface-subtle)] text-[var(--fg-muted)] text-xs font-semibold mb-3 border border-[var(--border)]">
        <Lock className="w-3.5 h-3.5" />
        Controle de Acesso Baseado em Papéis (RBAC)
      </div>

      <h2 className="text-2xl font-bold text-[var(--fg)] tracking-tight mb-2">
        Acesso Não Permitido
      </h2>

      <p className="text-[var(--fg-muted)] text-sm leading-relaxed mb-6">
        Seu perfil atual (<span className="font-semibold text-[var(--fg)]">{userRole}</span>) não possui permissão concedida para acessar{' '}
        <span className="font-semibold text-[var(--fg)]">{moduleName}</span>. Entre em contato com o Administrador para solicitar ampliação de privilégios.
      </p>

      <Button
        variant="primary"
        size="md"
        onClick={onGoBack}
        leftIcon={<ArrowLeft className="w-4 h-4" />}
      >
        Voltar ao Painel Executivo
      </Button>
    </div>
  );
};
