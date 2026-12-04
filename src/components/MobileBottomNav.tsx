import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  TrendingUp,
  Grid,
  Layers,
  DollarSign,
  Users,
  FileText,
  Hammer,
  ShoppingBag,
  Settings,
  X,
  Plus,
  Wand2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';

interface MobileBottomNavProps {
  currentView: string;
  onViewChange: (view: string, params?: Record<string, any>) => void;
  onQuickAction?: (actionType: 'order' | 'client' | 'product' | 'quote') => void;
}

interface MobileModuleItem {
  id: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  color: string;
}

interface MobileModuleGroup {
  id: string;
  title: string;
  items: MobileModuleItem[];
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onViewChange,
  onQuickAction,
}) => {
  const [showModulesSheet, setShowModulesSheet] = useState(false);
  const { user: authUser } = useAuth();
  const { canAccessModule } = usePermissions();

  const hasAuthContextUser = Boolean(authUser);
  const canViewModule = (moduleId: string): boolean => {
    if (moduleId === 'settings') return true;
    if (!hasAuthContextUser) return true;
    return canAccessModule(moduleId);
  };

  const leftTabs = [
    {
      id: 'dashboard',
      label: 'Início',
      icon: LayoutDashboard,
      isActive: currentView === 'dashboard',
    },
    {
      id: 'orders',
      label: 'Pedidos',
      icon: ShoppingCart,
      isActive: currentView === 'orders' || currentView === 'quotes',
    },
  ].filter((t) => canViewModule(t.id));

  const rightTabs = [
    {
      id: 'inventory',
      label: 'Estoque',
      icon: Package,
      isActive: currentView === 'inventory' || currentView === 'purchases',
    },
    {
      id: 'financial',
      label: 'Financeiro',
      icon: TrendingUp,
      isActive: currentView === 'financial',
    },
  ].filter((t) => canViewModule(t.id));

  const moduleGroups: MobileModuleGroup[] = [
    {
      id: 'overview',
      title: 'Principal',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          desc: 'KPIs e visão geral',
          icon: LayoutDashboard,
          color: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
        },
      ],
    },
    {
      id: 'operations',
      title: 'Operação & Vendas',
      items: [
        {
          id: 'orders',
          label: 'Pedidos',
          desc: 'Gestão de encomendas',
          icon: ShoppingCart,
          color: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
        },
        {
          id: 'production',
          label: 'Produção',
          desc: 'Fila e cronômetros',
          icon: Hammer,
          color: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
        },
        {
          id: 'quotes',
          label: 'Orçamentos',
          desc: 'Simulações e propostas',
          icon: FileText,
          color: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
        },
        {
          id: 'clients',
          label: 'Clientes',
          desc: 'Histórico e contatos',
          icon: Users,
          color: 'bg-blue-500/12 text-blue-600 dark:text-blue-400 border-blue-500/25',
        },
      ],
    },
    {
      id: 'catalog',
      title: 'Produtos & Suprimentos',
      items: [
        {
          id: 'products',
          label: 'Produtos',
          desc: 'Catálogo e composição',
          icon: Layers,
          color: 'bg-purple-500/12 text-purple-600 dark:text-purple-400 border-purple-500/25',
        },
        {
          id: 'pricing',
          label: 'Precificação',
          desc: 'Simulador de margens',
          icon: DollarSign,
          color: 'bg-teal-500/12 text-teal-600 dark:text-teal-400 border-teal-500/25',
        },
        {
          id: 'inventory',
          label: 'Estoque',
          desc: 'Saldos e insumos',
          icon: Package,
          color: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
        },
        {
          id: 'purchases',
          label: 'Compras',
          desc: 'Reposição de estoque',
          icon: ShoppingBag,
          color: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
        },
        {
          id: 'studio-admin',
          label: 'Studio Virtual',
          desc: 'Ateliê 3D dos clientes',
          icon: Wand2,
          color: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
        },
      ],
    },
    {
      id: 'management',
      title: 'Gestão & Sistema',
      items: [
        {
          id: 'financial',
          label: 'Financeiro',
          desc: 'Caixa, DRE e PIX',
          icon: TrendingUp,
          color: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
        },
        {
          id: 'settings',
          label: 'Configurações',
          desc: 'Identidade, tema, perfil e segurança',
          icon: Settings,
          color: 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] border-[var(--border)]',
        },
      ],
    },
  ];

  const visibleGroups = moduleGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((m) => canViewModule(m.id)),
    }))
    .filter((group) => group.items.length > 0);

  const isSecondaryActive = !['dashboard', 'orders', 'inventory', 'financial'].includes(currentView);

  const handleSelectModule = (id: string) => {
    onViewChange(id);
    setShowModulesSheet(false);
  };

  return (
    <>
      {showModulesSheet && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end print:hidden">
          <div
            className="fixed inset-0 bg-[var(--overlay)] backdrop-blur-sm transition-opacity"
            onClick={() => setShowModulesSheet(false)}
          />
          <div className="relative z-10 bg-[var(--surface)] text-[var(--fg)] border-t border-[var(--border)] rounded-t-3xl shadow-[var(--shadow-elevated)] max-h-[86dvh] flex flex-col overflow-hidden animate-slide-in-up pb-safe">
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-[var(--border-strong)]" />
            </div>

            <div className="px-5 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                  Módulos do Sistema
                </h3>
                <p className="text-[11px] text-[var(--fg-muted)]">
                  Crie lançamentos rápidos ou navegue por área operacional
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModulesSheet(false)}
                className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center cursor-pointer active:scale-95"
                aria-label="Fechar menu de módulos"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-5 flex-1">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] block mb-3 px-1">
                  Ações Rápidas
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    {
                      action: 'order' as const,
                      label: 'Pedido',
                      icon: ShoppingCart,
                      tone: 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]',
                    },
                    {
                      action: 'quote' as const,
                      label: 'Orçar',
                      icon: FileText,
                      tone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
                    },
                    {
                      action: 'product' as const,
                      label: 'Produto',
                      icon: Sparkles,
                      tone: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
                    },
                    {
                      action: 'client' as const,
                      label: 'Cliente',
                      icon: Users,
                      tone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
                    },
                  ].map((qa) => {
                    const QaIcon = qa.icon;
                    return (
                      <button
                        key={qa.action}
                        type="button"
                        onClick={() => {
                          onQuickAction?.(qa.action);
                          setShowModulesSheet(false);
                        }}
                        className="flex flex-col items-center gap-1.5 p-1.5 rounded-2xl active:scale-95 transition-transform cursor-pointer"
                      >
                        <div className={`w-12 h-12 rounded-full border flex items-center justify-center shadow-xs ${qa.tone}`}>
                          <QaIcon size={19} />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--fg)] truncate">
                          {qa.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                {visibleGroups.map((group) => (
                  <div key={group.id}>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] block mb-2 px-1">
                      {group.title}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {group.items.map((mod) => {
                        const Icon = mod.icon;
                        const active = currentView === mod.id;
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => handleSelectModule(mod.id)}
                            className={`p-3 rounded-2xl border text-left transition-all flex items-start gap-2.5 cursor-pointer active:scale-98 min-h-[60px] ${
                              active
                                ? 'bg-[var(--primary-soft)] border-[var(--primary)] ring-1 ring-[var(--primary-soft-border)] shadow-xs'
                                : 'bg-[var(--surface-subtle)] border-[var(--border)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${mod.color}`}>
                              <Icon size={17} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate text-[var(--fg)]">
                                {mod.label}
                              </p>
                              <p className="text-[10px] text-[var(--fg-muted)] truncate mt-0.5">
                                {mod.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Navegação inferior mobile"
        className="fixed bottom-0 sm:bottom-3 left-0 sm:left-4 right-0 sm:right-4 z-30 lg:hidden sm:max-w-lg sm:mx-auto glass-nav rounded-t-3xl sm:rounded-full pb-safe print:hidden"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1.5">
          {leftTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowModulesSheet(false);
                  onViewChange(tab.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 h-full relative transition-colors cursor-pointer select-none active:scale-95 ${
                  tab.isActive
                    ? 'text-[var(--primary)] font-bold'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)] font-medium'
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    tab.isActive ? 'bg-[var(--primary-soft)] text-[var(--primary)] shadow-2xs' : ''
                  }`}
                >
                  <Icon size={18} strokeWidth={tab.isActive ? 2.4 : 2} />
                </div>
                <span className="text-[10px] leading-none tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}

          <div className="flex items-center justify-center col-start-3">
            <button
              type="button"
              onClick={() => setShowModulesSheet((prev) => !prev)}
              aria-label="Abrir central de módulos e ações rápidas"
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer select-none active:scale-95 ${
                showModulesSheet || isSecondaryActive
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-md ring-4 ring-[var(--ring)]'
                  : 'bg-[var(--secondary)] text-[var(--secondary-foreground)] shadow-md border border-[var(--border)]'
              }`}
            >
              {showModulesSheet ? (
                <X size={20} strokeWidth={2.4} />
              ) : isSecondaryActive ? (
                <Grid size={19} strokeWidth={2.3} />
              ) : (
                <Plus size={22} strokeWidth={2.4} />
              )}
            </button>
          </div>

          {rightTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowModulesSheet(false);
                  onViewChange(tab.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 h-full relative transition-colors cursor-pointer select-none active:scale-95 ${
                  tab.isActive
                    ? 'text-[var(--primary)] font-bold'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)] font-medium'
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    tab.isActive ? 'bg-[var(--primary-soft)] text-[var(--primary)] shadow-2xs' : ''
                  }`}
                >
                  <Icon size={18} strokeWidth={tab.isActive ? 2.4 : 2} />
                </div>
                <span className="text-[10px] leading-none tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
