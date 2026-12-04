import React, { useState, useMemo, useEffect } from "react";
import { useDb } from "../context/DbContext";
import { InventoryItem } from "../types/erp";
import { jsPDF } from "jspdf";
import { getChartPalette } from "../utils/theme";
import {
  resolvePdfBranding,
  loadLogoWithDimensions,
  loadItemImageBase64,
  drawEditorialHeader,
  drawEditorialTable,
  drawFinancialSummaryBox,
  finalizeEditorialPdf,
  formatCurrencyBR,
  PDF_MARGIN_X,
  PDF_CONTENT_WIDTH,
  PDF_RIGHT_X,
  PDF_MAX_BODY_Y,
} from "../utils/pdf";
import { getTodayLocalIso, formatDateBR } from "../utils/date";
import {
  Grid,
  List,
  Plus,
  ArrowUpDown,
  Edit3,
  Trash2,
  CheckSquare,
  Check,
  AlertTriangle,
  Package,
  DollarSign,
  BarChart2,
  Eye,
  EyeOff,
  BookOpen,
  Download,
  FileDown,
  Image as ImageIcon,
  Sparkles,
  Maximize2,
  ArrowRight,
} from "lucide-react";
import { toast } from "./Toast";
import { Pagination } from "./Pagination";
import {
  Badge,
  EmptyState,
  Button,
  Card,
  Alert,
  ConfirmDialog,
  VaultHeader,
  VaultKpiSparkCard,
  VaultKpiGaugeCard,
  VaultSplineChartCard,
  VaultRecommendationCard,
  MotionReveal,
} from "./ui";
import {
  InventoryAddScreen,
  InventoryEditScreen,
  InventoryAdjustScreen,
  InventoryBatchAdjustScreen,
  InventoryDetailsScreen,
  InventoryExportPdfScreen,
} from "./inventory";
import { ExportPdfOptions } from "./inventory/InventoryExportPdfScreen";

export interface InventoryViewProps {
  initialFilter?: {
    status?: string;
    category?: string;
    search?: string;
  };
}

