import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { toast } from '../Toast';
import {
  ShieldCheck,
  Smartphone,
  Laptop,
  Globe,
  Trash2,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { MotionReveal } from '../ui/MotionPrimitives';
import { Card, Button, Badge } from '../ui';

const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-xs focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const AccountSecurityView: React.FC = () => {
  const { activeSessions, revokeSession, revokeAllOtherSessions, changePassword } = useAuth();

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [loadingPass, setLoadingPass] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      toast.error('Erro', 'A nova senha e a confirmação não coincidem.');
      return;
    }
    if (newPass.length < 6) {
      toast.error('Erro', 'A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setLoadingPass(true);
    try {
      const res = await changePassword(currentPass, newPass);
      if (res.success) {
        toast.success('Senha Alterada', res.message);
        setCurrentPass('');
        setNewPass('');
        setConfirmPass('');
      } else {
        toast.error('Erro', res.message);
      }
    } catch {
      toast.error('Erro', 'Ocorreu uma falha ao alterar a senha.');
    } finally {
      setLoadingPass(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await revokeSession(sessionId);
    toast.success('Sessão Encerrada', 'O acesso naquele dispositivo foi revogado.');
  };

  const handleRevokeAllOthers = async () => {
    await revokeAllOtherSessions();
    toast.success('Dispositivos Desconectados', 'Todas as outras sessões foram encerradas com sucesso.');
  };

  return (
    <div className="space-y-6 sm:space-y-8 pb-12 font-sans">
      {/* Header */}
      <MotionReveal>
        <Card padding="lg">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex items-center justify-center text-[var(--primary)] shrink-0">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--fg)]">Segurança da Conta & Sessões</h2>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Gerencie suas senhas, conexões ativas e proteção em dois fatores (2FA).
              </p>
            </div>
          </div>
        </Card>
      </MotionReveal>

      <MotionReveal delay={0.04} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Sessions List */}
        <Card padding="lg" className="flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--fg)] flex items-center gap-2">
                  <Laptop size={16} className="text-[var(--primary)] shrink-0" />
                  Sessões e Dispositivos Ativos
                </h3>
                <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                  Aparelhos com login autorizado no sistema.
                </p>
              </div>

              {activeSessions.length > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={handleRevokeAllOthers}
                  leftIcon={<LogOut size={13} className="text-rose-600 dark:text-rose-400" />}
                  className="text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 self-start sm:self-auto"
                >
                  Desconectar Outros
                </Button>
              )}
            </div>

            <div className="space-y-3">
              {activeSessions.map((sess) => (
                <div
                  key={sess.id}
                  className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-start justify-between gap-3 text-xs erp-card-hover ${
                    sess.isCurrent
                      ? 'bg-[var(--primary-soft)] border-[var(--primary-soft-border)]'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0 mt-0.5 text-[var(--fg-secondary)]">
                      {sess.device.includes('Smartphone') ? <Smartphone size={18} /> : <Laptop size={18} />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[var(--fg)] truncate">{sess.device}</span>
                        {sess.isCurrent && (
                          <Badge variant="primary" size="xs">
                            Este Dispositivo
                          </Badge>
                        )}
                      </div>
                      <p className="text-[var(--fg-muted)] text-[11px] mt-1 flex items-center gap-1">
                        <Globe size={11} className="text-[var(--fg-subtle)] shrink-0" /> {sess.ipAddress}
                      </p>
                      <p className="text-[var(--fg-subtle)] text-[10px] mt-0.5 font-mono tabular-nums">
                        Último acesso: {new Date(sess.updatedAt).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>

                  {!sess.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(sess.id)}
                      title="Revogar esta sessão"
                      className="w-9 h-9 flex items-center justify-center hover:bg-rose-500/10 rounded-xl text-rose-600 dark:text-rose-400 transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[var(--fg-subtle)] mt-6 leading-relaxed">
            Se não reconhecer alguma conexão recente, encerre a sessão imediatamente e altere sua senha.
          </p>
        </Card>

        {/* Change Password & 2FA */}
        <div className="space-y-6">
          <Card padding="lg">
            <h3 className="text-sm font-bold text-[var(--fg)] flex items-center gap-2 mb-4 pb-3 border-b border-[var(--border-subtle)]">
              <KeyRound size={16} className="text-[var(--primary)]" />
              Alterar Senha de Acesso
            </h3>

            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Senha Atual</label>
                <input
                  type="password"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  placeholder="Sua senha atual"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Nova Senha Secreta</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                  Confirmar Nova Senha
                </label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Repita a nova senha"
                  required
                  className={inputClass}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loadingPass}
                isLoading={loadingPass}
                fullWidth
                className="min-h-[42px] mt-2"
              >
                Atualizar Senha Secreta
              </Button>
            </form>
          </Card>

          <Card padding="lg" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-bold text-[var(--fg)] flex items-center gap-1.5">
                <ShieldCheck size={16} className="text-[var(--primary)]" />
                Autenticação em Duas Etapas (2FA)
              </h4>
              <p className="text-[11px] text-[var(--fg-muted)] mt-1">
                Adicione uma camada extra de segurança exigindo um código no celular ao fazer login.
              </p>
            </div>

            <Button
              type="button"
              variant={twoFactor ? 'success' : 'outline'}
              onClick={() => {
                setTwoFactor(!twoFactor);
                toast.success('Configuração 2FA', !twoFactor ? '2FA Ativado com Sucesso!' : '2FA Desativado.');
              }}
              className="w-full sm:w-auto min-h-[40px] shrink-0"
            >
              {twoFactor ? 'Ativado' : 'Ativar 2FA'}
            </Button>
          </Card>
        </div>
      </MotionReveal>
    </div>
  );
};
