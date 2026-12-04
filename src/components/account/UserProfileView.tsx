import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useDb } from '../../context/DbContext';
import { usePermissions } from '../../hooks/usePermissions';
import { toast } from '../Toast';
import { formatDateBR } from '../../utils/date';
import {
  User,
  Mail,
  Phone,
  Building2,
  Camera,
  ShieldCheck,
  CheckCircle2,
  Save,
  KeyRound,
  Smartphone,
  Laptop,
  Globe,
  Trash2,
  LogOut,
  Lock,
  UserCheck,
} from 'lucide-react';
import { MotionReveal } from '../ui/MotionPrimitives';
import { Card, Button, Badge } from '../ui';

const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const UserProfileView: React.FC = () => {
  const { user, updateProfile, activeSessions, revokeSession, revokeAllOtherSessions, changePassword } = useAuth();
  const { settings } = useDb();
  const { permissions } = usePermissions();

  const brandName = settings?.nomeFantasia || settings?.companyName || 'Sistema ERP';

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl || '');
  const [isSaving, setIsSaving] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [loadingPass, setLoadingPass] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);

  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'permissions'>('profile');

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile({
        name,
        email,
        phone,
        companyName,
        photoUrl,
      });
      toast.success('Perfil Atualizado', 'Seus dados foram salvos com sucesso.');
    } catch {
      toast.error('Erro', 'Não foi possível salvar as alterações do perfil.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPhotoUrl(url);
    }
  };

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
    <div className="space-y-6 sm:space-y-8 pb-12 font-sans select-none">
      {/* Profile & Security Main Header */}
      <MotionReveal>
        <Card padding="lg">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-5 sm:gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
              <div className="relative group">
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-[var(--primary-soft-border)] shadow-md bg-[var(--surface-subtle)] flex items-center justify-center">
                  {photoUrl ? (
                    <img src={photoUrl} alt={name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <User size={40} className="text-[var(--fg-subtle)]" />
                  )}
                </div>
                <label
                  className="absolute bottom-0 right-0 p-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-full cursor-pointer shadow-md hover:bg-[var(--primary-hover)] transition-all"
                  title="Alterar foto"
                >
                  <Camera size={14} />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarSelect} />
                </label>
              </div>

              <div className="text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h2 className="text-xl sm:text-2xl font-black text-[var(--fg)]">{user?.name}</h2>
                  <Badge variant="primary" size="xs">
                    {user?.roleLabel || user?.role || 'Usuário'}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--fg-muted)] mt-1">{user?.email}</p>
                <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5 font-mono tabular-nums">
                  Membro desde {user?.createdAt ? formatDateBR(user.createdAt, 'Hoje') : 'Hoje'}
                </p>
              </div>
            </div>

            {/* Sub-navigation tabs */}
            <div className="w-full lg:w-auto flex items-center gap-1.5 bg-[var(--surface-subtle)] p-1.5 rounded-2xl border border-[var(--border)] text-xs font-bold overflow-x-auto no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'profile'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <UserCheck size={14} />
                <span>Dados Pessoais</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'security'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <ShieldCheck size={14} />
                <span>Segurança & Sessões</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('permissions')}
                className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'permissions'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <Lock size={14} />
                <span>Permissões (RBAC)</span>
              </button>
            </div>
          </div>
        </Card>
      </MotionReveal>

      {/* Tab 1: Dados Pessoais */}
      {activeTab === 'profile' && (
        <MotionReveal delay={0.04}>
          <Card padding="lg">
            <h3 className="text-base font-bold text-[var(--fg)] mb-6 pb-3 border-b border-[var(--border-subtle)] flex items-center gap-2">
              <User size={18} className="text-[var(--primary)]" />
              Informações Pessoais & do Ateliê
            </h3>

            <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-4xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5 flex items-center gap-1.5">
                    <User size={13} className="text-[var(--primary)]" /> Nome Completo *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5 flex items-center gap-1.5">
                    <Mail size={13} className="text-[var(--primary)]" /> Endereço de E-mail *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5 flex items-center gap-1.5">
                    <Phone size={13} className="text-[var(--primary)]" /> Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-8888"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5 flex items-center gap-1.5">
                    <Building2 size={13} className="text-[var(--primary)]" /> Nome da Empresa / Ateliê
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={`Ex: ${brandName}`}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSaving}
                  isLoading={isSaving}
                  leftIcon={<Save size={15} />}
                  className="w-full sm:w-auto min-h-[42px]"
                >
                  Salvar Dados do Perfil
                </Button>
              </div>
            </form>
          </Card>
        </MotionReveal>
      )}

      {/* Tab 2: Segurança */}
      {activeTab === 'security' && (
        <MotionReveal delay={0.04} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card padding="lg" className="flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <h3 className="text-sm font-bold text-[var(--fg)] flex items-center gap-2">
                    <Laptop size={16} className="text-[var(--primary)] shrink-0" />
                    Sessões e Dispositivos Conectados
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                    Aparelhos com login ativo e autorizado no sistema.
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
                        title="Encerrar esta sessão"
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
                  <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                    Nova Senha Secreta
                  </label>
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
                  Exija confirmação via dispositivo seguro ao acessar.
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
      )}

      {/* Tab 3: Permissões */}
      {activeTab === 'permissions' && (
        <MotionReveal delay={0.04}>
          <Card padding="lg">
            <h3 className="text-sm font-bold text-[var(--fg)] mb-4 flex items-center gap-2">
              <ShieldCheck size={16} className="text-[var(--primary)]" />
              Matriz de Permissões de Acesso (RBAC)
            </h3>
            <p className="text-xs text-[var(--fg-muted)] mb-6">
              Módulos liberados para o seu operador em <strong className="text-[var(--fg)]">{brandName}</strong>:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {Object.entries(permissions).map(([key, enabled]) => (
                <div
                  key={key}
                  className={`p-3 rounded-2xl border text-xs flex items-center justify-between erp-card-hover ${
                    enabled
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300 font-medium'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-subtle)] opacity-70'
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold truncate mr-2">{key}</span>
                  {enabled ? (
                    <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)] shrink-0">
                      Restrito
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </MotionReveal>
      )}
    </div>
  );
};