export const InventoryView: React.FC<InventoryViewProps> = ({ initialFilter }) => {
  const {
    inventory,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem,
    adjustStock,
    products,
    orders,
    quotes,
    settings,
  } = useDb();

  const chartColors = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings.primaryColor,
        secondaryColor: settings.secondaryColor,
        accentColor: settings.accentColor,
      }),
    [settings.primaryColor, settings.secondaryColor, settings.accentColor]
  );

  // Screen state: 'list' | 'add' | 'edit' | 'adjust' | 'batch_adjust' | 'details' | 'export_pdf'
  const [activeScreen, setActiveScreen] = useState<
    "list" | "add" | "edit" | "adjust" | "batch_adjust" | "details" | "export_pdf"
  >("list");

  // Search and Filter States
  const [search, setSearch] = useState(initialFilter?.search || "");
  const [selectedCategory, setSelectedCategory] = useState(initialFilter?.category || "all");
  const [selectedStatus, setSelectedStatus] = useState(initialFilter?.status || "all");
  const [onlyWithPhotosFilter, setOnlyWithPhotosFilter] = useState(false);

  useEffect(() => {
    if (initialFilter?.status) setSelectedStatus(initialFilter.status);
    if (initialFilter?.category) setSelectedCategory(initialFilter.category);
    if (initialFilter?.search !== undefined) setSearch(initialFilter.search);
  }, [initialFilter]);

  // View modes: table, cards, catalog
  const [viewMode, setViewMode] = useState<"table" | "cards" | "catalog">("catalog");
  const [commercialMode, setCommercialMode] = useState(false);
  const [showStockInCatalog, setShowStockInCatalog] = useState(false);

  // Selected item contexts
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [detailsItem, setDetailsItem] = useState<InventoryItem | null>(null);

  // Batch actions
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [showBatchDeleteModal, setShowBatchDeleteModal] = useState(false);

  // Single delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // PDF Export loading state
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Image zoom modal
  const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);

  // Active items
  const activeItems = useMemo(() => inventory.filter((i) => !i.isDeleted), [inventory]);
  const categories = useMemo(
    () => Array.from(new Set(activeItems.map((i) => i.category))),
    [activeItems]
  );

  // Indicators
  const totalItems = activeItems.length;
  const itemsWithPhotos = activeItems.filter((i) => i.imageUrl && i.imageUrl.trim() !== "").length;
  const normalStock = activeItems.filter((i) => i.quantity > i.minQuantity).length;
  const lowStock = activeItems.filter((i) => i.quantity <= i.minQuantity && i.quantity > 0).length;
  const outOfStock = activeItems.filter((i) => i.quantity === 0).length;

  const [chartOffset, setChartOffset] = useState(0);

  const valorTotalGeralEstoque = useMemo(() => {
    return activeItems.reduce((acc, item) => acc + (item.quantity || 0) * (item.unitValue || 0), 0);
  }, [activeItems]);

  const photoCoveragePct = totalItems > 0 ? Math.round((itemsWithPhotos / totalItems) * 100) : 0;
  const healthPct = totalItems > 0 ? Math.round((normalStock / totalItems) * 100) : 0;
  const criticalPct = totalItems > 0 ? Math.round(((lowStock + outOfStock) / totalItems) * 100) : 0;

  const allCategorySplineData = useMemo(() => {
    const map = new Map<string, { primary: number; secondary: number }>();
    activeItems.forEach((item) => {
      const cat = item.category || "Geral";
      const prev = map.get(cat) || { primary: 0, secondary: 0 };
      map.set(cat, {
        primary: Number((prev.primary + (item.quantity || 0)).toFixed(2)),
        secondary: Number((prev.secondary + (item.minQuantity || 0)).toFixed(2)),
      });
    });
    return Array.from(map.entries()).map(([cat, vals]) => ({
      label: cat.length > 12 ? `${cat.slice(0, 12)}…` : cat,
      primary: vals.primary,
      secondary: vals.secondary,
    }));
  }, [activeItems]);

  const categorySplineData = useMemo(() => {
    return allCategorySplineData.slice(chartOffset, chartOffset + 6);
  }, [allCategorySplineData, chartOffset]);

  const recentMovements = useMemo(() => {
    const rows: Array<{
      id: string;
      date: string;
      type: string;
      amount: number;
      reason?: string;
      item: InventoryItem;
    }> = [];
    activeItems.forEach((item) => {
      (item.movements || []).forEach((m) => {
        rows.push({
          id: m.id || `${item.id}-${m.date}`,
          date: m.date,
          type: m.type,
          amount: m.amount,
          reason: m.reason,
          item,
        });
      });
    });
    return rows
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 4);
  }, [activeItems]);

  const restockQueue = useMemo(() => {
    return activeItems
      .filter((i) => i.quantity <= i.minQuantity)
      .sort((a, b) => a.quantity - b.quantity);
  }, [activeItems]);

  // Filter & Search Logic
  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !search.trim() ||
        (item.name || "").toLowerCase().includes(q) ||
        (item.code || "").toLowerCase().includes(q) ||
        (item.supplier || "").toLowerCase().includes(q);
      const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
      const matchesStatus =
        selectedStatus === "all"
          ? true
          : selectedStatus === "available"
          ? item.quantity > 0
          : selectedStatus === "low_stock"
          ? item.quantity > 0 && item.quantity <= item.minQuantity
          : selectedStatus === "out_of_stock"
          ? item.quantity === 0
          : selectedStatus === "critical"
          ? item.quantity <= item.minQuantity
          : item.status === selectedStatus;

      const matchesPhoto = onlyWithPhotosFilter
        ? Boolean(item.imageUrl && item.imageUrl.trim() !== "")
        : true;

      return matchesSearch && matchesCategory && matchesStatus && matchesPhoto;
    });
  }, [activeItems, search, selectedCategory, selectedStatus, onlyWithPhotosFilter]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  // Memoized lineage trace for detailed view
  const itemDetailsData = useMemo(() => {
    if (!detailsItem) return null;

    const relatedProds = (products || []).filter(
      (p) => !p.isDeleted && p.composition?.some((c) => c.materialId === detailsItem.id)
    );

    const quotesReserving: any[] = [];
    (quotes || [])
      .filter(
        (q) =>
          !q.isDeleted &&
          (q.status === "pending" || q.status === "analysis" || q.status === "approved")
      )
      .forEach((q) => {
        let totalRes = 0;
        const prodsList: string[] = [];
        q.items.forEach((qi) => {
          const prod = products.find((p) => p.id === qi.productId);
          if (prod) {
            const comp = prod.composition?.find((c) => c.materialId === detailsItem.id);
            if (comp) {
              totalRes += comp.quantity * qi.quantity;
              prodsList.push(`${qi.quantity}x ${prod.name}`);
            }
          }
        });
        if (totalRes > 0) {
          quotesReserving.push({
            id: q.id,
            quoteNumber: (q as any).quoteNumber || `ORC-${q.id.substring(6, 11).toUpperCase()}`,
            clientName: q.clientName,
            reservedQty: totalRes,
            productsLabel: prodsList.join(", "),
          });
        }
      });

    const ordersConsuming: any[] = [];
    (orders || [])
      .filter((o) => !o.isDeleted && !o.isCancelled && o.status !== "cancelled")
      .forEach((o) => {
        let totalCons = 0;
        const prodsList: string[] = [];
        o.items.forEach((oi) => {
          const prod = products.find((p) => p.id === oi.productId);
          if (prod) {
            const comp = prod.composition?.find((c) => c.materialId === detailsItem.id);
            if (comp) {
              totalCons += comp.quantity * oi.quantity;
              prodsList.push(`${oi.quantity}x ${prod.name}`);
            }
          }
        });
        if (totalCons > 0) {
          ordersConsuming.push({
            id: o.id,
            orderNumber: o.orderNumber || "PED-000",
            clientName: o.clientName,
            consumedQty: totalCons,
            status: o.status,
            date: o.date,
            productsLabel: prodsList.join(", "),
          });
        }
      });

    const movements =
      detailsItem.movements && detailsItem.movements.length > 0
        ? detailsItem.movements
        : [
            {
              id: "mov_init",
              date: detailsItem.createdAt || new Date().toISOString(),
              type: "entrada" as const,
              amount: detailsItem.quantity,
              balanceBefore: 0,
              balanceAfter: detailsItem.quantity,
              unitValue: detailsItem.unitValue,
              cost: Number((detailsItem.quantity * detailsItem.unitValue).toFixed(2)),
              reason: "Cadastro inicial de matéria-prima no estoque",
              sourceType: "inventario" as const,
              user: "Sistema",
            },
          ];

    const totalReserved = quotesReserving.reduce((acc, q) => acc + q.reservedQty, 0);
    const totalConsumed = ordersConsuming.reduce((acc, o) => acc + o.consumedQty, 0);
    const totalPurchased = detailsItem.quantity + totalConsumed;

    const stats = {
      totalPurchased,
      totalConsumed,
      totalReserved,
      totalSpent: Number((totalPurchased * detailsItem.unitValue).toFixed(2)),
      averageCost: detailsItem.averageCost || detailsItem.unitValue,
      turnoverRatio:
        totalPurchased > 0 ? Number(((totalConsumed / totalPurchased) * 100).toFixed(1)) : 0,
      daysRemaining:
        detailsItem.quantity > 0
          ? Math.round(detailsItem.quantity / Math.max(1, totalConsumed / 30))
          : 0,
    };

    return {
      movements,
      relatedProducts: relatedProds,
      quotesReserving,
      ordersConsuming,
      stats,
    };
  }, [detailsItem, products, quotes, orders]);

  // Handlers
  const handleOpenAdd = () => setActiveScreen("add");
  const handleOpenEdit = (item: InventoryItem) => {
    setSelectedItem(item);
    setActiveScreen("edit");
  };
  const handleOpenAdjust = (item: InventoryItem) => {
    setSelectedItem(item);
    setActiveScreen("adjust");
  };
  const handleOpenDetails = (item: InventoryItem) => {
    setDetailsItem(item);
    setActiveScreen("details");
  };
  const handleOpenBatchAdjust = () => {
    if (selectedItemIds.length === 0) {
      toast.warning("Nenhum item selecionado", "Selecione ao menos um insumo para movimentação em lote.");
      return;
    }
    setActiveScreen("batch_adjust");
  };
  const handleOpenExportPdf = () => setActiveScreen("export_pdf");

  const handleToggleCommercialMode = () => {
    const nextMode = !commercialMode;
    setCommercialMode(nextMode);
    if (nextMode) {
      setViewMode("catalog");
      toast.info(
        "Modo Comercial Ativo",
        "Custos internos ocultados. Visualização formatada para apresentação ao cliente."
      );
    } else {
      toast.info("Modo Operacional Ativo", "Exibindo custos, fornecedores e métricas de compras.");
    }
  };

  const handleSaveAdd = (
    itemData: Omit<InventoryItem, "id" | "createdAt" | "updatedAt" | "isDeleted">
  ) => {
    addInventoryItem(itemData);
    toast.success("Insumo Cadastrado!", `"${itemData.name}" foi adicionado com sucesso ao estoque.`);
    setActiveScreen("list");
  };

  const handleSaveEdit = (id: string, updates: Partial<InventoryItem>) => {
    updateInventoryItem(id, updates);
    toast.success("Insumo Atualizado!", "As alterações foram gravadas com sucesso.");
    setActiveScreen("list");
  };

  const handleSaveAdjust = (
    id: string,
    amount: number,
    notes: string,
    category: string,
    supplier: string,
    appliedUnitValue?: number,
    expenseAmount?: number
  ) => {
    adjustStock(id, amount, notes, category, supplier, appliedUnitValue, expenseAmount);
    toast.success("Saldo Movimentado!", `Estoque atualizado em ${amount >= 0 ? "+" : ""}${amount}.`);
    setActiveScreen("list");
  };

  const handleSaveBatchAdjust = (
    type: "add" | "subtract",
    amount: number,
    notes: string,
    supplier: string,
    updatePrice: boolean,
    _priceMethod: "weighted" | "replace",
    manualUnitPrice?: number,
    packagePrice?: number,
    freightValue?: number
  ) => {
    let countSuccess = 0;
    const finalDelta = type === "subtract" ? -Math.abs(amount) : Math.abs(amount);

    selectedItemIds.forEach((id) => {
      const target = inventory.find((i) => i.id === id);
      if (!target) return;

      const appliedUnitValue = updatePrice ? manualUnitPrice : undefined;
      let finalExpense = undefined;
      if (packagePrice || freightValue) {
        finalExpense = (packagePrice || 0) + (freightValue || 0);
      }

      adjustStock(
        id,
        finalDelta,
        notes || "Ajuste em lote",
        target.category,
        supplier || target.supplier || "Fornecedor Diverso",
        appliedUnitValue,
        finalExpense
      );
      countSuccess++;
    });

    toast.success(
      "Movimentação em Lote Concluída!",
      `${countSuccess} insumos foram atualizados com sucesso.`
    );
    setSelectedItemIds([]);
    setIsSelectionMode(false);
    setActiveScreen("list");
  };

  // Editorial Commercial & Analytical PDF Export Engine
  const handleExportPdf = async (options: ExportPdfOptions) => {
    setIsGeneratingPdf(true);
    toast.info("Processando PDF", "Carregando imagens e formatando documento...");

    try {
      const branding = resolvePdfBranding(settings);
      const logoAsset = await loadLogoWithDimensions(branding.logoUrl);
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const dateStr = getTodayLocalIso();
      const issueDate = formatDateBR(dateStr);

      const itemsToExport = activeItems.filter((item) => {
        if (options.category !== "all" && item.category !== options.category) return false;
        if (options.onlyAvailable && item.quantity <= 0) return false;
        if (options.onlyWithPhotos && (!item.imageUrl || item.imageUrl.trim() === "")) return false;
        if (options.subcategory.trim()) {
          const q = options.subcategory.toLowerCase();
          const matchName = item.name.toLowerCase().includes(q);
          const matchDesc = (item.description || "").toLowerCase().includes(q);
          const matchCode = (item.code || "").toLowerCase().includes(q);
          if (!matchName && !matchDesc && !matchCode) return false;
        }
        return true;
      });

      const isCatalog = options.format === "catalog_visual";
      const docCode = isCatalog ? `CAT-${dateStr.replace(/-/g, "")}` : `EST-${dateStr.replace(/-/g, "")}`;
      const categoryLabel = options.category !== "all" ? `Categoria: ${options.category}` : "Todas as Categorias";

      const headerMeta = {
        documentTypeLabel: isCatalog ? "Catálogo de Peças" : "Relatório de Estoque",
        documentCode: docCode,
        issueDate,
        secondaryDateLabel: "Escopo",
        secondaryDateValue: `${itemsToExport.length} ${itemsToExport.length === 1 ? "item" : "itens"}`,
        statusLabel: isCatalog ? "Edição Comercial" : "Auditoria Analítica",
        statusTone: (isCatalog ? "primary" : "accent") as "primary" | "accent",
        subtitle: `${categoryLabel} • ${itemsToExport.length} peças`,
      };

      const drawFilterSummaryBar = (y: number) => {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.roundedRect(PDF_MARGIN_X, y, PDF_CONTENT_WIDTH, 6.5, 1.5, 1.5, "FD");
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `Total Listado: ${itemsToExport.length} ${itemsToExport.length === 1 ? "peça" : "peças"}`,
          PDF_MARGIN_X + 3.5,
          y + 4.3
        );
        doc.setFont("Helvetica", "normal");
        doc.setTextColor(100, 116, 139);
        doc.text(categoryLabel, PDF_RIGHT_X - 3.5, y + 4.3, { align: "right" });
        return y + 10;
      };

      let currentY = drawEditorialHeader(doc, branding, headerMeta, logoAsset, false);
      currentY = drawFilterSummaryBar(currentY);

      const onNewPage = () => {
        const nextY = drawEditorialHeader(doc, branding, headerMeta, logoAsset, true);
        return drawFilterSummaryBar(nextY);
      };

      if (isCatalog) {
        const cardWidth = 87.5;
        const cardHeight = 45;
        const colGap = 5;
        const rowGap = 4.5;
        let col = 0;

        for (let idx = 0; idx < itemsToExport.length; idx++) {
          const item = itemsToExport[idx];

          if (col === 0 && currentY + cardHeight > PDF_MAX_BODY_Y) {
            doc.addPage();
            currentY = onNewPage();
            col = 0;
          }

          const cardX = PDF_MARGIN_X + col * (cardWidth + colGap);
          const cardY = currentY;

          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.3);
          doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 2.5, 2.5, "FD");

          // Subtle top accent inside card
          doc.setFillColor(
            branding.theme.primaryRgb[0],
            branding.theme.primaryRgb[1],
            branding.theme.primaryRgb[2]
          );
          doc.rect(cardX + 3, cardY, 14, 0.7, "F");

          const photoW = 32;
          const photoH = 38;
          const photoX = cardX + 3;
          const photoY = cardY + 3.5;

          doc.setFillColor(248, 250, 252);
          doc.roundedRect(photoX, photoY, photoW, photoH, 2, 2, "F");

          try {
            const photoBase64 = await loadItemImageBase64(item.imageUrl, item.name);
            doc.addImage(photoBase64, "JPEG", photoX + 0.8, photoY + 0.8, photoW - 1.6, photoH - 1.6);
          } catch (e) {
            console.warn("Failed drawing item photo", item.name, e);
          }

          const textX = cardX + 38;
          const textMaxW = cardWidth - 41;

          doc.setFont("Helvetica", "bold");
          doc.setFontSize(6.6);
          doc.setTextColor(
            branding.theme.titleRgb[0],
            branding.theme.titleRgb[1],
            branding.theme.titleRgb[2]
          );
          doc.text(
            `${item.code || "INS"} • ${doc.splitTextToSize(item.category, textMaxW)[0]}`,
            textX,
            cardY + 7
          );

          doc.setFont("Helvetica", "bold");
          doc.setFontSize(8.8);
          doc.setTextColor(15, 23, 42);
          const nameLines = doc.splitTextToSize(item.name, textMaxW);
          doc.text(nameLines.slice(0, 2), textX, cardY + 12);

          const descY = cardY + (nameLines.length > 1 ? 19.5 : 16.5);
          if (item.description && item.description.trim()) {
            doc.setFont("Helvetica", "normal");
            doc.setFontSize(6.9);
            doc.setTextColor(100, 116, 139);
            const descLines = doc.splitTextToSize(item.description, textMaxW);
            doc.text(descLines.slice(0, 2), textX, descY);
          }

          const statusY = cardY + 36;
          doc.setFont("Helvetica", "bold");
          doc.setFontSize(7.2);
          if (item.quantity > 0) {
            doc.setTextColor(
              branding.theme.accentRgb[0],
              branding.theme.accentRgb[1],
              branding.theme.accentRgb[2]
            );
            if (options.showStockQuantity) {
              doc.text(`Saldo: ${item.quantity} ${item.unit}`, textX, statusY);
            } else {
              doc.text("Disponível para Montagem", textX, statusY);
            }
          } else {
            doc.setTextColor(180, 83, 9);
            doc.text("Sob Encomenda", textX, statusY);
          }

          if (options.includePrice) {
            doc.setFont("Helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            doc.text(formatCurrencyBR(item.unitValue), textX, cardY + 41.5);
          }

          if (col === 0) {
            col = 1;
          } else {
            col = 0;
            currentY += cardHeight + rowGap;
          }
        }
      } else {
        const columns = options.includePrice
          ? [
              { header: "Código", width: 24, align: "left" as const },
              { header: "Descrição do Insumo", width: 66, align: "left" as const, bold: true },
              { header: "Categoria", width: 34, align: "left" as const },
              { header: "Saldo", width: 26, align: "right" as const },
              { header: "Valor Unit.", width: 30, align: "right" as const, bold: true },
            ]
          : [
              { header: "Código", width: 28, align: "left" as const },
              { header: "Descrição do Insumo", width: 82, align: "left" as const, bold: true },
              { header: "Categoria", width: 42, align: "left" as const },
              { header: "Saldo", width: 28, align: "right" as const, bold: true },
            ];

        const rows = itemsToExport.map((item) => {
          const base = [
            item.code || "S/N",
            item.name,
            item.category,
            options.showStockQuantity ? `${item.quantity} ${item.unit}` : item.quantity > 0 ? "Disponível" : "Esgotado",
          ];
          if (options.includePrice) {
            base.push(formatCurrencyBR(item.unitValue));
          }
          return base;
        });

        currentY = drawEditorialTable(doc, branding, columns, rows, currentY, onNewPage);

        if (options.includePrice && itemsToExport.length > 0) {
          const totalValuation = itemsToExport.reduce(
            (sum, item) => sum + (item.quantity || 0) * (item.unitValue || 0),
            0
          );
          const totalUnits = itemsToExport.reduce((sum, item) => sum + (item.quantity || 0), 0);

          drawFinancialSummaryBox(
            doc,
            branding,
            [
              { label: "Total de Itens Listados", value: `${itemsToExport.length} cadastros`, tone: "default" },
              { label: "Volume Físico Somado", value: `${totalUnits.toLocaleString("pt-BR")} un`, tone: "default" },
            ],
            "Valor Total em Estoque",
            formatCurrencyBR(totalValuation),
            currentY,
            onNewPage,
            {
              title: "Nota de Conferência",
              text: `Posição gerada em ${issueDate} (${categoryLabel}). Valores calculados sobre custo unitário cadastrado.`,
            }
          );
        }
      }

      finalizeEditorialPdf(doc, branding, docCode);

      const safeBrand = branding.companyName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Atelie";
      const fileName = isCatalog
        ? `Catalogo_Pecas_${safeBrand}_${dateStr}.pdf`
        : `Relatorio_Estoque_${safeBrand}_${dateStr}.pdf`;

      doc.save(fileName);
      toast.success(
        isCatalog ? "Catálogo com Fotos Exportado!" : "Relatório Exportado!",
        `Arquivo PDF baixado com sucesso contendo ${itemsToExport.length} itens.`
      );
      setActiveScreen("list");
    } catch (err) {
      console.error("PDF export error", err);
      toast.error("Erro no PDF", "Não foi possível gerar o arquivo PDF.");
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // -------------------------------------------------------------
  // DEDICATED SCREENS
  // -------------------------------------------------------------
  if (activeScreen === "add") {
    return (
      <InventoryAddScreen
        onBack={() => setActiveScreen("list")}
        onSave={handleSaveAdd}
        categories={categories}
      />
    );
  }

  if (activeScreen === "edit" && selectedItem) {
    return (
      <InventoryEditScreen
        item={selectedItem}
        onBack={() => setActiveScreen("list")}
        onSave={handleSaveEdit}
        categories={categories}
      />
    );
  }

  if (activeScreen === "adjust" && selectedItem) {
    return (
      <InventoryAdjustScreen
        item={selectedItem}
        onBack={() => setActiveScreen("list")}
        onSave={handleSaveAdjust}
      />
    );
  }

  if (activeScreen === "batch_adjust") {
    const selectedItemsList = inventory.filter((i) => selectedItemIds.includes(i.id));
    return (
      <InventoryBatchAdjustScreen
        selectedItems={selectedItemsList}
        onBack={() => setActiveScreen("list")}
        onSave={handleSaveBatchAdjust}
      />
    );
  }

  const handleSaveConference = (itemId: string, countedQty: number, notes: string) => {
    const item = inventory.find((i) => i.id === itemId);
    if (!item) return;
    const diff = Number((countedQty - item.quantity).toFixed(2));
    adjustStock(
      itemId,
      diff,
      notes || "Conferência física de insumo na bancada",
      item.category,
      item.supplier
    );
    toast.success("Conferência Gravada", `Estoque atualizado para ${countedQty} ${item.unit}.`);
  };

  if (activeScreen === "details" && detailsItem && itemDetailsData) {
    const currentDetailsItem = inventory.find((i) => i.id === detailsItem.id) || detailsItem;
    return (
      <InventoryDetailsScreen
        item={currentDetailsItem}
        itemDetailsData={itemDetailsData}
        onBack={() => setActiveScreen("list")}
        onOpenAdjust={handleOpenAdjust}
        onOpenEdit={handleOpenEdit}
        onSaveConference={handleSaveConference}
      />
    );
  }

  if (activeScreen === "export_pdf") {
    return (
      <InventoryExportPdfScreen
        onBack={() => setActiveScreen("list")}
        categories={categories}
        activeItems={activeItems}
        commercialMode={commercialMode}
        onExport={handleExportPdf}
        isGeneratingPdf={isGeneratingPdf}
      />
    );
  }

  const selectedItemsCount = selectedItemIds.length;

  return (
    <div className="space-y-6 pb-16 font-sans select-none animate-slide-in-up">
      {/* 1. HEADER */}
      <VaultHeader
        title={commercialMode ? "Catálogo Comercial de Insumos" : "Estoque de Insumos"}
        subtitle={
          commercialMode
            ? "Apresentação visual para clientes: escolha cruzes, medalhas e contas com custos protegidos."
            : "Gestão de saldos físicos, reservas, custo médio ponderado e reposição do ateliê."
        }
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setCurrentPage(1);
        }}
        searchPlaceholder="Buscar peça, SKU ou fornecedor..."
        utilities={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={commercialMode ? "success" : "outline"}
              onClick={handleToggleCommercialMode}
              title="Alternar entre modo interno e apresentação para clientes"
              leftIcon={commercialMode ? <EyeOff size={14} /> : <Eye size={14} />}
            >
              {commercialMode ? "Modo Comercial" : "Modo Cliente"}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleOpenExportPdf}
              leftIcon={<Download size={14} />}
            >
              Exportar PDF
            </Button>
          </div>
        }
        primaryAction={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleOpenAdd}
            leftIcon={<Plus size={14} />}
          >
            Novo Insumo
          </Button>
        }
        extraBanner={
          commercialMode ? (
            <Alert
              variant="success"
              title="Modo Comercial Ativo — Vitrine para Clientes · Custos Ocultos"
              action={
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)] cursor-pointer select-none bg-[var(--surface)] px-3 py-1.5 rounded-xl border border-[var(--border)]">
                    <input
                      type="checkbox"
                      checked={showStockInCatalog}
                      onChange={(e) => setShowStockInCatalog(e.target.checked)}
                      className="w-4 h-4 rounded cursor-pointer accent-[var(--primary)]"
                    />
                    <span>Mostrar Saldo Numérico</span>
                  </label>

                  <Button
                    size="sm"
                    variant="success"
                    onClick={handleOpenExportPdf}
                    leftIcon={<FileDown size={14} />}
                  >
                    Gerar PDF com Fotos
                  </Button>
                </div>
              }
            >
              Exibe fotos das peças, crucifixos e contas disponíveis para personalização sem revelar preços de compra.
            </Alert>
          ) : null
        }
      />

      {/* 2. 4-CARD KPI STRIP */}
      <MotionReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <VaultKpiSparkCard
            id="inv-total"
            variant="obsidian"
            icon={<Package size={17} />}
            label="Total de Insumos"
            value={totalItems}
            deltaText={`${itemsWithPhotos} com fotos (${photoCoveragePct}%)`}
            trend={photoCoveragePct >= 60 ? "up" : "neutral"}
            accentHex={chartColors.primary}
            sparkData={
              activeItems.slice(0, 6).map((i) => Math.max(1, i.quantity)).length >= 2
                ? activeItems.slice(0, 6).map((i) => Math.max(1, i.quantity))
                : [12, 24, 18, 32, 28, 40]
            }
            onActionClick={() => {
              setSelectedCategory("all");
              setSelectedStatus("all");
              setOnlyWithPhotosFilter(false);
              setCurrentPage(1);
            }}
          />

          <VaultKpiSparkCard
            id="inv-value"
            variant="light"
            icon={commercialMode ? <Sparkles size={17} /> : <DollarSign size={17} />}
            label={commercialMode ? "Peças Disponíveis" : "Patrimônio em Estoque"}
            value={
              commercialMode
                ? `${normalStock + lowStock} itens`
                : `R$ ${valorTotalGeralEstoque.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
            }
            deltaText={commercialMode ? "Prontas para confecção" : "Custo Médio Ponderado"}
            trend="up"
            accentHex={chartColors.accent}
            sparkData={
              activeItems.slice(0, 6).map((i) => Math.max(1, (i.quantity || 0) * (i.unitValue || 0)))
                .length >= 2
                ? activeItems.slice(0, 6).map((i) => Math.max(1, (i.quantity || 0) * (i.unitValue || 0)))
                : [100, 180, 150, 240, 210, 310]
            }
            onActionClick={handleOpenExportPdf}
            actionTitle="Exportar Catálogo / Posição"
          />

          <VaultKpiGaugeCard
            id="inv-healthy"
            icon={<Check size={17} />}
            label="Pronta Entrega / Alto Saldo"
            value={normalStock}
            deltaText="Saldo acima do mínimo"
            trend="up"
            gaugePercent={healthPct}
            gaugeTopLabel={`${healthPct}%`}
            gaugeBottomLabel="Saudável"
            tone="emerald"
            onActionClick={() => {
              setSelectedStatus(selectedStatus === "available" ? "all" : "available");
              setCurrentPage(1);
            }}
            active={selectedStatus === "available"}
          />

          <VaultKpiGaugeCard
            id="inv-critical"
            icon={<AlertTriangle size={17} />}
            label="Sob Encomenda / Críticos"
            value={lowStock + outOfStock}
            deltaText={`${outOfStock} esgotados no ateliê`}
            trend={lowStock + outOfStock > 0 ? "down" : "up"}
            gaugePercent={criticalPct}
            gaugeTopLabel={`${outOfStock}`}
            gaugeBottomLabel="Zerados"
            tone={outOfStock > 0 ? "rose" : "amber"}
            onActionClick={() => {
              setSelectedStatus(selectedStatus === "critical" ? "all" : "critical");
              setCurrentPage(1);
            }}
            active={selectedStatus === "critical"}
          />
        </div>
      </MotionReveal>

      {/* 3. MIDDLE ANALYTICAL & CATEGORY-TABBED SPLIT ROW */}
      <MotionReveal inView delay={0.04}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-6">
            <VaultSplineChartCard
              title="Saldo Físico vs Estoque Mínimo por Categoria"
              subtitle="Volume disponível comparado ao patamar de segurança"
              primaryLabel="Saldo Físico"
              secondaryLabel="Mínimo Segurança"
              primaryColor={chartColors.primary}
              secondaryColor={chartColors.accent}
              data={categorySplineData}
              valueFormatter={(v) => v.toLocaleString("pt-BR")}
              hasSliceNav={allCategorySplineData.length > 6}
              onPrevSlice={() => setChartOffset((prev) => Math.max(0, prev - 3))}
              onNextSlice={() =>
                setChartOffset((prev) =>
                  prev + 6 < allCategorySplineData.length ? prev + 3 : prev
                )
              }
            />
          </div>

          <Card padding="md" className="xl:col-span-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                    Categorias & Consulta Rápida
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Filtre por grupo de insumos ou acesse direto ficha e saldo
                  </p>
                </div>
                <Button type="button" size="xs" variant="outline" onClick={handleOpenAdd}>
                  + Novo
                </Button>
              </div>

              {/* Category Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setSelectedStatus("all");
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategory === "all" && selectedStatus === "all"
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs"
                      : "bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]"
                  }`}
                >
                  Todas ({activeItems.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedCategory === cat
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs"
                        : "bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Compact High-Density Preview Table */}
              <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)]">
                <div className="hidden sm:grid grid-cols-12 px-3 py-2 bg-[var(--table-header)] text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  <span className="col-span-5">Insumo / SKU</span>
                  <span className="col-span-2 text-right">Saldo</span>
                  <span className="col-span-2 text-right">{commercialMode ? "Status" : "Unit."}</span>
                  <span className="col-span-3 text-right">Ações</span>
                </div>
                {filteredItems.slice(0, 5).map((item) => {
                  const isCritical = item.quantity === 0;
                  const isLow = item.quantity > 0 && item.quantity <= item.minQuantity;

                  return (
                    <React.Fragment key={item.id}>
                      <div className="sm:hidden flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs hover:bg-[var(--table-hover)] transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package size={13} className="text-[var(--fg-subtle)]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--fg)] truncate">{item.name}</p>
                            <div className="flex items-center gap-2 text-[10.5px] font-mono tabular-nums mt-0.5">
                              <span
                                className={`font-bold ${
                                  isCritical
                                    ? "text-rose-600 dark:text-rose-400"
                                    : isLow
                                    ? "text-amber-700 dark:text-amber-400"
                                    : "text-emerald-700 dark:text-emerald-400"
                                }`}
                              >
                                {item.quantity} {item.unit}
                              </span>
                              {!commercialMode && (
                                <span className="text-[var(--fg-muted)]">· R$ {item.unitValue.toFixed(2)}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(item)}
                            title="Ficha Técnica"
                            className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                          >
                            <BarChart2 size={14} />
                          </button>
                          {!commercialMode && (
                            <button
                              type="button"
                              onClick={() => handleOpenAdjust(item)}
                              title="Movimentar Saldo"
                              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                            >
                              <ArrowUpDown size={14} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="hidden sm:grid grid-cols-12 items-center px-3 py-2 text-xs hover:bg-[var(--table-hover)] transition-colors">
                        <div className="col-span-5 flex items-center gap-2 min-w-0 pr-2">
                          <div className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package size={12} className="text-[var(--fg-subtle)]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--fg)] truncate">{item.name}</p>
                            <p className="text-[10px] font-mono text-[var(--fg-subtle)] truncate">
                              {item.code || "INS"}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`col-span-2 text-right font-mono tabular-nums font-bold ${
                            isCritical
                              ? "text-rose-600 dark:text-rose-400"
                              : isLow
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-emerald-700 dark:text-emerald-400"
                          }`}
                        >
                          {item.quantity} {item.unit}
                        </div>

                        <div className="col-span-2 text-right font-mono tabular-nums text-[var(--fg-secondary)]">
                          {commercialMode
                            ? item.quantity > 0
                              ? "Disp."
                              : "Sob enc."
                            : `R$ ${item.unitValue.toFixed(2)}`}
                        </div>

                        <div className="col-span-3 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(item)}
                            title="Ficha Técnica"
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                          >
                            <BarChart2 size={12} />
                          </button>
                          {!commercialMode && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenAdjust(item)}
                                title="Movimentar Saldo"
                                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                              >
                                <ArrowUpDown size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(item)}
                                title="Editar Insumo"
                                className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                              >
                                <Edit3 size={12} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
                {filteredItems.length === 0 && (
                  <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                    Nenhum insumo encontrado para o filtro atual.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </MotionReveal>

      {/* 4. VIEW CONTROLS, QUICK FILTERS & BATCH BAR */}
      <MotionReveal inView delay={0.06}>
        <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center border border-[var(--border)] rounded-xl p-1 bg-[var(--surface-subtle)] overflow-x-auto max-w-full no-scrollbar">
              <button
                type="button"
                onClick={() => setViewMode("catalog")}
                className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 rounded-lg font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === "catalog"
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
                title="Catálogo Visual com Fotos Grandes"
              >
                <BookOpen size={13} />
                <span>Catálogo</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 rounded-lg font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === "cards"
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
                title="Cards Administrativos"
              >
                <Grid size={13} />
                <span>Cards</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-2.5 py-1.5 min-h-[36px] sm:min-h-0 rounded-lg font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === "table"
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
                title="Tabela de Dados com Miniaturas"
              >
                <List size={13} />
                <span>Tabela</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setOnlyWithPhotosFilter(!onlyWithPhotosFilter);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                onlyWithPhotosFilter
                  ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
              }`}
            >
              <ImageIcon size={13} />
              <span>Com Foto ({itemsWithPhotos})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedStatus(selectedStatus === "available" ? "all" : "available");
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                selectedStatus === "available"
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
              }`}
            >
              <Check size={13} />
              <span>Disponíveis</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedStatus(selectedStatus === "critical" ? "all" : "critical");
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                selectedStatus === "critical"
                  ? "bg-rose-600 border-rose-600 text-white"
                  : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
              }`}
            >
              <AlertTriangle size={13} />
              <span>Críticos ({lowStock + outOfStock})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setIsSelectionMode(!isSelectionMode);
                setSelectedItemIds([]);
              }}
              className={`px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isSelectionMode
                  ? "bg-[var(--primary-soft)] border-[var(--primary-soft-border)] text-[var(--primary)]"
                  : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:text-[var(--fg)]"
              }`}
            >
              <CheckSquare size={13} />
              <span>{isSelectionMode ? "Cancelar Seleção" : "Ações em Lote"}</span>
            </button>

            {isSelectionMode && selectedItemsCount > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[var(--fg)] font-mono tabular-nums">
                  {selectedItemsCount} {selectedItemsCount === 1 ? "item" : "itens"}
                </span>
                <Button size="sm" onClick={handleOpenBatchAdjust} leftIcon={<Package size={13} />}>
                  Movimentar Lote
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setShowBatchDeleteModal(true)}
                  leftIcon={<Trash2 size={13} />}
                >
                  Excluir
                </Button>
              </div>
            )}
          </div>
        </Card>
      </MotionReveal>

      {/* VIEW MODE 1: SHOWROOM CATALOG */}
      {viewMode === "catalog" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {paginatedItems.map((item) => {
            const hasImage = Boolean(item.imageUrl && item.imageUrl.trim() !== "");
            const isAvailable = item.quantity > 0;

            return (
              <Card
                key={item.id}
                padding="sm"
                hoverable
                className="flex flex-col justify-between group"
              >
                <div>
                  <div className="relative w-full h-44 sm:h-48 rounded-xl overflow-hidden bg-[var(--surface-subtle)] border border-[var(--border)] mb-3.5 flex items-center justify-center">
                    {hasImage ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                        <div className="w-11 h-11 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--primary)] mb-2">
                          <Sparkles size={20} />
                        </div>
                        <span className="text-xs font-semibold text-[var(--fg-secondary)]">
                          Sem Foto Cadastrada
                        </span>
                        <span className="text-[10px] text-[var(--fg-subtle)] mt-0.5">{item.category}</span>
                      </div>
                    )}

                    {hasImage && (
                      <button
                        type="button"
                        onClick={() => setZoomedImage({ url: item.imageUrl!, title: item.name })}
                        className="absolute bottom-2 right-2 w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg bg-slate-900/70 hover:bg-slate-900/90 text-white transition-opacity opacity-100 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                        title="Ampliar Foto"
                      >
                        <Maximize2 size={13} />
                      </button>
                    )}

                    <div className="absolute top-2.5 right-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs ${
                          isAvailable
                            ? "bg-emerald-600 text-white"
                            : "bg-amber-600 text-white"
                        }`}
                      >
                        {isAvailable ? "Disponível" : "Sob Encomenda"}
                      </span>
                    </div>

                    <div className="absolute top-2.5 left-2.5">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--surface)]/95 text-[var(--fg)] shadow-xs border border-[var(--border)]">
                        {item.code || "INS-000"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 px-0.5">
                    <span className="text-[10.5px] font-semibold text-[var(--fg-subtle)] block">
                      {item.category}
                    </span>
                    <h3 className="font-bold text-sm text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors line-clamp-2">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="text-[11px] text-[var(--fg-muted)] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 px-0.5">
                  <div>
                    {commercialMode ? (
                      <div>
                        {showStockInCatalog ? (
                          <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)] block">
                            {item.quantity} {item.unit}
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block">
                            Pronta Entrega
                          </span>
                        )}
                        <span className="text-[9.5px] text-[var(--fg-subtle)] block">Personalização</span>
                      </div>
                    ) : (
                      <div>
                        <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)] block">
                          R$ {item.unitValue.toFixed(4)}
                        </span>
                        <span className="text-[10px] text-[var(--fg-muted)] block font-mono tabular-nums">
                          Saldo: {item.quantity} {item.unit}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(item)}
                      title="Ver Ficha Técnica"
                      className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors cursor-pointer"
                    >
                      <BarChart2 size={13} />
                    </button>
                    {!commercialMode && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenAdjust(item)}
                          title="Movimentar Saldo"
                          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors cursor-pointer"
                        >
                          <ArrowUpDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          title="Editar Foto e Insumo"
                          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition-colors cursor-pointer"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({ id: item.id, name: item.name })}
                          title="Excluir"
                          className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-rose-500/10 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                title="Nenhum insumo encontrado"
                description="Não há insumos cadastrados para os critérios ou filtros selecionados."
                action={
                  <Button size="sm" variant="primary" onClick={handleOpenAdd} leftIcon={<Plus size={14} />}>
                    Cadastrar Primeiro Insumo
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 2: COMPACT ADMINISTRATIVE CARDS */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedItems.map((item) => (
            <Card key={item.id} padding="md" hoverable className="flex flex-col justify-between space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package size={20} className="text-[var(--fg-subtle)]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-2">
                    <Badge variant="neutral" size="sm">
                      {item.code}
                    </Badge>
                    <Badge
                      variant={
                        item.quantity === 0
                          ? "danger"
                          : item.quantity <= item.minQuantity
                          ? "warning"
                          : "emerald"
                      }
                      size="sm"
                    >
                      {item.quantity} {item.unit}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-sm text-[var(--fg)] mt-1.5 truncate">{item.name}</h3>
                  <p className="text-[11px] text-[var(--fg-muted)]">{item.category}</p>
                  {!commercialMode && (
                    <p className="text-xs font-mono tabular-nums font-bold text-[var(--fg)] mt-1">
                      R$ {item.unitValue.toFixed(4)} / {item.unit}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <Button size="sm" variant="outline" onClick={() => handleOpenDetails(item)}>
                  Ficha Técnica
                </Button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenAdjust(item)}
                    className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] cursor-pointer"
                    title="Ajustar Saldo"
                  >
                    <ArrowUpDown size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] cursor-pointer"
                    title="Editar"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm({ id: item.id, name: item.name })}
                    className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] hover:bg-rose-500/10 text-[var(--fg-muted)] hover:text-rose-600 cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </Card>
          ))}

          {filteredItems.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                title="Nenhum insumo encontrado"
                description="Não há insumos cadastrados para os critérios ou filtros selecionados."
                action={
                  <Button size="sm" variant="primary" onClick={handleOpenAdd} leftIcon={<Plus size={14} />}>
                    Cadastrar Primeiro Insumo
                  </Button>
                }
              />
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 3: HIGH-DENSITY TABLE */}
      {viewMode === "table" && (
        <Card padding="none" className="overflow-hidden">
          {/* Mobile List Cards (< md) */}
          <div className="block md:hidden divide-y divide-[var(--border-subtle)]">
            {filteredItems.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                  title="Nenhum insumo encontrado"
                  description="Não há insumos cadastrados para os critérios ou filtros selecionados."
                  action={
                    <Button size="sm" variant="primary" onClick={handleOpenAdd} leftIcon={<Plus size={14} />}>
                      Cadastrar Primeiro Insumo
                    </Button>
                  }
                />
              </div>
            ) : (
              paginatedItems.map((item) => {
                const isLow = item.quantity <= item.minQuantity && item.quantity > 0;
                const isCritical = item.quantity === 0;
                const isSelected = selectedItemIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-3 transition-colors ${
                      isSelected ? "bg-[var(--primary-soft)]" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {isSelectionMode && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              if (isSelected) {
                                setSelectedItemIds(selectedItemIds.filter((id) => id !== item.id));
                              } else {
                                setSelectedItemIds([...selectedItemIds, item.id]);
                              }
                            }}
                            className="w-5 h-5 rounded cursor-pointer shrink-0 accent-[var(--primary)]"
                          />
                        )}
                        <div
                          onClick={() => item.imageUrl && setZoomedImage({ url: item.imageUrl, title: item.name })}
                          className={`w-12 h-12 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center ${
                            item.imageUrl ? "cursor-pointer" : ""
                          }`}
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon size={16} className="text-[var(--fg-subtle)]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono font-bold text-[var(--fg-muted)]">
                              {item.code || "INS-000"}
                            </span>
                            <span className="text-[10px] text-[var(--fg-subtle)] truncate">
                              · {item.category}
                            </span>
                          </div>
                          <h4 className="font-bold text-xs text-[var(--fg)] truncate mt-0.5">{item.name}</h4>
                          {item.supplier && (
                            <p className="text-[10.5px] text-[var(--fg-muted)] truncate">{item.supplier}</p>
                          )}
                        </div>
                      </div>

                      <Badge variant={isCritical ? "danger" : isLow ? "warning" : "emerald"} size="sm">
                        {item.quantity} {item.unit}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        {!commercialMode ? (
                          <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {item.unitValue.toFixed(4)}/{item.unit}
                          </span>
                        ) : (
                          <Badge variant={item.status === "active" ? "emerald" : "neutral"} size="sm">
                            {item.status === "active" ? "Ativo" : "Inativo"}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(item)}
                          title="Ficha Técnica"
                          className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          <BarChart2 size={14} />
                        </button>
                        {!commercialMode && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenAdjust(item)}
                              title="Movimentar Saldo"
                              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                            >
                              <ArrowUpDown size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              title="Editar"
                              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm({ id: item.id, name: item.name })}
                              title="Excluir"
                              className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--table-header)] text-[10.5px] font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
                  {isSelectionMode && <th className="py-3 px-3 w-10 text-center">Sel</th>}
                  <th className="py-3 px-3 w-14 text-center">Foto</th>
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Nome do Insumo</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Fornecedor</th>
                  {!commercialMode && <th className="py-3 px-4 text-right">Valor Unit.</th>}
                  <th className="py-3 px-4 text-center">Saldo</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {paginatedItems.map((item) => {
                  const isLow = item.quantity <= item.minQuantity && item.quantity > 0;
                  const isCritical = item.quantity === 0;

                  return (
                    <tr key={item.id} className="hover:bg-[var(--table-hover)] transition-colors">
                      {isSelectionMode && (
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedItemIds.includes(item.id)}
                            onChange={() => {
                              if (selectedItemIds.includes(item.id)) {
                                setSelectedItemIds(selectedItemIds.filter((id) => id !== item.id));
                              } else {
                                setSelectedItemIds([...selectedItemIds, item.id]);
                              }
                            }}
                            className="rounded cursor-pointer accent-[var(--primary)]"
                          />
                        </td>
                      )}

                      <td className="py-2.5 px-3 text-center">
                        <div
                          onClick={() => item.imageUrl && setZoomedImage({ url: item.imageUrl, title: item.name })}
                          className={`w-9 h-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden mx-auto flex items-center justify-center ${
                            item.imageUrl ? "cursor-pointer hover:ring-2 hover:ring-[var(--primary)]" : ""
                          }`}
                          title={item.imageUrl ? "Clique para ampliar foto" : "Sem foto cadastrada"}
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon size={14} className="text-[var(--fg-subtle)]" />
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-[var(--fg-muted)]">
                        {item.code || "INS-000"}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[var(--fg)]">{item.name}</td>
                      <td className="py-3 px-4 text-[var(--fg-secondary)]">{item.category}</td>
                      <td className="py-3 px-4 text-[var(--fg-muted)]">{item.supplier || "—"}</td>
                      {!commercialMode && (
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {item.unitValue.toFixed(4)}
                        </td>
                      )}
                      <td className="py-3 px-4 text-center font-mono tabular-nums">
                        <Badge variant={isCritical ? "danger" : isLow ? "warning" : "emerald"} size="sm">
                          {item.quantity} {item.unit}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={item.status === "active" ? "emerald" : "neutral"} size="sm">
                          {item.status === "active" ? "Ativo" : "Inativo"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenDetails(item)}
                            title="Ficha Técnica & Rastreabilidade"
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer transition-colors"
                          >
                            <BarChart2 size={13} />
                          </button>
                          <button
                            onClick={() => handleOpenAdjust(item)}
                            title="Movimentar Saldo"
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer transition-colors"
                          >
                            <ArrowUpDown size={13} />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(item)}
                            title="Editar Insumo e Foto"
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer transition-colors"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ id: item.id, name: item.name })}
                            title="Excluir"
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={10} className="p-8">
                      <EmptyState
                        icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                        title="Nenhum insumo encontrado"
                        description="Não há insumos cadastrados para os critérios ou filtros selecionados."
                        action={
                          <Button size="sm" variant="primary" onClick={handleOpenAdd} leftIcon={<Plus size={14} />}>
                            Cadastrar Primeiro Insumo
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={Math.ceil(filteredItems.length / itemsPerPage)}
        totalItems={filteredItems.length}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={(val) => {
          setItemsPerPage(val);
          setCurrentPage(1);
        }}
        labelSingular="matéria-prima"
        labelPlural="matérias-primas"
      />

      {/* 5. BOTTOM 3-COLUMN ACTIONABLE BENTO */}
      <MotionReveal inView delay={0.05}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
          <Card padding="md" className="md:col-span-2 lg:col-span-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Movimentações Recentes
              </h3>
              <span className="text-xs font-mono text-[var(--fg-subtle)]">
                {recentMovements.length} registros
              </span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border)] rounded-xl overflow-hidden">
              {recentMovements.map((mov) => {
                const isOut = mov.type === "saida" || mov.type === "perda";
                return (
                  <button
                    key={mov.id}
                    type="button"
                    onClick={() => handleOpenDetails(mov.item)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[var(--table-hover)] transition-colors cursor-pointer text-left"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-[var(--fg)] truncate">{mov.item.name}</p>
                      <p className="text-[10.5px] text-[var(--fg-muted)] truncate">
                        {mov.reason || mov.type}
                      </p>
                    </div>
                    <span
                      className={`font-mono tabular-nums font-bold shrink-0 ${
                        isOut
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {isOut ? "-" : "+"}
                      {Math.abs(mov.amount)} {mov.item.unit}
                    </span>
                  </button>
                );
              })}
              {recentMovements.length === 0 && (
                <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                  Nenhuma movimentação registrada recentemente.
                </div>
              )}
            </div>
          </Card>

          <div className="md:col-span-1 lg:col-span-3">
            <VaultRecommendationCard
              title="Recomendação de Reposição"
              description={
                restockQueue.length > 0
                  ? "Insumos com saldo físico igual ou inferior ao mínimo de segurança configurado."
                  : "Todos os insumos ativos estão acima do nível mínimo de segurança."
              }
              metricValue={`${restockQueue.length} ${restockQueue.length === 1 ? "Insumo" : "Insumos"}`}
              metricLabel={`${outOfStock} zerados`}
              trendData={
                allCategorySplineData.map((d) => Math.max(1, d.primary)).length >= 2
                  ? allCategorySplineData.map((d) => Math.max(1, d.primary))
                  : [18, 22, 19, 27, 30, 36]
              }
              primaryLabel="Ver Críticos"
              onPrimaryClick={() => {
                setSelectedStatus("critical");
                setCurrentPage(1);
              }}
              secondaryLabel={isSelectionMode ? "Movimentar Lote" : "Exportar PDF"}
              onSecondaryClick={() => {
                if (isSelectionMode && selectedItemIds.length > 0) handleOpenBatchAdjust();
                else handleOpenExportPdf();
              }}
            />
          </div>

          <Card padding="md" className="md:col-span-1 lg:col-span-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Aguardando Reposição
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSelectedStatus("critical");
                  setCurrentPage(1);
                }}
                className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] flex items-center gap-1 cursor-pointer"
              >
                <span>Ver Todos</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div className="space-y-2">
              {restockQueue.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--fg)] truncate">{item.name}</p>
                    <p
                      className={`text-[10.5px] font-mono tabular-nums ${
                        item.quantity === 0
                          ? "text-rose-600 dark:text-rose-400 font-bold"
                          : "text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      Saldo: {item.quantity} / mín. {item.minQuantity} {item.unit}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => handleOpenAdjust(item)}
                  >
                    Repor
                  </Button>
                </div>
              ))}
              {restockQueue.length === 0 && (
                <div className="py-8 text-center text-xs text-[var(--fg-subtle)]">
                  Estoque abastecido acima do mínimo em todas as categorias.
                </div>
              )}
            </div>
          </Card>
        </div>
      </MotionReveal>

      {/* PHOTO ZOOM MODAL */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <Card
            padding="md"
            className="max-w-lg w-full space-y-3 shadow-[var(--shadow-elevated)] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <h4 className="font-bold text-sm text-[var(--fg)] truncate pr-2">
                {zoomedImage.title}
              </h4>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                aria-label="Fechar ampliação"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="w-full h-80 rounded-xl overflow-hidden bg-[var(--surface-subtle)] flex items-center justify-center">
              <img
                src={zoomedImage.url}
                alt={zoomedImage.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </Card>
        </div>
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => {
          if (!deleteConfirm) return;
          deleteInventoryItem(deleteConfirm.id);
          toast.success("Insumo Excluído", `"${deleteConfirm.name}" foi removido do estoque.`);
          setDeleteConfirm(null);
        }}
        title="Confirmar Exclusão de Matéria-Prima"
        description={`Deseja realmente excluir "${deleteConfirm?.name}"? Esta operação é irreversível.`}
        confirmText="Sim, Excluir"
        variant="danger"
      />

      {/* BATCH DELETE CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={showBatchDeleteModal}
        onClose={() => setShowBatchDeleteModal(false)}
        onConfirm={() => {
          selectedItemIds.forEach((id) => deleteInventoryItem(id));
          toast.success("Exclusão em Lote", `${selectedItemIds.length} insumos foram excluídos.`);
          setSelectedItemIds([]);
          setIsSelectionMode(false);
          setShowBatchDeleteModal(false);
        }}
        title="Excluir Múltiplos Insumos"
        description={`Deseja excluir permanentemente os ${selectedItemsCount} insumos selecionados?`}
        confirmText="Sim, Excluir Selecionados"
        variant="danger"
      />
    </div>
  );
};
