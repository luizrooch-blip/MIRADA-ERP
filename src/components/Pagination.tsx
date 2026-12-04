import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages?: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (itemsPerPage: number) => void;
  itemsPerPageOptions?: number[];
  labelSingular?: string;
  labelPlural?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemsPerPageOptions = [5, 10, 20, 50],
  labelSingular = 'registro',
  labelPlural = 'registros',
}) => {
  const calculatedTotalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const validTotalPages = totalPages ? Math.max(1, totalPages) : calculatedTotalPages;
  const safeCurrentPage = Math.min(Math.max(1, currentPage), validTotalPages);

  React.useEffect(() => {
    if (totalItems > 0 && currentPage > validTotalPages) {
      onPageChange(validTotalPages);
    }
  }, [totalItems, currentPage, validTotalPages, onPageChange]);

  if (totalItems === 0) return null;

  const startItem = (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(safeCurrentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const delta = 1;

    for (let i = 1; i <= validTotalPages; i++) {
      if (
        i === 1 ||
        i === validTotalPages ||
        (i >= safeCurrentPage - delta && i <= safeCurrentPage + delta)
      ) {
        pages.push(i);
      } else if (pages[pages.length - 1] !== '...') {
        pages.push('...');
      }
    }
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-3 px-3.5 sm:px-4 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-card)] text-xs font-medium text-[var(--fg-muted)] select-none transition-all">
      <div className="flex flex-wrap items-center justify-between sm:justify-start w-full sm:w-auto gap-2 sm:gap-3">
        <span className="text-[var(--fg-muted)] text-[11px] sm:text-xs font-mono tabular-nums">
          <strong className="font-bold text-[var(--fg)]">{startItem}–{endItem}</strong> de{' '}
          <strong className="font-bold text-[var(--fg)]">{totalItems}</strong>{' '}
          <span className="font-sans">{totalItems === 1 ? labelSingular : labelPlural}</span>
        </span>

        {onItemsPerPageChange && (
          <div className="flex items-center gap-1.5 sm:pl-3 sm:border-l border-[var(--border)]">
            <span className="text-[11px] text-[var(--fg-subtle)] hidden sm:inline">Exibir:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
              className="bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--fg)] rounded-lg text-[11px] sm:text-xs font-bold py-1.5 sm:py-1 px-2 focus:outline-none focus:ring-1 focus:ring-[var(--ring)] cursor-pointer"
            >
              {itemsPerPageOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / pág
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center justify-center flex-wrap w-full sm:w-auto gap-1">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={safeCurrentPage === 1}
          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:hover:bg-transparent text-[var(--fg-secondary)] cursor-pointer disabled:cursor-not-allowed transition-all active:scale-95"
          title="Primeira Página"
          aria-label="Primeira página"
        >
          <ChevronsLeft size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(safeCurrentPage - 1)}
          disabled={safeCurrentPage === 1}
          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:hover:bg-transparent text-[var(--fg-secondary)] cursor-pointer disabled:cursor-not-allowed transition-all mr-0.5 active:scale-95"
          title="Página Anterior"
          aria-label="Página anterior"
        >
          <ChevronLeft size={15} />
        </button>

        <div className="flex items-center gap-1">
          {getPageNumbers().map((p, idx) => {
            if (p === '...') {
              return (
                <span key={`ellipsis-${idx}`} className="px-1 text-[var(--fg-subtle)] font-bold">
                  ...
                </span>
              );
            }
            const pageNum = p as number;
            const isActive = pageNum === safeCurrentPage;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => onPageChange(pageNum)}
                className={`min-w-[36px] h-[36px] sm:min-w-[30px] sm:h-[30px] px-2 rounded-lg text-xs font-bold font-mono tabular-nums transition-all cursor-pointer active:scale-95 ${
                  isActive
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                    : 'border border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safeCurrentPage + 1)}
          disabled={safeCurrentPage === validTotalPages}
          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:hover:bg-transparent text-[var(--fg-secondary)] cursor-pointer disabled:cursor-not-allowed transition-all ml-0.5 active:scale-95"
          title="Próxima Página"
          aria-label="Próxima página"
        >
          <ChevronRight size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(validTotalPages)}
          disabled={safeCurrentPage === validTotalPages}
          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:hover:bg-transparent text-[var(--fg-secondary)] cursor-pointer disabled:cursor-not-allowed transition-all active:scale-95"
          title="Última Página"
          aria-label="Última página"
        >
          <ChevronsRight size={15} />
        </button>
      </div>
    </div>
  );
};
