import React, { useState } from 'react';
import { InventoryItem } from '../../types/erp';
import {
  ArrowLeft,
  FileDown,
  Download,
  Loader2,
  Filter,
  Search,
  Image as ImageIcon,
  Sparkles,
  BookOpen,
  Table,
} from 'lucide-react';
import { Button, Badge, Card } from '../ui';

export interface ExportPdfOptions {
  format: 'catalog_visual' | 'table_report';
  category: string;
  subcategory: string;
  onlyAvailable: boolean;
  onlyWithPhotos: boolean;
  includePrice: boolean;
  showStockQuantity: boolean;
}

export interface InventoryExportPdfScreenProps {
  onBack: () => void;
  categories: string[];
  activeItems: InventoryItem[];
  commercialMode: boolean;
  onExport: (options: ExportPdfOptions) => Promise<void>;
  isGeneratingPdf: boolean;
}

const fieldClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-all';

export const InventoryExportPdfScreen: React.FC<InventoryExportPdfScreenProps> = ({
  onBack,
  categories,
  activeItems,
  commercialMode,
  onExport,
  isGeneratingPdf,
}) => {
  const [format, setFormat] = useState<'catalog_visual' | 'table_report'>('catalog_visual');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [onlyWithPhotos, setOnlyWithPhotos] = useState(false);
  const [includeUnitPrice, setIncludeUnitPrice] = useState(!commercialMode);
  const [showStockQuantity, setShowStockQuantity] = useState(!commercialMode);

  const previewItems = activeItems.filter((item) => {
    if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
    if (onlyAvailable && item.quantity <= 0) return false;
    if (onlyWithPhotos && (!item.imageUrl || item.imageUrl.trim() === '')) return false;
    if (subcategoryFilter.trim()) {
      const q = subcategoryFilter.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = (item.description || '').toLowerCase().includes(q);
      const matchCode = (item.code || '').toLowerCase().includes(q);
      if (!matchName && !matchDesc && !matchCode) return false;
    }
    return true;
  });

  const handleGenerate = () => {
    onExport({
      format,
      category: selectedCategory,
      subcategory: subcategoryFilter,
      onlyAvailable,
      onlyWithPhotos,
      includePrice: includeUnitPrice,
      showStockQuantity,
    });
  };

  return (
    <div className="space-y-6 pb-16 select-none animate-slide-in-up">
      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer mb-1"
            >
              <ArrowLeft size={14} />
              Voltar ao Estoque
            </button>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)] flex items-center gap-2.5">
              <BookOpen className="text-[var(--primary)]" size={22} />
              {commercialMode
                ? 'Catálogo Comercial de Matérias-Primas (PDF com Fotos)'
                : 'Exportação de Catálogo & Relatório em PDF'}
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Gere um documento A4 elegante com fotos das matérias-primas para que seus clientes vejam todas as opções de cruzes, medalhas, contas e acabamentos disponíveis para montagem personalizada.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onBack}
            leftIcon={<ArrowLeft size={14} />}
          >
            Cancelar e Voltar
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <Card padding="lg" className="space-y-4">
            <h3 className="font-bold tracking-tight text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center gap-2">
              <Sparkles size={16} className="text-[var(--primary)]" />
              1. Formato do Documento
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setFormat('catalog_visual')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                  format === 'catalog_visual'
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] ring-2 ring-[var(--focus-ring)] shadow-xs'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--primary)] flex items-center justify-center font-bold">
                    <ImageIcon size={18} />
                  </div>
                  {format === 'catalog_visual' && (
                    <Badge variant="primary" size="xs">Recomendado</Badge>
                  )}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[var(--fg)]">Catálogo Visual Ilustrado</h4>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-1 leading-relaxed">
                    Grade com fotos das peças, nomes, categorias e códigos. Ideal para enviar ao cliente para ele escolher crucifixo, contas e medalhas.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat('table_report')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                  format === 'table_report'
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] ring-2 ring-[var(--focus-ring)] shadow-xs'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--fg-secondary)] flex items-center justify-center font-bold">
                    <Table size={18} />
                  </div>
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[var(--fg)]">Relatório em Tabela Analítica</h4>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-1 leading-relaxed">
                    Listagem tabular condensada para contagem física, conferência de estoque e auditoria contábil do ateliê.
                  </p>
                </div>
              </button>
            </div>
          </Card>

          <Card padding="lg" className="space-y-5">
            <h3 className="font-bold tracking-tight text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center gap-2">
              <Filter size={16} className="text-[var(--primary)]" />
              2. Filtros e Seleção das Peças
            </h3>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1.5">
                    Categoria Específica
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className={`${fieldClass} font-medium cursor-pointer`}
                  >
                    <option value="all">Todas as Categorias ({activeItems.length} insumos)</option>
                    {categories.map((cat) => {
                      const count = activeItems.filter((i) => i.category === cat).length;
                      return (
                        <option key={cat} value={cat}>
                          {cat} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1.5">
                    Busca por Nome ou Código
                  </label>
                  <div className="relative">
                    <Search size={14} className="absolute left-3.5 top-3 text-[var(--fg-subtle)]" />
                    <input
                      type="text"
                      value={subcategoryFilter}
                      onChange={(e) => setSubcategoryFilter(e.target.value)}
                      placeholder="Ex: Crucifixo, Ouro Velho, 8mm..."
                      className={`${fieldClass} pl-9`}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)]">
                  <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                    <div>
                      <span className="font-bold text-[var(--fg)] block text-xs">
                        Apenas Saldo Disponível (&gt; 0)
                      </span>
                      <span className="text-[11px] text-[var(--fg-muted)] block mt-0.5">
                        Oculta matérias-primas esgotadas temporariamente.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)]">
                  <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                    <div>
                      <span className="font-bold text-[var(--fg)] block text-xs">Apenas com Foto Cadastrada</span>
                      <span className="text-[11px] text-[var(--fg-muted)] block mt-0.5">
                        Garante um catálogo 100% visual para o cliente.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={onlyWithPhotos}
                      onChange={(e) => setOnlyWithPhotos(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)]">
                  <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                    <div>
                      <span className="font-bold text-[var(--fg)] block text-xs">Exibir Valores Unitários</span>
                      <span className="text-[11px] text-[var(--fg-muted)] block mt-0.5">
                        {commercialMode ? 'Recomenda-se desmarcar para clientes.' : 'Mostra o custo da matéria-prima.'}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={includeUnitPrice}
                      onChange={(e) => setIncludeUnitPrice(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)]">
                  <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                    <div>
                      <span className="font-bold text-[var(--fg)] block text-xs">Exibir Quantidade em Saldo</span>
                      <span className="text-[11px] text-[var(--fg-muted)] block mt-0.5">
                        Exibe o número de peças ou apenas o status &quot;Disponível&quot;.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={showStockQuantity}
                      onChange={(e) => setShowStockQuantity(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card padding="lg" className="space-y-5">
            <h4 className="font-bold tracking-tight text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
              <span>Resumo da Emissão</span>
              <FileDown size={18} className="text-[var(--primary)]" />
            </h4>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Itens Selecionados:</span>
                <span className="font-mono tabular-nums font-bold text-[var(--fg)] text-sm">
                  {previewItems.length} peças
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Formato PDF:</span>
                <span className="font-bold text-[var(--fg)]">
                  {format === 'catalog_visual' ? 'Catálogo Visual com Fotos' : 'Tabela de Auditoria'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Valores Visíveis:</span>
                <span
                  className={`font-bold ${
                    includeUnitPrice ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--fg-muted)]'
                  }`}
                >
                  {includeUnitPrice ? 'Sim (Exibir Preço)' : 'Ocultos (Sem Custo)'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Saldo Numérico:</span>
                <span className="font-bold text-[var(--fg)]">
                  {showStockQuantity ? 'Exibir Quantidades' : 'Apenas "Disponível"'}
                </span>
              </div>
            </div>

            {previewItems.length > 0 && (
              <div className="pt-2">
                <span className="text-[10px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider block mb-2">
                  Amostra das Peças no Documento:
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {previewItems.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-1.5 text-center flex flex-col items-center"
                    >
                      <div className="w-12 h-12 rounded-lg bg-[var(--surface)] border border-[var(--border)] overflow-hidden mb-1 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={18} className="text-[var(--fg-subtle)]" />
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-[var(--fg)] truncate w-full block">
                        {item.name}
                      </span>
                      <span className="text-[9px] text-[var(--fg-subtle)] font-mono">{item.code}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2.5">
              <Button
                size="lg"
                className="w-full justify-center"
                disabled={isGeneratingPdf || previewItems.length === 0}
                onClick={handleGenerate}
                leftIcon={isGeneratingPdf ? <Loader2 size={18} className="animate-spin" /> : <Download size={16} />}
              >
                {isGeneratingPdf ? 'Compilando e Gerando PDF...' : 'Gerar e Baixar Catálogo em PDF'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onBack}
                className="w-full justify-center"
              >
                Voltar sem Gerar
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
