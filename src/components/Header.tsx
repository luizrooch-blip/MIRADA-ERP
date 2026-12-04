import React, { useState, useEffect } from 'react';
import { useDb } from '../context/DbContext';
import { useAuth } from '../hooks/useAuth';
import { useSubscription } from '../hooks/useSubscription';
import { BrandMark } from './ui/BrandMark';
import {
  Menu,
  Home,
  Bell,
  LogOut,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Info,
  Sparkles,
  Sun,
  Moon,
  Search,
} from 'lucide-react';
import { CommandPalette } from './CommandPalette';

interface HeaderProps {
  onMenuToggle: () => void;
  currentView: string;
  onViewChange: (view: string, params?: Record<string, any>) => void;
  onQuickAction?: (actionType: 'order' | 'client' | 'product' | 'quote') => void;
}

export const Header: React.FC<HeaderProps> = ({
  onMenuToggle,
  currentView,
  onViewChange,
}) => {
  const {
    notifications,
    toggleNotificationRead,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearNotification,
    clearAllNotifications,
    settings,
    updateSettings,
    logout: dbLogout,
  } = useDb();
  const { logout: authLogout } = useAuth();
  const { isExpired } = useSubscription();

  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [loggingOut, setLoggingOut] = useState(false);

  const isDark = settings?.theme === 'dark';
  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
  const brandTagline = settings?.systemTagline?.trim() || 'ERP Artesanal';

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleToggleTheme = () => {
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if (authLogout) await authLogout();
    } catch (e) {
      console.error(e);
    } finally {
      if (dbLogout) dbLogout();
      setLoggingOut(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filteredNotifications = notifications.filter((n) => {
    if (notifFilter === 'unread') return !n.read;
    if (notifFilter === 'read') return n.read;
    return true;
  });

  return (
    <>
      <header className="h-14 sm:h-16 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30 print:hidden transition-colors">
        {/* Left Area: Mobile Drawer Toggle + Institutional Identification + Home */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onMenuToggle}
            className="w-10 h-10 -ml-1 rounded-xl hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center lg:hidden cursor-pointer shrink-0 active:scale-95 transition-colors"
            aria-label="Abrir menu lateral"
          >
            <Menu size={20} />
          </button>

          <button
            type="button"
            onClick={() => onViewChange('dashboard')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group shrink-0"
            title={`${brandName} · ${brandTagline}`}
          >
            <div className="lg:hidden">
              <BrandMark
                logo={settings?.logo}
                brandIcon={settings?.brandIcon}
                name={brandName}
                size="xs"
                variant="solid"
              />
            </div>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold tracking-tight text-[var(--fg)] truncate max-w-[190px] whitespace-nowrap">
                {brandName}
              </span>
              <span className="hidden xl:inline text-[var(--fg-subtle)]" aria-hidden="true">·</span>
              <span className="hidden xl:inline text-[11px] font-mono font-semibold text-[var(--primary)] truncate max-w-[180px] whitespace-nowrap">
                {brandTagline}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onViewChange('dashboard')}
            aria-label="Ir para o Início (Dashboard)"
            title="Ir para o Início (Dashboard)"
            className={`hidden md:inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border text-xs font-semibold transition-all cursor-pointer select-none whitespace-nowrap shrink-0 active:scale-[0.98] ${
              currentView === 'dashboard'
                ? 'bg-[var(--primary-soft)] border-[var(--primary-soft-border)] text-[var(--fg)]'
                : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border-[var(--border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]'
            }`}
          >
            <Home
              size={14}
              className={currentView === 'dashboard' ? 'text-[var(--primary)] shrink-0' : 'text-[var(--fg-muted)] shrink-0'}
            />
            <span>Início</span>
          </button>
        </div>

        {/* Right Area: Search Trigger, Theme Toggle, Notifications & Logout */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!settings?.firstSetup && (
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              className="min-h-[38px] px-2.5 sm:px-3 inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Busca rápida (Ctrl+K)"
              aria-label="Busca rápida"
            >
              <Search size={15} className="shrink-0" />
              <span className="hidden md:inline">Buscar...</span>
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-subtle)]">
                ⌘K
              </kbd>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleTheme}
            className="min-h-[38px] w-[38px] sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] hover:text-[var(--fg)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
            title={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
            aria-label={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          >
            {isDark ? (
              <Sun size={16} className="text-[var(--primary)] shrink-0" />
            ) : (
              <Moon size={16} className="text-[var(--fg-muted)] shrink-0" />
            )}
            <span className="hidden xl:inline">{isDark ? 'Claro' : 'Escuro'}</span>
          </button>

          {!settings?.firstSetup && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((prev) => !prev)}
                className={`min-h-[38px] px-2.5 sm:px-3 flex items-center justify-center gap-2 rounded-xl border transition-all cursor-pointer relative active:scale-95 whitespace-nowrap shrink-0 ${
                  showNotifications
                    ? 'bg-[var(--primary-soft)] border-[var(--primary-soft-border)] text-[var(--fg)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                }`}
                aria-label="Central de notificações"
                title="Notificações e alertas do sistema"
              >
                <Bell size={16} className="shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold">
                  Notificações
                </span>
                {unreadCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center leading-none">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)} />
                  <div className="fixed sm:absolute top-14 sm:top-auto left-3 sm:left-auto right-3 sm:right-0 mt-2 sm:w-96 max-w-[calc(100vw-24px)] bg-[var(--popover)] text-[var(--popover-foreground)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-elevated)] p-4 z-50 animate-slide-in-up">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-xs text-[var(--fg)] uppercase tracking-wider">
                        Notificações
                      </h3>
                      <span className="text-[var(--primary)] text-[11px] font-bold font-mono tabular-nums">
                        {unreadCount} não lidas
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 mb-3 text-xs gap-2">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setNotifFilter('all')}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                            notifFilter === 'all'
                              ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                              : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          Todas
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifFilter('unread')}
                          className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${
                            notifFilter === 'unread'
                              ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                              : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          Não Lidas
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--fg-muted)] font-bold">
                        <button
                          type="button"
                          onClick={() => markAllNotificationsAsRead()}
                          className="hover:text-[var(--primary)] transition-colors cursor-pointer"
                        >
                          Marcar lidas
                        </button>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => clearAllNotifications()}
                          className="hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          Limpar tudo
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5 max-h-85 overflow-y-auto pr-1">
                      {filteredNotifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.read && markNotificationAsRead(n.id)}
                          className={`p-2.5 rounded-xl border text-xs transition-all relative cursor-pointer group ${
                            n.read
                              ? 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-[var(--fg-muted)]'
                              : 'bg-[var(--primary-soft)] border-[var(--primary-soft-border)] text-[var(--fg)] font-medium shadow-xs'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 pr-8">
                            <span className="mt-0.5 leading-none shrink-0 select-none">
                              {n.type === 'success' ? (
                                <CheckCircle2 size={16} className="text-emerald-500 inline" />
                              ) : n.type === 'low_stock' ? (
                                <AlertTriangle size={16} className="text-amber-500 inline" />
                              ) : n.type === 'critical_stock' ? (
                                <AlertCircle size={16} className="text-rose-500 inline" />
                              ) : (
                                <Info size={16} className="text-sky-500 inline" />
                              )}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs ${n.read ? 'text-[var(--fg-secondary)]' : 'text-[var(--fg)] font-bold'}`}>
                                {n.title}
                              </p>
                              <p className="text-[11px] text-[var(--fg-muted)] mt-0.5 leading-relaxed break-words">
                                {n.message}
                              </p>
                              <span className="text-[9px] text-[var(--fg-subtle)] font-mono tabular-nums mt-1 block">
                                {new Date(n.date).toLocaleDateString('pt-BR')}{' '}
                                {new Date(n.date).toLocaleTimeString('pt-BR', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>

                          <div className="absolute bottom-2.5 right-2 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleNotificationRead(n.id);
                              }}
                              title={n.read ? 'Marcar como não lida' : 'Marcar como lida'}
                              className="p-1.5 sm:p-1 rounded bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] transition-colors cursor-pointer"
                            >
                              {n.read ? <EyeOff size={11} /> : <Eye size={11} />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearNotification(n.id);
                              }}
                              title="Excluir"
                              className="p-1.5 sm:p-1 rounded bg-[var(--surface)] hover:bg-rose-500/15 text-[var(--fg-muted)] hover:text-rose-500 border border-[var(--border)] transition-colors cursor-pointer"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {filteredNotifications.length === 0 && (
                        <div className="py-8 text-center text-[var(--fg-muted)]">
                          <p className="text-xs">
                            Nenhuma notificação por aqui!{' '}
                            <Sparkles size={12} className="text-[var(--primary)] inline ml-1" />
                          </p>
                          <p className="text-[10px] mt-1">Sua caixa de mensagens está limpa.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Encerrar sessão com segurança"
            title="Encerrar sessão com segurança"
            className="min-h-[38px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-rose-500/10 hover:border-rose-500/30 text-[var(--fg-secondary)] hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-all cursor-pointer select-none whitespace-nowrap shrink-0 active:scale-[0.98] disabled:opacity-60"
          >
            <LogOut size={15} className="shrink-0" />
            <span className="hidden min-[420px]:inline">Sair</span>
          </button>
        </div>
      </header>

      <CommandPalette
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        onNavigate={(view, params) => onViewChange(view, params)}
      />

      {isExpired && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-600/30 sticky top-14 sm:top-16 z-20 shadow-xs print:hidden animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-slate-950 shrink-0" />
            <span>
              <strong>Assinatura Vencida · Modo Limitado:</strong> Sua assinatura de 30 dias expirou. Seus dados estão 100% seguros e preservados, mas novas inserções estão pausadas até a renovação.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onViewChange('settings', { tab: 'subscription' })}
            className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shrink-0 transition-colors cursor-pointer shadow-sm self-start sm:self-auto"
          >
            Renovar Assinatura
          </button>
        </div>
      )}
    </>
  );
};
