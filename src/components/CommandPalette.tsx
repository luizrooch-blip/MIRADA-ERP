import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import {
  Search, X, Package, ShoppingCart, FileText, Users,
  Hammer, TrendingUp, CreditCard, Settings, ArrowRight,
  CornerDownLeft, Sparkles, AlertCircle, Wand2, type LucideIcon
} from 'lucide-react';
import { formatDateBR } from '../utils/date';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { products, orders, quotes, clients, inventory, settings } = useDb();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
  const brandTagline = settings?.systemTagline?.trim() || 'ERP Artesanal';

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeProducts = useMemo(() => products.filter(p => !p.isDeleted), [products]);
  const activeOrders = useMemo(() => orders.filter(o => !o.isDeleted), [orders]);
  const activeQuotes = useMemo(() => quotes.filter(q => !q.isDeleted), [quotes]);
  const activeClients = useMemo(() => clients.filter(c => !c.isDeleted), [clients]);
  const activeInventory = useMemo(() => inventory.filter(i => !i.isDeleted), [inventory]);

  const quickActions = useMemo(() => [
    {
      id: 'action-new-order',
      title: 'Novo Pedido de Venda',
      subtitle: 'Registrar encomenda artesanal com timeline e reserva de estoque',
      icon: ShoppingCart,
      category: 'Ações Rápidas',
      action: () => { onNavigate('orders'); onClose(); }
    },
    {
      id: 'action-new-product',
      title: 'Novo Produto com Composição (BOM)',
      subtitle: 'Cadastrar produto com ficha técnica e custos de insumos',
      icon: Sparkles,
      category: 'Ações Rápidas',
      action: () => { onNavigate('products', { screen: 'create' }); onClose(); }
    },
    {
      id: 'action-new-quote',
      title: 'Novo Orçamento',
      subtitle: 'Simular orçamento personalizado para cliente ou evento',
      icon: FileText,
      category: 'Ações Rápidas',
      action: () => { onNavigate('quotes'); onClose(); }
    },
    {
      id: 'action-new-material',
      title: 'Cadastrar Matéria-Prima / Insumo',
      subtitle: 'Adicionar insumos e materiais ao estoque',
      icon: Hammer,
      category: 'Ações Rápidas',
      action: () => { onNavigate('inventory'); onClose(); }
    },
    {
      id: 'action-new-client',
      title: 'Cadastrar Novo Cliente',
      subtitle: 'Inserir dados cadastrais de pessoa física ou jurídica',
      icon: Users,
      category: 'Ações Rápidas',
      action: () => { onNavigate('clients'); onClose(); }
    },
    {
      id: 'action-financial-flow',
      title: 'Fluxo Financeiro & Conciliação',
      subtitle: 'Contas a pagar, receber, gateway e DRE',
      icon: TrendingUp,
      category: 'Navegação do Sistema',
      action: () => { onNavigate('financial'); onClose(); }
    },
    {
      id: 'action-pricing-engine',
      title: 'Motor de Precificação',
      subtitle: 'Calcular margem de contribuição, taxas e custos diretos',
      icon: CreditCard,
      category: 'Navegação do Sistema',
      action: () => { onNavigate('pricing'); onClose(); }
    },
    {
      id: 'action-subscription',
      title: 'Assinatura & Renovação',
      subtitle: 'Verificar validade, faturas e plano contratado em Configurações',
      icon: CreditCard,
      category: 'Configurações & Conta',
      action: () => { onNavigate('settings', { tab: 'subscription' }); onClose(); }
    },
    {
      id: 'action-profile',
      title: 'Meu Perfil & Segurança',
      subtitle: 'Dados pessoais, alteração de senha, 2FA e sessões ativas',
      icon: Settings,
      category: 'Configurações & Conta',
      action: () => { onNavigate('settings', { tab: 'profile' }); onClose(); }
    },
    {
      id: 'action-studio-admin',
      title: 'Studio Virtual · Gestão',
      subtitle: 'Materiais habilitados, recortes 3D, regras e criações de clientes',
      icon: Wand2,
      category: 'Navegação do Sistema',
      action: () => { onNavigate('studio-admin'); onClose(); }
    },
    {
      id: 'action-settings',
      title: 'Configurações & Identidade Visual',
      subtitle: 'Marca institucional, tema, paleta de cores e documentos PDF',
      icon: Settings,
      category: 'Configurações & Conta',
      action: () => { onNavigate('settings', { tab: 'atelier' }); onClose(); }
    }
  ], [onNavigate, onClose]);

  const results = useMemo<Array<{
    id: string;
    title: string;
    subtitle: string;
    icon: LucideIcon;
    category: string;
    badge?: string;
    onSelect: () => void;
  }>>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return quickActions.slice(0, 6).map(a => ({
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
        icon: a.icon,
        category: a.category,
        onSelect: a.action
      }));
    }

    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      icon: LucideIcon;
      category: string;
      badge?: string;
      onSelect: () => void;
    }> = [];

    quickActions.forEach(a => {
      if (a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)) {
        items.push({
          id: a.id,
          title: a.title,
          subtitle: a.subtitle,
          icon: a.icon,
          category: a.category,
          onSelect: a.action
        });
      }
    });

    activeProducts.forEach(p => {
      if (p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase().includes(q)) || (p.category && p.category.toLowerCase().includes(q))) {
        items.push({
          id: `prod-${p.id}`,
          title: p.name,
          subtitle: `SKU: ${p.sku} · R$ ${p.sellingPrice.toFixed(2)} · ${p.category}`,
          icon: Package,
          category: 'Produtos (Catálogo)',
          badge: `R$ ${p.sellingPrice.toFixed(2)}`,
          onSelect: () => { onNavigate('products'); onClose(); }
        });
      }
    });

    activeOrders.forEach(o => {
      if (o.orderNumber.toLowerCase().includes(q) || o.clientName.toLowerCase().includes(q)) {
        items.push({
          id: `order-${o.id}`,
          title: `Pedido ${o.orderNumber} - ${o.clientName}`,
          subtitle: `Total: R$ ${o.totalValue.toFixed(2)} · Emissão: ${formatDateBR(o.date)}`,
          icon: ShoppingCart,
          category: 'Pedidos de Venda',
          badge: o.status,
          onSelect: () => { onNavigate('orders'); onClose(); }
        });
      }
    });

    activeClients.forEach(c => {
      if (c.name.toLowerCase().includes(q) || (c.email && c.email.toLowerCase().includes(q)) || (c.phone && c.phone.includes(q))) {
        items.push({
          id: `client-${c.id}`,
          title: c.name,
          subtitle: `${c.phone || c.email || 'Cliente cadastrado'} · ${c.city ? `${c.city}/${c.state}` : 'Sem cidade'}`,
          icon: Users,
          category: 'Clientes',
          badge: c.type || 'PF',
          onSelect: () => { onNavigate('clients'); onClose(); }
        });
      }
    });

    activeInventory.forEach(m => {
      if (m.name.toLowerCase().includes(q) || (m.code && m.code.toLowerCase().includes(q)) || (m.category && m.category.toLowerCase().includes(q))) {
        items.push({
          id: `inv-${m.id}`,
          title: m.name,
          subtitle: `Estoque: ${m.quantity} ${m.unit} · Custo: R$ ${m.unitValue.toFixed(2)}/${m.unit} · ${m.category}`,
          icon: Hammer,
          category: 'Estoque de Insumos',
          badge: `${m.quantity} ${m.unit}`,
          onSelect: () => { onNavigate('inventory'); onClose(); }
        });
      }
    });

    activeQuotes.forEach(qt => {
      if (qt.quoteNumber?.toLowerCase().includes(q) || qt.clientName?.toLowerCase().includes(q)) {
        items.push({
          id: `quote-${qt.id}`,
          title: `Orçamento ${qt.quoteNumber || qt.id} - ${qt.clientName}`,
          subtitle: `Total: R$ ${qt.total.toFixed(2)} · Data: ${formatDateBR(qt.date)}`,
          icon: FileText,
          category: 'Orçamentos',
          badge: qt.status,
          onSelect: () => { onNavigate('quotes'); onClose(); }
        });
      }
    });

    return items.slice(0, 12);
  }, [query, quickActions, activeProducts, activeOrders, activeClients, activeInventory, activeQuotes, onNavigate, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        results[selectedIndex].onSelect();
      }
    }
  };

  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[var(--overlay)] backdrop-blur-xs z-50 flex items-start justify-center p-2.5 sm:p-6 pt-6 sm:pt-20 animate-fade-in font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--surface)] text-[var(--fg)] border border-[var(--border)] w-full max-w-2xl rounded-2xl shadow-[var(--shadow-elevated)] overflow-hidden flex flex-col max-h-[82dvh] animate-slide-in-up"
      >
        <div className="p-3.5 sm:p-5 border-b border-[var(--border-subtle)] flex items-center gap-2.5 sm:gap-3 bg-[var(--surface-subtle)]">
          <Search size={19} className="text-[var(--primary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar produto, pedido, cliente, insumo..."
            className="w-full bg-transparent text-sm sm:text-base text-[var(--fg)] placeholder:text-[var(--fg-subtle)] font-medium outline-none border-none shadow-none px-1 py-0.5 focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors cursor-pointer shrink-0"
              aria-label="Limpar busca"
            >
              <X size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden px-2.5 py-1 rounded-lg bg-[var(--surface-hover)] text-[var(--fg)] text-xs font-bold shrink-0 cursor-pointer"
          >
            Fechar
          </button>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[10px] font-mono font-bold text-[var(--fg-muted)] shrink-0">
            ESC para sair
          </span>
        </div>

        <div
          ref={listRef}
          className="p-3 overflow-y-auto flex-1 divide-y divide-[var(--border-subtle)] space-y-1"
        >
          {results.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center mx-auto">
                <AlertCircle size={24} />
              </div>
              <h4 className="text-sm font-bold text-[var(--fg)]">Nenhum resultado encontrado</h4>
              <p className="text-xs text-[var(--fg-muted)] max-w-sm mx-auto">
                Não encontramos correspondências para &ldquo;{query}&rdquo;. Tente buscar por nome de produto, cliente, número do pedido ou insumo.
              </p>
            </div>
          ) : (
            results.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;

              return (
                <div
                  key={item.id}
                  data-index={index}
                  onClick={item.onSelect}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`p-3 rounded-2xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-[var(--primary-soft)] text-[var(--fg)] border border-[var(--primary-soft-border)] shadow-xs'
                      : 'hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isSelected ? 'bg-[var(--primary)] text-[var(--primary-foreground)]' : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)]'
                    }`}>
                      <Icon size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)]">
                          {item.category}
                        </span>
                        {item.badge && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-[var(--surface-subtle)] text-[var(--fg-secondary)] border border-[var(--border-subtle)]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--fg)] truncate">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-[var(--fg-muted)] truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5 text-[var(--fg-muted)]">
                    {isSelected && (
                      <span className="text-[10px] font-semibold text-[var(--primary)] hidden sm:inline-flex items-center gap-1">
                        Acessar <CornerDownLeft size={11} />
                      </span>
                    )}
                    <ArrowRight size={14} className={isSelected ? 'text-[var(--primary)]' : 'text-[var(--fg-subtle)]'} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-[var(--surface-subtle)] border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--fg-muted)] font-medium">
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">Use as setas <kbd className="font-mono bg-[var(--surface)] border border-[var(--border)] px-1 py-0.5 rounded text-[10px] text-[var(--fg-secondary)]">↑</kbd> <kbd className="font-mono bg-[var(--surface)] border border-[var(--border)] px-1 py-0.5 rounded text-[10px] text-[var(--fg-secondary)]">↓</kbd> para navegar</span>
            <span>Pressione <kbd className="font-mono bg-[var(--surface)] border border-[var(--border)] px-1.5 py-0.5 rounded text-[10px] text-[var(--fg-secondary)]">ENTER</kbd> para abrir</span>
          </div>
          <span className="text-[var(--primary)] font-semibold font-mono text-[10px] truncate max-w-[200px]">
            {brandName} · {brandTagline}
          </span>
        </div>
      </div>
    </div>
  );
};
