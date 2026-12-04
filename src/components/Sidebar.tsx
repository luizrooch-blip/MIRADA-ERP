import React, { useState } from 'react';
import { useDb } from '../context/DbContext';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';
import { BrandMark } from './ui/BrandMark';
import {
  LayoutDashboard,
  Package,
  Layers,
  DollarSign,
  Users,
  FileText,
  ShoppingCart,
  Hammer,
  TrendingUp,
  Settings,
  X,
  ShoppingBag,
  Wand2,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  onViewChange: (view: string, params?: Record<string, any>) => void;
  isOpen: boolean;
  onClose: () => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
}

interface SidebarNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface SidebarNavGroup {
  id: string;
  title: string;
  items: SidebarNavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onViewChange,
  isOpen,
  onClose,
  isPinned = false,
  onTogglePin,
}) => {
  const { settings, user: dbUser } = useDb();
  const { user: authUser } = useAuth();
  const { canAccessModule } = usePermissions();
  const user = authUser || dbUser;
  const [isHovered, setIsHovered] = useState(false);

  const hasAuthContextUser = Boolean(authUser);
  const canViewModule = (moduleId: string): boolean => {
    if (moduleId === 'settings') return true;
    if (!hasAuthContextUser) return true;
    return canAccessModule(moduleId);
  };

  const navGroups: SidebarNavGroup[] = settings?.firstSetup
    ? [
        {
          id: 'setup',
          title: 'Configuração',
          items: [{ id: 'settings', label: 'Configuração Inicial', icon: Settings }],
        },
      ]
    : [
        {
          id: 'overview',
          title: 'Principal',
          items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
        },
        {
          id: 'operations',
          title: 'Operação & Vendas',
          items: [
            { id: 'orders', label: 'Pedidos', icon: ShoppingCart },
            { id: 'production', label: 'Produção', icon: Hammer },
            { id: 'quotes', label: 'Orçamentos', icon: FileText },
            { id: 'clients', label: 'Clientes', icon: Users },
          ],
        },
        {
          id: 'catalog',
          title: 'Produtos & Suprimentos',
          items: [
            { id: 'products', label: 'Produtos', icon: Layers },
            { id: 'pricing', label: 'Precificação', icon: DollarSign },
            { id: 'inventory', label: 'Estoque', icon: Package },
            { id: 'purchases', label: 'Compras', icon: ShoppingBag },
            { id: 'studio-admin', label: 'Studio Virtual', icon: Wand2 },
          ],
        },
        {
          id: 'management',
          title: 'Gestão & Sistema',
          items: [
            { id: 'financial', label: 'Financeiro', icon: TrendingUp },
            { id: 'settings', label: 'Configurações', icon: Settings },
          ],
        },
      ];

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canViewModule(item.id)),
    }))
    .filter((group) => group.items.length > 0);

  const handleNav = (viewId: string) => {
    onViewChange(viewId);
    onClose();
  };

  const isExpanded = isOpen || isPinned || isHovered;
  const userName = user?.name || 'Administrador';
  const userRoleLabel =
    (authUser?.roleLabel && authUser.roleLabel.trim()) ||
    (dbUser?.role && dbUser.role.trim()) ||
    'Operador';

  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
  const brandTagline = settings?.systemTagline?.trim() || 'ERP Artesanal';

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[var(--overlay)] backdrop-blur-xs z-40 lg:hidden transition-all duration-300"
        />
      )}

      <aside
        aria-label="Menu principal do ERP"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed inset-y-0 left-0 bg-[var(--surface)]/95 backdrop-blur-md border-r border-[var(--border)] z-40 transition-all duration-200 ease-out transform print:hidden flex flex-col h-full max-h-full overflow-hidden ${
          isOpen
            ? 'translate-x-0 w-72 sm:w-64 z-50 shadow-[var(--shadow-elevated)]'
            : '-translate-x-full lg:translate-x-0'
        } ${
          isExpanded
            ? 'lg:w-64 lg:shadow-[var(--shadow-elevated)]'
            : 'lg:w-20'
        } ${!isPinned && isHovered ? 'lg:z-50' : ''}`}
      >
        <div className="shrink-0 h-14 sm:h-16 flex items-center justify-between px-3.5 border-b border-[var(--border-subtle)] overflow-hidden gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark
              logo={settings?.logo}
              brandIcon={settings?.brandIcon}
              name={brandName}
              size="md"
              variant="soft"
            />

            <div
              className={`transition-all duration-200 flex-1 min-w-0 ${
                isExpanded ? 'opacity-100' : 'lg:opacity-0 lg:w-0 lg:pointer-events-none'
              }`}
            >
              <h1 className="font-sans font-bold text-sm text-[var(--fg)] tracking-tight truncate">
                {brandName}
              </h1>
              <span className="text-[10px] text-[var(--primary)] font-semibold tracking-wider uppercase font-mono block truncate">
                {brandTagline}
              </span>
            </div>
          </div>

          {isOpen && (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl hover:bg-[var(--surface-hover)] lg:hidden text-[var(--fg-muted)] hover:text-[var(--fg)] flex items-center justify-center shrink-0 cursor-pointer active:scale-95"
              aria-label="Fechar menu"
            >
              <X size={18} />
            </button>
          )}

          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              className={`hidden lg:flex w-8 h-8 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] items-center justify-center shrink-0 cursor-pointer transition-all ${
                isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none w-0 overflow-hidden'
              }`}
              title={isPinned ? 'Recolher menu lateral' : 'Fixar menu lateral aberto'}
              aria-label={isPinned ? 'Recolher menu lateral' : 'Fixar menu lateral aberto'}
            >
              {isPinned ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3 min-h-0">
          {visibleGroups.map((group, groupIndex) => (
            <div key={group.id} className="space-y-1">
              {groupIndex > 0 && !isExpanded && (
                <div className="hidden lg:block mx-3 my-1.5 border-t border-[var(--border)]" />
              )}
              {isExpanded && (
                <div className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] truncate select-none">
                  {group.title}
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`nav-item-${item.id}`}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center rounded-xl text-xs transition-all duration-150 cursor-pointer select-none overflow-hidden min-h-[44px] lg:min-h-[38px] active:scale-[0.98] ${
                      isActive
                        ? 'bg-[var(--primary-soft)] text-[var(--fg)] font-bold border border-[var(--primary-soft-border)] shadow-2xs'
                        : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] border border-transparent font-medium'
                    } ${isExpanded ? 'px-3 py-2 gap-3 justify-start' : 'lg:p-2 lg:justify-center'}`}
                    title={!isExpanded ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      size={17}
                      className={`shrink-0 transition-colors ${
                        isActive ? 'text-[var(--primary)]' : 'text-[var(--fg-subtle)]'
                      }`}
                    />
                    <span
                      className={`font-sans whitespace-nowrap truncate transition-all duration-200 ${
                        isExpanded ? 'opacity-100 block' : 'lg:opacity-0 lg:hidden lg:w-0'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-3 overflow-hidden">
          <div
            className={`flex items-center gap-2.5 ${
              isExpanded ? 'justify-start px-1' : 'lg:justify-center'
            }`}
          >
            {user?.photoUrl ? (
              <img
                src={user.photoUrl}
                alt={userName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[var(--primary-soft-border)] shrink-0 shadow-2xs"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  const parent = e.currentTarget.parentElement;
                  if (parent) {
                    const fallback = parent.querySelector('.photo-fallback') as HTMLElement;
                    if (fallback) fallback.style.display = 'flex';
                  }
                }}
              />
            ) : null}
            <div
              className={`photo-fallback w-8 h-8 rounded-full bg-[var(--primary-soft)] items-center justify-center font-bold text-[var(--primary)] text-[11px] shrink-0 border border-[var(--primary-soft-border)] ${
                user?.photoUrl ? 'hidden' : 'flex'
              }`}
            >
              {userName.substring(0, 2).toUpperCase()}
            </div>
            <div
              className={`min-w-0 flex-1 transition-all duration-200 ${
                isExpanded ? 'opacity-100 block' : 'lg:opacity-0 lg:hidden lg:w-0'
              }`}
            >
              <p className="text-xs font-bold text-[var(--fg)] truncate leading-none">
                {userName}
              </p>
              <p className="text-[10px] text-[var(--fg-muted)] truncate mt-1 leading-none">
                {userRoleLabel}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
