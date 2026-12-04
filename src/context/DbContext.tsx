'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { applyThemeColors, applyThemeMode } from '../utils/theme';
import { 
  Tenant,
  Atelier,
  Client, 
  InventoryItem, 
  InventoryMovement,
  Product, 
  Quote, 
  Order, 
  ProductionTask, 
  FinancialTransaction, 
  SystemSettings,
  QuoteStatus,
  OrderStatus,
  ProductionStatus,
  OrderTimelineEvent,
  SystemNotification,
  AppUser,
  DocumentSnapshot,
  AgendaActivity,
  AuditLog,
  ReceiptOcrData,
  AccountPayable,
  AccountReceivable,
  ReceivableStatus,
  OnlinePaymentCharge,
  OnlinePaymentConfig
} from '../types/erp';
import { roundCurrency, roundQty, safeNumber, calculateWeightedAverageCost } from '../utils/finance';
import { addDaysLocal, addMonthsClamped, getTodayLocalIso } from '../utils/date';
import { toast } from '../components/Toast';
import { safeStorage } from '../utils/storage';

 interface DbContextType {
 // Multi-Tenant Core
 tenants: Tenant[];
 currentTenant: Tenant;
 switchTenant: (tenantId: string) => void;
 createTenant: (tenant: Omit<Tenant, 'id' | 'createdAt'>) => Promise<Tenant>;
 updateTenant: (id: string, tenant: Partial<Tenant>) => Promise<Tenant>;
 deleteTenant: (id: string) => Promise<boolean>;

 // Ateliês Operacionais da Organização (1 operador = 1 ateliê exclusivo)
 ateliers: Atelier[];
 allAteliers: Atelier[];
 currentAtelier: Atelier | null;
 setCurrentAtelier: (atelier: Atelier | null) => void;
 addAtelier: (atelier: Omit<Atelier, 'id' | 'createdAt'>) => Promise<{ success: boolean; atelier?: Atelier; error?: string }>;
 updateAtelier: (id: string, atelier: Partial<Atelier>) => Promise<{ success: boolean; atelier?: Atelier; error?: string }>;
 deleteAtelier: (id: string, targetAtelierId?: string) => Promise<{ success: boolean; error?: string }>;
 assignOperatorToAtelier: (atelierId: string, operatorId: string) => Promise<{ success: boolean; error?: string }>;
 removeOperatorFromAtelier: (atelierId: string, operatorId: string) => Promise<{ success: boolean; error?: string }>;

 clients: Client[];
 inventory: InventoryItem[];
 products: Product[];
 quotes: Quote[];
 orders: Order[];
 productionTasks: ProductionTask[];
 transactions: FinancialTransaction[];
 settings: SystemSettings;
 notifications: SystemNotification[];
 
 // Auth simulation
 user: AppUser | null;
 users: AppUser[];
 allUsers?: AppUser[];
 login: (usernameOrEmail: string, password: string) => boolean;
 logout: () => void;
 recoverPassword: (email: string) => boolean;

 // User CRUD Methods
 addUser: (user: Omit<AppUser, 'id'>) => void;
 updateUser: (id: string, user: Partial<AppUser>) => void;
 deleteUser: (id: string) => void;

 // CRUD Methods
 addClient: (client: Omit<Client, 'id' | 'createdAt'>) => void;
 updateClient: (id: string, client: Partial<Client>) => void;
 deleteClient: (id: string) => void;

 addInventoryItem: (item: Omit<InventoryItem, 'id' | 'createdAt'>) => void;
 updateInventoryItem: (id: string, item: Partial<InventoryItem>) => void;
 deleteInventoryItem: (id: string) => void;
 adjustStock: (id: string, amount: number, notes: string, category: string, contactName: string, newUnitValue?: number, customExpenseValue?: number) => void;

 addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => void;
 updateProduct: (id: string, product: Partial<Product>) => void;
 deleteProduct: (id: string) => void;

 addQuote: (quote: Omit<Quote, 'id' | 'createdAt'>) => void;
 updateQuote: (id: string, quote: Partial<Quote>) => void;
 deleteQuote: (id: string) => void;
 duplicateQuote: (id: string) => void;
 convertToOrder: (id: string) => { success: boolean; error?: string; missingMaterials?: { name: string; required: number; available: number; unit: string }[] };

 addOrder: (order: Omit<Order, 'id' | 'createdAt' | 'orderNumber' | 'timeline'>) => { success: boolean; error?: string; missingMaterials?: { name: string; required: number; available: number; unit: string }[] };
 updateOrder: (id: string, order: Partial<Order>) => void;
 deleteOrder: (id: string) => void;
 cancelOrder: (id: string) => void;
 addOrderTimeline: (id: string, description: string) => void;

 updateProductionTask: (id: string, task: Partial<ProductionTask>) => void;
 
 addTransaction: (transaction: Omit<FinancialTransaction, 'id' | 'createdAt'>) => void;
 updateTransaction: (id: string, transaction: Partial<FinancialTransaction>) => void;
 deleteTransaction: (id: string) => void;

 updateSettings: (settings: Partial<SystemSettings>) => void;

 // Notification methods
 addNotification: (title: string, message: string, type: SystemNotification['type']) => void;
 toggleNotificationRead: (id: string) => void;
 markNotificationAsRead: (id: string) => void;
 markAllNotificationsAsRead: () => void;
 clearNotification: (id: string) => void;
 clearAllNotifications: () => void;
 scanReceipt: (imageBase64: string) => Promise<{ success: boolean; data?: ReceiptOcrData; error?: string }>;
 importFinancialFile: (fileType: 'csv' | 'ofx' | 'xlsx', fileContent: string) => Promise<{ success: boolean; count?: number; error?: string }>;
 resetSystem: () => void;

 // Agenda and Audit Log methods
 agendaActivities: AgendaActivity[];
 auditLogs: AuditLog[];
 addAgendaActivity: (activity: Omit<AgendaActivity, 'id' | 'createdAt'>) => void;
 updateAgendaActivity: (id: string, activity: Partial<AgendaActivity>) => void;
 deleteAgendaActivity: (id: string) => void;
 addAuditLog: (log: Omit<AuditLog, 'id' | 'timestamp'>) => void;
 syncAllData: () => void;

 // Contas a Pagar, Contas a Receber e Gateway
 payables: AccountPayable[];
 receivables: AccountReceivable[];
 paymentCharges: OnlinePaymentCharge[];
 paymentConfig: OnlinePaymentConfig;
 addPayable: (payable: Omit<AccountPayable, 'id' | 'createdAt'>) => Promise<void>;
 updatePayable: (id: string, payable: Partial<AccountPayable>) => Promise<void>;
 deletePayable: (id: string) => Promise<void>;
 settlePayable: (id: string, paidAmount: number, paymentDate: string, paymentMethod: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
 addReceivable: (receivable: Omit<AccountReceivable, 'id' | 'createdAt'>) => Promise<void>;
 updateReceivable: (id: string, receivable: Partial<AccountReceivable>) => Promise<void>;
 deleteReceivable: (id: string) => Promise<void>;
 settleReceivable: (id: string, receivedAmount: number, receiptDate: string, paymentMethod: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
 createPaymentCheckout: (params: { receivableId?: string; orderId?: string; customerName: string; customerDocument?: string; amount: number; method: 'pix' | 'credit_card' | 'bank_slip'; installments?: number }) => Promise<OnlinePaymentCharge>;
 simulateWebhookPayment: (chargeId: string) => Promise<boolean>;
 refundCharge: (chargeId: string, reason?: string) => Promise<boolean>;
 updatePaymentConfig: (config: Partial<OnlinePaymentConfig>) => Promise<void>;
 exportFinancialReport: (type: 'transactions' | 'payables' | 'receivables' | 'cashflow') => Promise<{ success: boolean; filename?: string; error?: string }>;
}

const DbContext = createContext<DbContextType | undefined>(undefined);

export const useDb = () => {
 const context = useContext(DbContext);
 if (!context) throw new Error('useDb must be used within a DbProvider');
 return context;
};

// Initial Seed Data
const defaultSettings: SystemSettings = {
 companyName: "",
 logo: "",
 slogan: "",
 razaoSocial: "",
 nomeFantasia: "",
 cnpj: "",
 inscricaoEstadual: "",
 address: "",
 phone: "",
 whatsapp: "",
 email: "",
 website: "",
 socialMedia: "",
 favicon: "",
 institutionalPhoto: "",
 firstSetup: true,
 userPhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=150&auto=format&fit=crop",
 userName: "Admin",
 userRole: "Administrador",
 userEmail: "admin@atelie.com",
 userPhone: "",
 userLanguage: "pt-BR",
userTimezone: "GMT-3",
 laborHourlyRate: 25.00,
 indirectCosts: 5.50,
 defaultMarginPercent: 120,
 minMarginPercent: 50,
 idealMarginPercent: 120,
 taxPercent: 6,
 commissionPercent: 10,
 defaultDiscountPercent: 5,
  theme: 'light',
  primaryColor: '#D4AF37',
  secondaryColor: '#1E293B',
  accentColor: '#059669',
  brandIcon: 'compass',
  systemTagline: 'ERP Artesanal',
  cardStyle: 'modern',
  borderRadius: '16px',
  shadowStyle: 'soft',
  density: 'normal',
  typography: 'Inter',
  dashboardLayout: 'grid',
  docLogo: "📿",
  docHeader: "Ateliê Sagrado - Artigos Religiosos & Terços",
  docFooter: "Agradecemos pela preferência! Feito sob encomenda com dedicação.",
  docFinalMessage: "Que esta peça traga paz e bênçãos para o seu lar.",
  docSignature: "Rosana Santos - Gestora de Vendas",
  docNotes: "Garantia permanente sobre o folheado a ouro e pérolas naturais.",
  backupFrequency: 'weekly',
  currencyFormat: 'BRL',
  dateFormat: 'DD/MM/YYYY',
  autoNumberingPattern: 'PED-YYYY-XXXX',
  notificationsEnabled: true
};

const initialTenants: Tenant[] = [
  {
    id: "tenant_atelie_sagrado",
    name: "Ateliê Sagrado",
    slug: "atelie-sagrado",
    document: "12.345.678/0001-90",
    razaoSocial: "Ateliê Sagrado Arte Sacra LTDA",
    nomeFantasia: "Ateliê Sagrado",
    email: "contato@ateliesagrado.com.br",
    phone: "(11) 98765-4321",
    address: "Rua das Flores, 120 - Centro, São Paulo/SP",
    primaryColor: "#D4AF37",
    secondaryColor: "#1E293B",
    accentColor: "#059669",
    brandIcon: "compass",
    systemTagline: "ERP Artesanal",
    planId: "professional",
    status: "active",
    ownerId: "user_admin",
    createdAt: "2026-01-01T00:00:00.000Z"
  },
  {
    id: "tenant_luz_divina",
    name: "Studio Luz Divina",
    slug: "luz-divina",
    document: "98.765.432/0001-10",
    razaoSocial: "Luz Divina Artesanatos ME",
    nomeFantasia: "Studio Luz Divina",
    email: "contato@luzdivina.com",
    phone: "(21) 98888-7777",
    address: "Rua do Rosário, 88 - Centro, Rio de Janeiro/RJ",
    primaryColor: "#10B981",
    planId: "basic",
    status: "active",
    ownerId: "user_admin_luz",
    createdAt: "2026-03-01T00:00:00.000Z"
  }
];

export const initialAteliers: Atelier[] = [
  // --- ORGANIZAÇÃO 1: ATELIÊ SAGRADO ---
  {
    id: "atl_sagrado_matriz",
    organizationId: "tenant_atelie_sagrado",
    name: "Ateliê Sagrado - Matriz & Ourivesaria",
    code: "ATL-MATRIZ",
    slug: "matriz-ourivesaria",
    address: "Rua Domingos de Morais, 500 - Vila Mariana, São Paulo/SP",
    phone: "(11) 98765-4321",
    managerId: "user_admin",
    operatorIds: ["user_admin", "user_rosana", "user_lucas"],
    isActive: true,
    notes: "Bancada principal para ourivesaria fina, cravação de pedras e atendimento executivo.",
    createdAt: "2026-05-01T08:00:00Z"
  },
  {
    id: "atl_sagrado_restauro",
    organizationId: "tenant_atelie_sagrado",
    name: "Bancada Especial de Restauro e Polimento",
    code: "ATL-RESTAURO",
    slug: "bancada-restauro",
    address: "Rua Domingos de Morais, 504 - Anexo Técnico, São Paulo/SP",
    phone: "(11) 96543-2109",
    managerId: "user_admin",
    operatorIds: ["user_marcos"],
    isActive: true,
    notes: "Unidade técnica voltada para restauro devocional e banho químico.",
    createdAt: "2026-05-05T09:00:00Z"
  },

  // --- ORGANIZAÇÃO 2: STUDIO LUZ DIVINA ---
  {
    id: "atl_luz_principal",
    organizationId: "tenant_luz_divina",
    name: "Studio Luz Divina - Cristal & Cera",
    code: "ATL-LUZ-01",
    slug: "studio-luz-cristal",
    address: "Praça XV de Novembro, 34 - Centro, Rio de Janeiro/RJ",
    phone: "(21) 98888-7777",
    managerId: "user_admin_luz",
    operatorIds: ["user_admin_luz", "user_carlos_luz", "user_mariana_luz"],
    isActive: true,
    notes: "Confecção artesanal de terços de cristal aurora boreal e decenários.",
    createdAt: "2026-05-02T10:00:00Z"
  }
];

export const DbProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
 const [tenants, setTenants] = useState<Tenant[]>(initialTenants);
 const [currentTenantId, setCurrentTenantId] = useState<string>('tenant_atelie_sagrado');
 const [ateliers, setAteliers] = useState<Atelier[]>(initialAteliers);
 const [currentAtelier, setCurrentAtelier] = useState<Atelier | null>(null);
 const [clients, setClients] = useState<Client[]>([]);
 const [inventory, setInventory] = useState<InventoryItem[]>([]);
 const [products, setProducts] = useState<Product[]>([]);
 const [quotes, setQuotes] = useState<Quote[]>([]);
 const [orders, setOrders] = useState<Order[]>([]);
 const [productionTasks, setProductionTasks] = useState<ProductionTask[]>([]);
 const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
 const [settings, setSettings] = useState<SystemSettings>(defaultSettings);
 const [user, setUser] = useState<AppUser | null>(null);
 const [users, setUsers] = useState<AppUser[]>([]);
 const [notifications, setNotifications] = useState<SystemNotification[]>([]);
 const [agendaActivities, setAgendaActivities] = useState<AgendaActivity[]>([]);
 const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
 const [payables, setPayables] = useState<AccountPayable[]>([]);
 const [receivables, setReceivables] = useState<AccountReceivable[]>([]);
 const [paymentCharges, setPaymentCharges] = useState<OnlinePaymentCharge[]>([]);
 const [paymentConfig, setPaymentConfig] = useState<OnlinePaymentConfig>({
   enabled: false,
   gateway: 'pix_bacen',
   pixKey: 'pix@ateliesagrado.com.br',
   autoReconcile: true,
   sandbox: true
 });

  const hydrateFromServer = async (tenantOverride?: string) => {
   const token = safeStorage.getItem('as_jwt') || safeStorage.getItem('as_access_token');
   if (!token) return;
   const targetTenant = tenantOverride || safeStorage.getItem('as_active_tenant_id') || currentTenantId;
   try {
    const res = await fetch('/api/database', {
     headers: {
      'Authorization': `Bearer ${token}`,
      ...(targetTenant ? { 'x-tenant-id': targetTenant } : {})
     }
    });
    if (!res.ok) return;
    const data = await res.json();
    const mergeById = <T extends { id: string }>(localArr: T[], serverArr?: T[]): T[] => {
     if (!Array.isArray(serverArr) || serverArr.length === 0) return localArr;
     const map = new Map<string, T>();
     localArr.forEach(item => map.set(item.id, item));
     serverArr.forEach(item => map.set(item.id, item));
     return Array.from(map.values());
    };
    if (Array.isArray(data.tenants) && data.tenants.length > 0) {
     setTenants(prev => {
      const merged = mergeById(prev, data.tenants);
      safeStorage.setItem('as_tenants', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.clients) && data.clients.length > 0) {
     setClients(prev => {
      const merged = mergeById(prev, data.clients);
      safeStorage.setItem('as_clients', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.inventory) && data.inventory.length > 0) {
     setInventory(prev => {
      const merged = mergeById(prev, data.inventory);
      safeStorage.setItem('as_inventory', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.products) && data.products.length > 0) {
     setProducts(prev => {
      const merged = mergeById(prev, data.products);
      safeStorage.setItem('as_products', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.quotes) && data.quotes.length > 0) {
     setQuotes(prev => {
      const merged = mergeById(prev, data.quotes);
      safeStorage.setItem('as_quotes', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.orders) && data.orders.length > 0) {
     setOrders(prev => {
      const merged = mergeById(prev, data.orders);
      safeStorage.setItem('as_orders', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.productionTasks) && data.productionTasks.length > 0) {
     setProductionTasks(prev => {
      const merged = mergeById(prev, data.productionTasks);
      safeStorage.setItem('as_production_tasks', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.transactions) && data.transactions.length > 0) {
     setTransactions(prev => {
      const merged = mergeById(prev, data.transactions);
      safeStorage.setItem('as_transactions', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.payables) && data.payables.length > 0) {
     setPayables(prev => {
      const merged = mergeById(prev, data.payables);
      safeStorage.setItem('as_payables', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.receivables) && data.receivables.length > 0) {
     setReceivables(prev => {
      const merged = mergeById(prev, data.receivables);
      safeStorage.setItem('as_receivables', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.paymentCharges) && data.paymentCharges.length > 0) {
     setPaymentCharges(prev => {
      const merged = mergeById(prev, data.paymentCharges);
      safeStorage.setItem('as_payment_charges', JSON.stringify(merged));
      return merged;
     });
    }
    if (Array.isArray(data.ateliers) && data.ateliers.length > 0) {
     setAteliers(prev => {
      const merged = mergeById(prev, data.ateliers);
      safeStorage.setItem('as_ateliers', JSON.stringify(merged));
      return merged;
     });
    }
    if (data.paymentConfig) {
     setPaymentConfig(prev => {
      const next = { ...prev, ...data.paymentConfig };
      safeStorage.setItem('as_payment_config', JSON.stringify(next));
      return next;
     });
    }
    if (data.settings && typeof data.settings === 'object') {
     setSettings(prev => {
      const resolvedTheme =
        data.settings.theme === 'dark' || data.settings.theme === 'light'
          ? data.settings.theme
          : prev.theme || 'light';
      const next = { ...defaultSettings, ...prev, ...data.settings, theme: resolvedTheme };
      safeStorage.setItem('as_settings', JSON.stringify(next));
      return next;
     });
    }
   } catch {
    // Fallback offline silencioso
   }
  };

 // Initialize and load from LocalStorage
 useEffect(() => {
 const localUser = safeStorage.getItem('as_user');
 let parsedLocalUser: AppUser | null = null;
 if (localUser) {
 try {
 parsedLocalUser = JSON.parse(localUser);
 setUser(parsedLocalUser);
 } catch {
 setUser(null);
 }
 }

 const loadData = <T,>(key: string, initial: T[]): T[] => {
  const stored = safeStorage.getItem(`as_${key}`);
  if (stored) {
   try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed)) return parsed;
    return initial;
   } catch {
    return initial;
   }
  }
  safeStorage.setItem(`as_${key}`, JSON.stringify(initial));
  return initial;
 };

 const loadedTenants = loadData('tenants', initialTenants);
 setTenants(loadedTenants);
 const storedActiveTenantId = safeStorage.getItem('as_active_tenant_id');
 const resolvedTenantId =
  parsedLocalUser?.tenantId ||
  (storedActiveTenantId && loadedTenants.some(t => t.id === storedActiveTenantId) ? storedActiveTenantId : loadedTenants[0]?.id || 'tenant_atelie_sagrado');
 setCurrentTenantId(resolvedTenantId);

 // Purge legacy mock data if detected in localStorage
 ['clients', 'inventory', 'products', 'quotes', 'orders', 'production_tasks', 'transactions', 'payables', 'receivables', 'payment_charges'].forEach(k => {
  const raw = safeStorage.getItem(`as_${k}`);
  if (raw && (raw.includes('"id":"c1"') || raw.includes('"id":"m1"') || raw.includes('"id":"p1"') || raw.includes('"id":"o1"') || raw.includes('"id":"pay1"'))) {
   safeStorage.setItem(`as_${k}`, JSON.stringify([]));
  }
 });

 setClients(loadData('clients', []));
 setInventory(loadData('inventory', []));
 setProducts(loadData('products', []));
 setQuotes(loadData('quotes', []));
 setOrders(loadData('orders', []));
 setProductionTasks(loadData('production_tasks', []));
 setTransactions(loadData('transactions', []));
 setPayables(loadData('payables', []));
 setReceivables(loadData('receivables', []));
 setPaymentCharges(loadData('payment_charges', []));
 const storedPayConfig = safeStorage.getItem('as_payment_config');
 if (storedPayConfig) {
   try { setPaymentConfig(JSON.parse(storedPayConfig)); } catch {}
 }

 setAgendaActivities(loadData('agenda_activities', []));
 setAuditLogs(loadData('audit_logs', []));
 setUsers(loadData('users', []));
 setAteliers(loadData('ateliers', initialAteliers));
 setNotifications(loadData('notifications', []));

 const storedSettings = safeStorage.getItem('as_settings');
 let loadedSettings: SystemSettings = { ...defaultSettings };
 if (storedSettings) {
 try {
  const parsed = JSON.parse(storedSettings);
  loadedSettings = {
    ...defaultSettings,
    ...parsed,
    theme: parsed?.theme === 'dark' ? 'dark' : 'light',
  };
 } catch {
  loadedSettings = { ...defaultSettings };
 }
 } else {
 safeStorage.setItem('as_settings', JSON.stringify(loadedSettings));
 }
 setSettings(loadedSettings);
 applyThemeMode(loadedSettings.theme === 'dark' ? 'dark' : 'light');
 applyThemeColors({
   primaryColor: loadedSettings.primaryColor,
   secondaryColor: loadedSettings.secondaryColor,
   accentColor: loadedSettings.accentColor,
 });

 hydrateFromServer(resolvedTenantId);
 }, []);

 // Real-time inter-tab and auth event synchronization
 useEffect(() => {
  const handleStorageChange = (e: StorageEvent) => {
   if (e.key && e.key.startsWith('as_')) {
    syncAllData();
   }
  };
  const handleAuthChanged = () => {
   const rawUser = safeStorage.getItem('as_user');
   let nextTenantId: string | undefined;
   if (rawUser) {
    try {
     const parsed = JSON.parse(rawUser);
     setUser(parsed);
     nextTenantId = parsed?.tenantId;
    } catch {
     setUser(null);
    }
   } else {
    setUser(null);
   }
   const activeTenant = nextTenantId || safeStorage.getItem('as_active_tenant_id') || undefined;
   if (activeTenant) {
    setCurrentTenantId(activeTenant);
   }
   syncAllData();
   if (rawUser) {
    hydrateFromServer(activeTenant);
   }
  };
  window.addEventListener('storage', handleStorageChange);
  window.addEventListener('as_auth_changed', handleAuthChanged);
  return () => {
   window.removeEventListener('storage', handleStorageChange);
   window.removeEventListener('as_auth_changed', handleAuthChanged);
  };
 }, []);

 // Sincroniza o ateliê ativo automaticamente com a identidade do operador conectado
 useEffect(() => {
  const operatorTenantId = user?.tenantId || (user as any)?.activeTenantId;
  if (operatorTenantId && operatorTenantId !== currentTenantId) {
   const target = tenants.find(t => t.id === operatorTenantId);
   if (target) {
    switchTenant(operatorTenantId);
   } else {
    setCurrentTenantId(operatorTenantId);
    safeStorage.setItem('as_active_tenant_id', operatorTenantId);
   }
  }
 }, [user, tenants, currentTenantId]);

 // Sync theme class reactively with document root
 useEffect(() => {
  applyThemeMode(settings.theme === 'dark' ? 'dark' : 'light');
 }, [settings.theme]);

 // Synchronize global 3-color brand palette with CSS variables & DOM dynamically
 useEffect(() => {
  applyThemeColors({
    primaryColor: settings?.primaryColor,
    secondaryColor: settings?.secondaryColor,
    accentColor: settings?.accentColor,
  });
 }, [settings?.primaryColor, settings?.secondaryColor, settings?.accentColor]);

 // Synchronize institutional document title dynamically
 useEffect(() => {
  if (typeof document !== 'undefined') {
    const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
    const tagline = settings?.systemTagline || 'ERP Artesanal';
    document.title = `${brandName} — ${tagline}`;
  }
 }, [settings?.nomeFantasia, settings?.companyName, settings?.systemTagline]);

 // Save states to local storage
 const saveToLocal = (key: string, data: unknown) => {
 safeStorage.setItem(`as_${key}`, JSON.stringify(data));
 };

 // Auth actions
 const login = (usernameOrEmail: string, password: string): boolean => {
  const storedUsers = safeStorage.getItem('as_users');
  const parsedUsers: AppUser[] = storedUsers ? JSON.parse(storedUsers) : [];
  
  const userMap = new Map<string, AppUser>();
  [...parsedUsers, ...users].forEach(u => userMap.set(u.id, u));

  const userList = Array.from(userMap.values());

  const foundUser = userList.find(u => 
   u.isActive && 
   ((u.username && u.username.toLowerCase() === usernameOrEmail.toLowerCase()) || 
    (u.email && u.email.toLowerCase() === usernameOrEmail.toLowerCase())) && 
   u.password === password
  );

  if (foundUser) {
   const { password: _p, ...safeUser } = foundUser;
   setUser(safeUser);
   safeStorage.setItem('as_user', JSON.stringify(safeUser));
   if (safeUser.tenantId) {
     setCurrentTenantId(safeUser.tenantId);
     safeStorage.setItem('as_active_tenant_id', safeUser.tenantId);
     const targetTenant = tenants.find(t => t.id === safeUser.tenantId);
     if (targetTenant) {
       const tenantPalette = {
         primaryColor: targetTenant.settings?.primaryColor || targetTenant.primaryColor || settings.primaryColor,
         secondaryColor: targetTenant.settings?.secondaryColor || targetTenant.secondaryColor || settings.secondaryColor,
         accentColor: targetTenant.settings?.accentColor || targetTenant.accentColor || settings.accentColor,
       };
       applyThemeColors(tenantPalette);
       setSettings(prev => ({
         ...prev,
         primaryColor: tenantPalette.primaryColor || prev.primaryColor,
         secondaryColor: tenantPalette.secondaryColor || prev.secondaryColor,
         accentColor: tenantPalette.accentColor || prev.accentColor,
         companyName: targetTenant.name || prev.companyName,
         nomeFantasia: targetTenant.nomeFantasia || targetTenant.name || prev.nomeFantasia,
         brandIcon: targetTenant.settings?.brandIcon || targetTenant.brandIcon || prev.brandIcon,
         systemTagline: targetTenant.settings?.systemTagline || targetTenant.systemTagline || prev.systemTagline,
       }));
     }
   }
   window.dispatchEvent(new CustomEvent('as_auth_changed'));
   return true;
  }
  return false;
 };

 const logout = () => {
  setUser(null);
  safeStorage.removeItem('as_user');
  safeStorage.removeItem('as_jwt');
  safeStorage.removeItem('as_access_token');
  window.dispatchEvent(new CustomEvent('as_auth_changed'));
 };

 const recoverPassword = (email: string): boolean => {
  return email.includes('@');
 };

 const getAuthToken = (): string | null => {
   return safeStorage.getItem('as_jwt') || safeStorage.getItem('as_access_token');
 };

 // Helper to build authenticated headers for backend API communication
 const getAuthHeaders = (extraTenantId?: string): Record<string, string> => {
   const token = getAuthToken();
   const orgId = extraTenantId || currentTenantId || 'tenant_atelie_sagrado';
   const headers: Record<string, string> = {
     'Content-Type': 'application/json',
     'x-tenant-id': orgId
   };
   if (token) {
     headers['Authorization'] = `Bearer ${token}`;
   }
   return headers;
 };

 const pushStudioSync = (payload: {
  inventory?: InventoryItem[];
  products?: Product[];
  quotes?: Quote[];
  clients?: Client[];
  settings?: Partial<SystemSettings>;
 }) => {
  if (!getAuthToken()) return;
  const tid = currentTenantId || 'tenant_atelie_sagrado';
  fetch('/api/studio/admin/sync', {
   method: 'POST',
   headers: getAuthHeaders(tid),
   body: JSON.stringify(payload),
  })
   .then((res) => (res.ok ? res.json() : null))
   .then((data) => {
    if (data?.studioQuotes?.length) {
     setQuotes((prev) => {
      const map = new Map<string, Quote>();
      prev.forEach((q) => map.set(q.id, q));
      data.studioQuotes.forEach((sq: Quote) => {
       if (!map.has(sq.id)) map.set(sq.id, sq);
      });
      const merged = Array.from(map.values());
      saveToLocal('quotes', merged);
      return merged;
     });
    }
   })
   .catch(() => {});
 };

 // User CRUD Methods - Cada operador vinculado exclusivamente a 1 único Ateliê
 const addUser = (userData: Omit<AppUser, 'id'>) => {
  const assignedTenantId = userData.tenantId || currentTenantId;
  const isOperatorAdmin = userData.isAdmin !== undefined 
    ? userData.isAdmin 
    : (userData.role === 'Administrador' || Boolean(userData.isOwner));

  const newUser: AppUser = {
   ...userData,
   tenantId: assignedTenantId, // Vínculo 1:1 obrigatório e invariável por operador
   atelierId: userData.atelierId,
   atelierIds: userData.atelierId ? [userData.atelierId] : (userData.atelierIds || []),
   isAdmin: isOperatorAdmin,
   phone: userData.phone || '',
   id: 'user_' + Date.now(),
   createdAt: new Date().toISOString()
  };
  const updated = [...users, newUser];
  setUsers(updated);
  saveToLocal('users', updated);

  // Sincroniza operador no Ateliê exclusivo (1 usuário = 1 ateliê)
  if (newUser.atelierId) {
    setAteliers(prev => {
      const next = prev.map(a => {
        if (a.organizationId === assignedTenantId) {
          if (a.id === newUser.atelierId) {
            return { ...a, operatorIds: Array.from(new Set([...(a.operatorIds || []), newUser.id])) };
          } else {
            return { ...a, operatorIds: (a.operatorIds || []).filter(opId => opId !== newUser.id) };
          }
        }
        return a;
      });
      saveToLocal('ateliers', next);
      return next;
    });
  }

  addAuditLog({
   user: user?.name || 'Administrador',
   action: `Cadastrou o operador "${newUser.name}" (@${newUser.username}) vinculado exclusivamente à Organização ${assignedTenantId}${newUser.atelierId ? ` e Ateliê ${newUser.atelierId}` : ''}`,
   module: 'settings',
   tenantId: assignedTenantId
  });

  fetch('/api/users', {
   method: 'POST',
   headers: getAuthHeaders(assignedTenantId),
   body: JSON.stringify(newUser)
  }).catch(() => {});
 };

 const updateUser = (id: string, updatedFields: Partial<AppUser>) => {
  const exists = users.some(u => u.id === id);
  let updatedUsers: AppUser[];

  if (exists) {
   updatedUsers = users.map(u => {
     if (u.id === id) {
       const targetRole = updatedFields.role || u.role;
       const targetIsAdmin = updatedFields.isAdmin !== undefined 
         ? updatedFields.isAdmin 
         : (targetRole === 'Administrador' || Boolean(u.isOwner));
       const targetTenantId = updatedFields.tenantId || u.tenantId || currentTenantId;

       return {
         ...u,
         ...updatedFields,
         tenantId: targetTenantId,
         atelierId: updatedFields.atelierId !== undefined ? updatedFields.atelierId : u.atelierId,
         atelierIds: updatedFields.atelierId ? [updatedFields.atelierId] : (u.atelierIds || []),
         isAdmin: targetIsAdmin,
         phone: updatedFields.phone !== undefined ? updatedFields.phone : (u.phone || '')
       };
     }
     return u;
   });
  } else {
   const base = (user && (user.id === id || user.email === updatedFields.email)) ? user : {
    id,
    tenantId: updatedFields.tenantId || currentTenantId,
    atelierId: updatedFields.atelierId,
    atelierIds: updatedFields.atelierId ? [updatedFields.atelierId] : [],
    username: updatedFields.username || 'user',
    name: updatedFields.name || 'Operador',
    email: updatedFields.email || '',
    phone: updatedFields.phone || '',
    role: updatedFields.role || 'Administrador',
    isAdmin: updatedFields.isAdmin ?? true,
    isActive: true,
    permissions: { dashboard: true, inventory: true, purchases: true, products: true, pricing: true, clients: true, quotes: true, orders: true, production: true, financial: true, settings: true }
   };
   updatedUsers = [...users, { ...base, ...updatedFields, tenantId: updatedFields.tenantId || base.tenantId || currentTenantId } as AppUser];
  }

  setUsers(updatedUsers);
  saveToLocal('users', updatedUsers);

  const targetUser = updatedUsers.find(u => u.id === id);
  const currentOrgId = targetUser?.tenantId || currentTenantId;

  // Sincroniza operador no Ateliê exclusivo (1 usuário = 1 ateliê)
  if (updatedFields.atelierId !== undefined) {
    const newAtelierId = updatedFields.atelierId;
    setAteliers(prev => {
      const next = prev.map(a => {
        if (a.organizationId === currentOrgId) {
          if (a.id === newAtelierId) {
            return { ...a, operatorIds: Array.from(new Set([...(a.operatorIds || []), id])) };
          } else {
            return { ...a, operatorIds: (a.operatorIds || []).filter(opId => opId !== id) };
          }
        }
        return a;
      });
      saveToLocal('ateliers', next);
      return next;
    });
  }

  if (targetUser) {
    addAuditLog({
     user: user?.name || 'Administrador',
     action: `Atualizou os dados do operador "${targetUser.name}" (Perfil: ${targetUser.role}, Organização: ${targetUser.tenantId})`,
     module: 'settings',
     tenantId: targetUser.tenantId
    });
  }

  if (user && (user.id === id || (user.email && user.email.toLowerCase() === updatedFields.email?.toLowerCase()))) {
   const updatedCurrentUser = { ...user, ...updatedFields } as AppUser;
   setUser(updatedCurrentUser);
   safeStorage.setItem('as_user', JSON.stringify(updatedCurrentUser));
  }

  fetch(`/api/users/${id}`, {
   method: 'PUT',
   headers: getAuthHeaders(currentOrgId),
   body: JSON.stringify(updatedFields)
  }).catch(() => {});
 };

 const deleteUser = (id: string) => {
  const updated = users.filter(u => u.id !== id);
  setUsers(updated);
  saveToLocal('users', updated);

  setAteliers(prev => {
    const next = prev.map(a => ({
      ...a,
      operatorIds: (a.operatorIds || []).filter(opId => opId !== id)
    }));
    saveToLocal('ateliers', next);
    return next;
  });

  fetch(`/api/users/${id}`, {
   method: 'DELETE',
   headers: getAuthHeaders()
  }).catch(() => {});
 };

 // Agenda and Audit Log methods
 const addAuditLog = (logData: Omit<AuditLog, 'id' | 'timestamp'>) => {
  const newLog: AuditLog = {
   ...logData,
   tenantId: (logData as any).tenantId || currentTenantId,
   id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
   timestamp: new Date().toISOString()
  };
  setAuditLogs(prev => {
    if (prev.length > 0) {
     const lastLog = prev[0];
     const isDuplicate = lastLog.action === newLog.action && 
                         lastLog.user === newLog.user && 
                         Math.abs(new Date(lastLog.timestamp).getTime() - new Date(newLog.timestamp).getTime()) < 1000;
     if (isDuplicate) return prev;
    }
    const updated = [newLog, ...prev];
   saveToLocal('audit_logs', updated);
   return updated;
  });
 };

 const addAgendaActivity = (activityData: Omit<AgendaActivity, 'id' | 'createdAt'>) => {
  const newActivity: AgendaActivity = {
   ...activityData,
   tenantId: (activityData as any).tenantId || currentTenantId,
   id: 'activity_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
   createdAt: new Date().toISOString()
  };
  setAgendaActivities(prev => {
   const updated = [newActivity, ...prev];
   saveToLocal('agenda_activities', updated);
   return updated;
  });
 };

 const updateAgendaActivity = (id: string, updatedFields: Partial<AgendaActivity>) => {
  setAgendaActivities(prev => {
   const updated = prev.map(a => {
    if (a.id === id) {
     const updatedActivity = { ...a, ...updatedFields };
     if (updatedFields.status === 'Concluída' && a.status !== 'Concluída') {
      updatedActivity.completedAt = new Date().toLocaleString('pt-BR');
      addAuditLog({
       user: user?.name || 'Administrador',
       action: `Concluiu a atividade: "${a.title}"`,
       module: 'agenda'
      });
     } else if (updatedFields.status === 'Pendente' && a.status !== 'Pendente') {
      updatedActivity.completedAt = undefined;
      addAuditLog({
       user: user?.name || 'Administrador',
       action: `Reabriu a atividade (marcou como Pendente): "${a.title}"`,
       module: 'agenda'
      });
     }
     return updatedActivity;
    }
    return a;
   });
   saveToLocal('agenda_activities', updated);
   return updated;
  });
 };

 const deleteAgendaActivity = (id: string) => {
  setAgendaActivities(prev => {
   const target = prev.find(a => a.id === id);
   if (target) {
    addAuditLog({
     user: user?.name || 'Administrador',
     action: `Excluiu a atividade: "${target.title}"`,
     module: 'agenda'
    });
   }
   const updated = prev.filter(a => a.id !== id);
   saveToLocal('agenda_activities', updated);
   return updated;
  });
 };

 // CLIENTS CRUD
 const addClient = (clientData: Omit<Client, 'id' | 'createdAt'>) => {
 const newClient: Client = {
 ...clientData,
 tenantId: (clientData as any).tenantId || currentTenantId,
 id: 'client_' + Date.now(),
 createdAt: new Date().toISOString()
 };
 const updated = [newClient, ...clients];
 setClients(updated);
 saveToLocal('clients', updated);

 // Generate automated audit log & agenda activity
 addAuditLog({
  user: user?.name || 'Administrador',
  action: `Cadastrou o cliente: "${newClient.name}"`,
  module: 'clients'
 });

 addAgendaActivity({
  time: '10:00',
  date: getTodayLocalIso(),
  title: `Contato de Boas-Vindas: Cliente ${newClient.name}`,
  type: 'meeting',
  status: 'Pendente'
 });
 };

 const updateClient = (id: string, updatedFields: Partial<Client>) => {
 const updated = clients.map(c => c.id === id ? { ...c, ...updatedFields } : c);
 setClients(updated);
 saveToLocal('clients', updated);

 const target = clients.find(c => c.id === id);
 if (target) {
  addAuditLog({
   user: user?.name || 'Administrador',
   action: `Atualizou dados do cliente: "${target.name}"`,
   module: 'clients'
  });
 }
 };

 const deleteClient = (id: string) => {
 // Soft Delete
 const updated = clients.map(c => c.id === id ? { ...c, isDeleted: true } : c);
 setClients(updated);
 saveToLocal('clients', updated);

 const target = clients.find(c => c.id === id);
 if (target) {
  addAuditLog({
   user: user?.name || 'Administrador',
   action: `Excluiu o cliente (Inativado/Soft Delete): "${target.name}"`,
   module: 'clients'
  });
 }
 };

 // INVENTORY CRUD
 const addInventoryItem = (itemData: Omit<InventoryItem, 'id' | 'createdAt'>) => {
 const newItem: InventoryItem = {
 ...itemData,
 quantity: roundQty(Math.max(0, safeNumber(itemData.quantity, 0))),
 unitValue: roundCurrency(Math.max(0, safeNumber(itemData.unitValue, 0))),
 minQuantity: roundQty(Math.max(0, safeNumber(itemData.minQuantity, 0))),
 tenantId: (itemData as any).tenantId || currentTenantId,
 id: 'inv_' + Date.now(),
 createdAt: new Date().toISOString()
 };
 const updated = [newItem, ...inventory];
 setInventory(updated);
 saveToLocal('inventory', updated);
 pushStudioSync({ inventory: updated });
 };

 const updateInventoryItem = (id: string, updatedFields: Partial<InventoryItem>) => {
  const itemBefore = inventory.find(i => i.id === id);
  const sanitizedFields = { ...updatedFields };
  if (sanitizedFields.quantity !== undefined) {
   sanitizedFields.quantity = roundQty(Math.max(0, safeNumber(sanitizedFields.quantity, 0)));
  }
  if (sanitizedFields.unitValue !== undefined) {
   sanitizedFields.unitValue = roundCurrency(Math.max(0, safeNumber(sanitizedFields.unitValue, 0)));
  }
  if (sanitizedFields.minQuantity !== undefined) {
   sanitizedFields.minQuantity = roundQty(Math.max(0, safeNumber(sanitizedFields.minQuantity, 0)));
  }
  const updated = inventory.map(i => i.id === id ? { ...i, ...sanitizedFields } : i);
  setInventory(updated);
  saveToLocal('inventory', updated);
  pushStudioSync({ inventory: updated });

  const itemAfter = updated.find(i => i.id === id);
  if (itemBefore && itemAfter && updatedFields.quantity !== undefined && updatedFields.quantity !== itemBefore.quantity) {
   const newQty = itemAfter.quantity;
   const minQty = itemAfter.minQuantity;
   if (newQty === 0 && itemBefore.quantity > 0) {
    addNotification(
     "🚨 Estoque Crítico",
     `O insumo "${itemAfter.name}" está totalmente esgotado (0 ${itemAfter.unit}). Providencie a reposição imediata!`,
     "critical_stock"
    );
    addAgendaActivity({
     time: '11:00',
     date: getTodayLocalIso(),
     title: `COMPRA URGENTE: Reposição do insumo ESGOTADO "${itemAfter.name}"`,
     type: 'purchase',
     status: 'Pendente'
    });
   } else if (newQty <= minQty && itemBefore.quantity > minQty) {
    addNotification(
     "⚠️ Estoque Baixo",
     `O insumo "${itemAfter.name}" atingiu o nível mínimo. Quantidade atual: ${newQty} ${itemAfter.unit} (Mínimo: ${minQty} ${itemAfter.unit}).`,
     "low_stock"
    );
    addAgendaActivity({
     time: '11:00',
     date: getTodayLocalIso(),
     title: `Compra: Reposição do insumo com estoque baixo "${itemAfter.name}"`,
     type: 'purchase',
     status: 'Pendente'
    });
   }
  }
 };

 const deleteInventoryItem = (id: string) => {
  const target = inventoryWithReserved.find(i => i.id === id) || inventory.find(i => i.id === id);
  if (target && (target.reserved || 0) > 0) {
    toast.warning(
      'Exclusão Bloqueada',
      `O insumo "${target.name}" possui ${target.reserved} ${target.unit} em reserva ativa vinculada a orçamentos ou pedidos. Libere as reservas antes de excluir.`
    );
    return;
  }
  // Soft delete
  const updated = inventory.map(i => i.id === id ? { ...i, isDeleted: true } : i);
  setInventory(updated);
  saveToLocal('inventory', updated);
  pushStudioSync({ inventory: updated });
  toast.success('Insumo arquivado', `Insumo "${target?.name || ''}" foi removido do estoque ativo.`);
 };

 const adjustStock = (id: string, amount: number, notes: string, category: string, contactName: string, newUnitValue?: number, customExpenseValue?: number) => {
  const target = inventoryWithReserved.find(i => i.id === id) || inventory.find(i => i.id === id);
  if (!target) return;

  const safeAmount = safeNumber(amount, 0);
  if (safeAmount === 0) return;

  // Check if reduction violates active reservation
  const reservedQty = target.reserved || 0;
  if (safeAmount < 0 && (target.quantity + safeAmount) < reservedQty) {
    toast.warning(
      'Ajuste Bloqueado',
      `A retirada compromete a reserva de ${reservedQty} ${target.unit} já alocada a orçamentos ativos. Saldo disponível insuficiente.`
    );
    return;
  }

  const newQty = roundQty(Math.max(0, target.quantity + safeAmount));
  const finalUnitVal = safeAmount > 0 && newUnitValue !== undefined && newUnitValue > 0
    ? calculateWeightedAverageCost(target.quantity, target.unitValue, safeAmount, newUnitValue)
    : (newUnitValue !== undefined && newUnitValue > 0 ? roundCurrency(newUnitValue) : target.unitValue);

  const movRecord: InventoryMovement = {
    id: 'mov_' + Date.now(),
    date: new Date().toISOString(),
    type: (safeAmount > 0 ? 'entrada' : 'saida') as any,
    amount: Math.abs(safeAmount),
    balanceBefore: target.quantity,
    balanceAfter: newQty,
    unitValue: finalUnitVal,
    cost: Math.abs(safeAmount) * finalUnitVal,
    reason: notes || (safeAmount > 0 ? 'Ajuste manual de entrada' : 'Ajuste manual de saída'),
    sourceType: 'inventario'
  };

  const updatedFields: Partial<InventoryItem> = { 
    quantity: newQty,
    unitValue: finalUnitVal,
    movements: [movRecord, ...(target.movements || [])]
  };
  updateInventoryItem(id, updatedFields);

  // Generate audit log
  addAuditLog({
   user: user?.name || 'Administrador',
   action: `Ajustou estoque de "${target.name}": de ${target.quantity} para ${newQty} ${target.unit} (Ajuste: ${amount > 0 ? '+' : ''}${amount}). Obs: ${notes || 'Sem observações'}`,
   module: 'inventory'
  });

  // Record financial transaction if buying stock
  if (safeAmount > 0) {
  const value = customExpenseValue !== undefined && customExpenseValue > 0
   ? customExpenseValue
   : safeAmount * (newUnitValue || target.unitValue);
  addTransaction({
  type: 'expense',
  category: 'Compra de Matéria-Prima',
  contactName: contactName || target.supplier || 'Fornecedor Diverso',
  value: roundCurrency(value),
  date: getTodayLocalIso(),
  paymentMethod: 'Pix',
  notes: `Estoque+: ${safeAmount} ${target.unit} de ${target.name}. Obs: ${notes}`
  });
  } else if (safeAmount < 0) {
     addTransaction({
       type: 'expense',
       category: 'Perda/Ajuste de Estoque',
       contactName: contactName || 'Ateliê Sagrado',
       value: 0,
       date: getTodayLocalIso(),
       paymentMethod: 'Outros',
       notes: `Estoque-: ${Math.abs(safeAmount)} ${target.unit} de ${target.name}. Obs: ${notes}`
     });
   }
 };

 // Helper to check if subscription is expired (Modo Limitado)
 const checkLimitedMode = (): boolean => {
  const rawSubs = safeStorage.getItem('as_user_subscriptions');
  if (!rawSubs) return false;
  try {
   const subs = JSON.parse(rawSubs);
   const sub = Object.values(subs)[0] as any;
   if (!sub) return false;
   if (sub.status === 'expired') return true;
   if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() < Date.now() && sub.status !== 'active') return true;
   return false;
  } catch {
   return false;
  }
 };

 // PRODUCTS CRUD
 const addProduct = (productData: Omit<Product, 'id' | 'createdAt'>) => {
  if (checkLimitedMode()) {
   toast.warning(
    'Modo Limitado Ativo',
    'Sua assinatura de 30 dias expirou. Renove sua assinatura na aba Assinatura para cadastrar novos produtos no catálogo.'
   );
   return;
  }
 const newProduct: Product = {
 ...productData,
 tenantId: (productData as any).tenantId || currentTenantId,
 id: 'prod_' + Date.now(),
 createdAt: new Date().toISOString()
 };
 const updated = [newProduct, ...products];
 setProducts(updated);
 saveToLocal('products', updated);
 pushStudioSync({ products: updated });
 };

 const updateProduct = (id: string, updatedFields: Partial<Product>) => {
 const updated = products.map(p => p.id === id ? { ...p, ...updatedFields } : p);
 setProducts(updated);
 saveToLocal('products', updated);
 pushStudioSync({ products: updated });
 };

 const deleteProduct = (id: string) => {
 const updated = products.map(p => p.id === id ? { ...p, isDeleted: true } : p);
 setProducts(updated);
 saveToLocal('products', updated);
 pushStudioSync({ products: updated });
 };

 // QUOTES CRUD
 const addQuote = (quoteData: Omit<Quote, 'id' | 'createdAt'>) => {
  if (checkLimitedMode()) {
   toast.warning(
    'Modo Limitado Ativo',
    'Sua assinatura de 30 dias expirou. Renove sua assinatura na aba Assinatura para gerar novos orçamentos.'
   );
   return;
  }
  const snapshot: DocumentSnapshot = {
    companyName: settings.nomeFantasia || settings.companyName || 'Ateliê Sagrado',
    tagline: settings.systemTagline || 'ERP Artesanal',
    brandIcon: settings.brandIcon || 'compass',
    cnpj: settings.cnpj || '',
    logo: settings.logo || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    primaryColor: settings.primaryColor || '#D4AF37',
    secondaryColor: settings.secondaryColor || '#1E293B',
    accentColor: settings.accentColor || '#059669',
    laborHourlyRate: settings.laborHourlyRate || 0,
    indirectCosts: settings.indirectCosts || 0
  };
 const newQuote: Quote = {
 ...quoteData,
 tenantId: (quoteData as any).tenantId || currentTenantId,
 id: 'quote_' + Date.now(),
 createdAt: new Date().toISOString()
 };
 newQuote.snapshot = snapshot;
  const updated = [newQuote, ...quotes];
 setQuotes(updated);
 saveToLocal('quotes', updated);
 pushStudioSync({ quotes: updated });

 addNotification(
  "📝 Novo Orçamento",
  `Orçamento para o cliente "${quoteData.clientName}" registrado no valor de R$ ${quoteData.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Insumos reservados para orçamento com sucesso!`,
  "info"
 );
 };

 const updateQuote = (id: string, updatedFields: Partial<Quote>) => {
 const updated = quotes.map(q => q.id === id ? { ...q, ...updatedFields } : q);
 setQuotes(updated);
 saveToLocal('quotes', updated);
 pushStudioSync({ quotes: updated });
 };

 const deleteQuote = (id: string) => {
 const updated = quotes.map(q => q.id === id ? { ...q, isDeleted: true } : q);
 setQuotes(updated);
 saveToLocal('quotes', updated);
 pushStudioSync({ quotes: updated });
 };

 const duplicateQuote = (id: string) => {
 const original = quotes.find(q => q.id === id);
 if (!original) return;

 const duplicated: Quote = {
 ...original,
 id: 'quote_' + Date.now(),
 status: 'pending',
 date: getTodayLocalIso(),
 createdAt: new Date().toISOString()
 };
 const updated = [duplicated, ...quotes];
 setQuotes(updated);
 saveToLocal('quotes', updated);
 };

 const convertToOrder = (quoteId: string): { success: boolean; error?: string; missingMaterials?: { name: string; required: number; available: number; unit: string }[] } => {
  if (checkLimitedMode()) {
   toast.warning(
    'Modo Limitado Ativo',
    'Sua assinatura de 30 dias expirou. Renove sua assinatura na aba Assinatura para converter orçamentos em pedidos.'
   );
   return { success: false, error: 'Assinatura expirada. Renove na aba Assinatura para continuar operando.' };
  }
 const quote = quotes.find(q => q.id === quoteId);
 if (!quote) return { success: false, error: 'Orçamento não encontrado.' };
 if (quote.status === 'converted') {
  return { success: false, error: 'Este orçamento já foi convertido em pedido anteriormente.' };
 }

 // 1. Check material requirements and inventory
 const materialRequirements: Record<string, { required: number; name: string; unit: string; available: number }> = {};

 for (const item of quote.items) {
 const prod = products.find(p => p.id === item.productId);
 const composition = item.customComposition || prod?.composition;
 if (composition) {
 for (const comp of composition) {
 const mat = inventory.find(m => m.id === comp.materialId);
 if (mat) {
 const needed = comp.quantity * item.quantity;
 if (!materialRequirements[comp.materialId]) {
 materialRequirements[comp.materialId] = {
 required: 0,
 name: mat.name,
 unit: mat.unit,
 available: mat.quantity
 };
 }
 materialRequirements[comp.materialId].required += needed;
 }
 }
 }
 }

 // Verify if any requirement exceeds available stock
 const missing: { name: string; required: number; available: number; unit: string }[] = [];
 for (const matId of Object.keys(materialRequirements)) {
 const req = materialRequirements[matId];
 if (req.required > req.available) {
 missing.push({
 name: req.name,
 required: Number(req.required.toFixed(2)),
 available: Number(req.available.toFixed(2)),
 unit: req.unit
 });
 }
 }

 if (missing.length > 0) {
 return {
 success: false,
 error: 'Insumos insuficientes em estoque para realizar a conversão.',
 missingMaterials: missing
 };
 }

 // 2. Deduct materials from Inventory for this converted order
 let updatedInventory = [...inventory];
 quote.items.forEach(item => {
 const prod = products.find(p => p.id === item.productId);
 const composition = item.customComposition || prod?.composition;
 if (composition) {
 composition.forEach(comp => {
 updatedInventory = updatedInventory.map(m => {
 if (m.id === comp.materialId) {
 const deductedQty = roundQty(comp.quantity * item.quantity);
 return {
 ...m,
 quantity: roundQty(Math.max(0, m.quantity - deductedQty))
 };
 }
 return m;
 });
 });
 }
 });
 setInventory(updatedInventory);
 saveToLocal('inventory', updatedInventory);
 pushStudioSync({ inventory: updatedInventory });

 // 3. Update quote status to converted
 updateQuote(quoteId, { status: 'converted' });

 // 4. Generate new Order
  const snapshot: DocumentSnapshot = quote.snapshot || {
    companyName: settings.nomeFantasia || settings.companyName || 'Ateliê Sagrado',
    tagline: settings.systemTagline || 'ERP Artesanal',
    brandIcon: settings.brandIcon || 'compass',
    cnpj: settings.cnpj || '',
    logo: settings.logo || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    primaryColor: settings.primaryColor || '#D4AF37',
    secondaryColor: settings.secondaryColor || '#1E293B',
    accentColor: settings.accentColor || '#059669',
    laborHourlyRate: settings.laborHourlyRate || 0,
    indirectCosts: settings.indirectCosts || 0
  };
 const todayIso = getTodayLocalIso();
 const year = todayIso.slice(0, 4);
 const orderNum = `PED-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
 const originQuoteCode = quote.quoteNumber || `Q-${quoteId.substring(6, 10)}`;
 const newOrder: Order = {
 id: 'order_' + Date.now(),
 tenantId: quote.tenantId || currentTenantId,
 orderNumber: orderNum,
 originQuoteId: quote.id,
 originQuoteCode,
 clientId: quote.clientId,
 clientName: quote.clientName,
 items: quote.items.map(i => ({
 productId: i.productId,
 productName: i.productName,
 quantity: i.quantity,
 price: i.unitPrice,
 total: i.total
 })),
 totalValue: quote.total,
 date: todayIso,
 dueDate: addDaysLocal(todayIso, 10),
 status: 'received',
 productionProgress: 0,
 timeline: [
 { 
 id: 't_' + Date.now(), 
 date: new Date().toISOString().replace('T', ' ').substring(0, 16), 
 description: `Pedido gerado a partir do orçamento ${originQuoteCode}`, 
 user: user?.name || "Ateliê Sagrado" 
 }
 ],
 createdAt: new Date().toISOString()
 };

 newOrder.snapshot = snapshot;
 setOrders(prev => {
  const updatedOrders = [newOrder, ...prev];
  saveToLocal('orders', updatedOrders);
  return updatedOrders;
 });

 // Sincroniza com endpoint persistente no backend quando autenticado
 if (getAuthToken()) {
  fetch(`/api/quotes/${quoteId}/convert`, {
    method: 'POST',
    headers: getAuthHeaders(quote.tenantId || currentTenantId)
  }).catch(() => {});
 }

 // 5. Register a Production task for each item in the order
 const newTasks: ProductionTask[] = quote.items.map((item, idx) => {
 const prod = products.find(p => p.id === item.productId);
 return {
 id: `task_${Date.now()}_${idx}`,
 tenantId: quote.tenantId || currentTenantId,
 orderId: newOrder.id,
 orderNumber: newOrder.orderNumber,
 productId: item.productId,
 productName: item.productName,
 status: 'todo',
 responsible: 'Não Atribuído',
 startDate: null,
 endDate: null,
 timeSpentMinutes: 0,
 totalEstimatedMinutes: (prod?.productionTimeMin || 30) * item.quantity,
 createdAt: new Date().toISOString()
 };
 });

 setProductionTasks(prev => {
  const updatedTasks = [...newTasks, ...prev];
  saveToLocal('production_tasks', updatedTasks);
  return updatedTasks;
 });

 // 6. Register pending Account Receivable (settled when customer pays)
 const newReceivable: AccountReceivable = {
  id: 'rec_' + Date.now(),
  tenantId: quote.tenantId || currentTenantId,
  description: `Pedido de Venda #${orderNum} - ${quote.clientName}`,
  clientName: quote.clientName,
  clientId: quote.clientId,
  orderId: newOrder.id,
  orderNumber: orderNum,
  category: 'Venda de Produtos',
  issueDate: newOrder.date,
  dueDate: newOrder.dueDate,
  amount: newOrder.totalValue,
  receivedAmount: 0,
  installmentNumber: 1,
  totalInstallments: 1,
  status: 'pending',
  paymentMethod: 'pix',
  notes: `Título gerado pela conversão do orçamento ${originQuoteCode} (Pedido ${orderNum})`,
  createdAt: new Date().toISOString()
 };
 setReceivables(prev => {
  const updatedRecs = [newReceivable, ...prev];
  saveToLocal('receivables', updatedRecs);
  return updatedRecs;
 });

 addNotification(
  "🛒 Orçamento Convertido",
  `O orçamento do cliente "${quote.clientName}" foi convertido com sucesso no Pedido ${orderNum}. Insumos deduzidos do estoque.`,
  "success"
 );

 // Generate automated audit log & agenda activity
 addAuditLog({
  user: user?.name || 'Administrador',
  action: `Converteu o Orçamento ${originQuoteCode} no Pedido de Venda ${orderNum} para o cliente "${quote.clientName}"`,
  module: 'quotes'
 });

 addAgendaActivity({
  time: '09:00',
  date: todayIso,
  title: `Produção: Iniciar separação de materiais para o Pedido ${orderNum} (${quote.clientName})`,
  type: 'production',
  status: 'Pendente'
 });

 return { success: true };
 };

 // ORDERS CRUD
 const addOrder = (orderData: Omit<Order, 'id' | 'createdAt' | 'orderNumber' | 'timeline'>): { success: boolean; error?: string; missingMaterials?: { name: string; required: number; available: number; unit: string }[] } => {
  if (checkLimitedMode()) {
   toast.warning(
    'Modo Limitado Ativo',
    'Sua assinatura de 30 dias expirou. Renove sua assinatura na aba Assinatura para gerar novos pedidos de venda.'
   );
   return { success: false, error: 'Assinatura expirada. Renove sua assinatura na aba Assinatura para continuar operando.' };
  }
 // 1. Check material requirements and inventory
 const materialRequirements: Record<string, { required: number; name: string; unit: string; available: number }> = {};

 for (const item of orderData.items) {
 const prod = products.find(p => p.id === item.productId);
 if (prod && prod.composition) {
 for (const comp of prod.composition) {
 const mat = inventory.find(m => m.id === comp.materialId);
 if (mat) {
 const needed = comp.quantity * item.quantity;
 if (!materialRequirements[comp.materialId]) {
 materialRequirements[comp.materialId] = {
 required: 0,
 name: mat.name,
 unit: mat.unit,
 available: mat.quantity
 };
 }
 materialRequirements[comp.materialId].required += needed;
 }
 }
 }
 }

 // Verify if any requirement exceeds available stock
 const missing: { name: string; required: number; available: number; unit: string }[] = [];
 for (const matId of Object.keys(materialRequirements)) {
 const req = materialRequirements[matId];
 if (req.required > req.available) {
 missing.push({
 name: req.name,
 required: Number(req.required.toFixed(2)),
 available: Number(req.available.toFixed(2)),
 unit: req.unit
 });
 }
 }

 if (missing.length > 0) {
 return {
 success: false,
 error: 'Insumos insuficientes em estoque para realizar a venda do pedido.',
 missingMaterials: missing
 };
 }

 const todayIso = getTodayLocalIso();
 const year = todayIso.slice(0, 4);
 const orderNum = `PED-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
 const newOrder: Order = {
 ...orderData,
 date: orderData.date || todayIso,
 dueDate: orderData.dueDate || addDaysLocal(todayIso, 10),
 tenantId: (orderData as any).tenantId || currentTenantId,
 id: 'order_' + Date.now(),
 orderNumber: orderNum,
 timeline: [
 {
 id: 't_' + Date.now(),
 date: new Date().toISOString().replace('T', ' ').substring(0, 16),
 description: "Pedido recebido e cadastrado no sistema",
 user: user?.name || "Ateliê Sagrado"
 }
 ],
 createdAt: new Date().toISOString()
 };
 newOrder.snapshot = {
    companyName: settings.nomeFantasia || settings.companyName || 'Ateliê Sagrado',
    tagline: settings.systemTagline || 'ERP Artesanal',
    brandIcon: settings.brandIcon || 'compass',
    cnpj: settings.cnpj || '',
    logo: settings.logo || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    primaryColor: settings.primaryColor || '#D4AF37',
    secondaryColor: settings.secondaryColor || '#1E293B',
    accentColor: settings.accentColor || '#059669',
    laborHourlyRate: settings.laborHourlyRate || 0,
    indirectCosts: settings.indirectCosts || 0
  };
 setOrders(prev => {
  const updated = [newOrder, ...prev];
  saveToLocal('orders', updated);
  return updated;
 });

 // Register Production tasks for items
 const newTasks: ProductionTask[] = orderData.items.map((item, idx) => {
 const prod = products.find(p => p.id === item.productId);
 return {
 id: `task_${Date.now()}_${idx}`,
 tenantId: (orderData as any).tenantId || currentTenantId,
 orderId: newOrder.id,
 orderNumber: newOrder.orderNumber,
 productId: item.productId,
 productName: item.productName,
 status: 'todo',
 responsible: 'Não Atribuído',
 startDate: null,
 endDate: null,
 timeSpentMinutes: 0,
 totalEstimatedMinutes: (prod?.productionTimeMin || 30) * item.quantity,
 createdAt: new Date().toISOString()
 };
 });
 setProductionTasks(prev => {
  const updatedTasks = [...newTasks, ...prev];
  saveToLocal('production_tasks', updatedTasks);
  return updatedTasks;
 });

 // Deduct materials from Inventory for this order in batch
 let updatedInventory = [...inventory];
 orderData.items.forEach(item => {
 const prod = products.find(p => p.id === item.productId);
 if (prod && prod.composition) {
 prod.composition.forEach(comp => {
 updatedInventory = updatedInventory.map(m => {
 if (m.id === comp.materialId) {
 const deductedQty = roundQty(comp.quantity * item.quantity);
 return {
 ...m,
 quantity: roundQty(Math.max(0, m.quantity - deductedQty))
 };
 }
 return m;
 });
 });
 }
 });
 setInventory(updatedInventory);
 saveToLocal('inventory', updatedInventory);

 // Trigger notifications for depleted/low items based on the batch deduction
 updatedInventory.forEach(itemAfter => {
 const itemBefore = inventory.find(i => i.id === itemAfter.id);
 if (itemBefore && itemAfter.quantity < itemBefore.quantity) {
 const newQty = itemAfter.quantity;
 const minQty = itemAfter.minQuantity;
 if (newQty === 0 && itemBefore.quantity > 0) {
 addNotification(
 "🚨 Estoque Crítico",
 `O insumo "${itemAfter.name}" está totalmente esgotado (0 ${itemAfter.unit}). Providencie a reposição imediata!`,
 "critical_stock"
 );
 } else if (newQty <= minQty && itemBefore.quantity > minQty) {
 addNotification(
 "⚠️ Estoque Baixo",
 `O insumo "${itemAfter.name}" atingiu o nível mínimo. Quantidade atual: ${newQty} ${itemAfter.unit} (Mínimo: ${minQty} ${itemAfter.unit}).`,
 "low_stock"
 );
 }
 }
 });

 // Add pending Account Receivable entry (cash income recorded on settlement)
 const newReceivable: AccountReceivable = {
  id: 'rec_' + Date.now(),
  tenantId: (orderData as any).tenantId || currentTenantId,
  description: `Pedido de Venda #${orderNum} - ${orderData.clientName}`,
  clientName: orderData.clientName,
  clientId: orderData.clientId,
  orderId: newOrder.id,
  orderNumber: orderNum,
  category: 'Venda de Produtos',
  issueDate: newOrder.date,
  dueDate: newOrder.dueDate,
  amount: newOrder.totalValue,
  receivedAmount: 0,
  installmentNumber: 1,
  totalInstallments: 1,
  status: 'pending',
  paymentMethod: 'pix',
  notes: `Título gerado automaticamente pelo Pedido ${orderNum}`,
  createdAt: new Date().toISOString()
 };
 setReceivables(prev => {
  const updatedRecs = [newReceivable, ...prev];
  saveToLocal('receivables', updatedRecs);
  return updatedRecs;
 });

 addNotification(
  "🛍️ Novo Pedido de Venda",
  `Pedido ${orderNum} para o cliente "${orderData.clientName}" foi cadastrado com sucesso (R$ ${orderData.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}). Insumos deduzidos do estoque.`,
  "success"
 );

 // Generate automated audit log & agenda activity
 addAuditLog({
  user: user?.name || 'Administrador',
  action: `Criou o Pedido de Venda ${orderNum} para o cliente "${orderData.clientName}" no valor de R$ ${orderData.totalValue.toFixed(2)}`,
  module: 'orders'
 });

 addAgendaActivity({
  time: '09:00',
  date: todayIso,
  title: `Produção: Iniciar separação de materiais para o Pedido ${orderNum} (${orderData.clientName})`,
  type: 'production',
  status: 'Pendente'
 });

 return { success: true };
 };

 const updateOrder = (id: string, updatedFields: Partial<Order>) => {
  let orderProgress = updatedFields.productionProgress;

  // Auto-calculate progress based on status if not provided
  if (updatedFields.status && orderProgress === undefined) {
   if (updatedFields.status === 'completed') {
    orderProgress = 100;
   } else if (updatedFields.status === 'ready') {
    orderProgress = 90;
   } else if (updatedFields.status === 'packing') {
    orderProgress = 80;
   } else if (updatedFields.status === 'finishing') {
    orderProgress = 65;
   } else if (updatedFields.status === 'production') {
    orderProgress = 40;
   } else if (updatedFields.status === 'approved') {
    orderProgress = 15;
   } else if (updatedFields.status === 'received') {
    orderProgress = 0;
   }
  }

  const fieldsToUpdate: Partial<Order> = {
   ...updatedFields,
   ...(orderProgress !== undefined ? { productionProgress: orderProgress } : {})
  };

  if (updatedFields.status === 'completed') {
   fieldsToUpdate.archivedAt = new Date().toISOString();
  }

  const updated = orders.map(o => {
   if (o.id === id) {
    const newTimeline = [...o.timeline];
    if (fieldsToUpdate.status && fieldsToUpdate.status !== o.status) {
     newTimeline.push({
      id: 't_' + Date.now() + '_status',
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      description: `Status do pedido alterado para "${getStatusLabel(fieldsToUpdate.status)}"`,
      user: user?.name || "Ateliê Sagrado"
     });
    }
    return {
     ...o,
     ...fieldsToUpdate,
     timeline: newTimeline
    };
   }
   return o;
  });
  setOrders(updated);
  saveToLocal('orders', updated);

  const originalOrder = orders.find(o => o.id === id);
  if (originalOrder && fieldsToUpdate.isArchived !== undefined && fieldsToUpdate.isArchived !== originalOrder.isArchived) {
    if (fieldsToUpdate.isArchived) {
      addAuditLog({
        user: user?.name || 'Administrador',
        action: `Arquivou o pedido ${originalOrder.orderNumber} do cliente "${originalOrder.clientName}"`,
        module: 'production'
      });
    } else {
      addAuditLog({
        user: user?.name || 'Administrador',
        action: `Restaurou o pedido ${originalOrder.orderNumber} do cliente "${originalOrder.clientName}" do histórico de arquivados`,
        module: 'production'
      });
    }
  }
  if (originalOrder && fieldsToUpdate.status && fieldsToUpdate.status !== originalOrder.status) {
   const status = fieldsToUpdate.status;

   // Financial Hub Integration: Auto-register Production Costs
   if (status === 'production') {
    let rawMaterialCost = 0;
    let laborCost = 0;
    let indirectCost = 0;

    originalOrder.items.forEach(item => {
     const prod = products.find(p => p.id === item.productId);
     if (prod) {
      if (prod.composition) {
       prod.composition.forEach(comp => {
        const mat = inventory.find(m => m.id === comp.materialId);
        if (mat) {
         rawMaterialCost += (mat.unitValue || 0) * comp.quantity * item.quantity;
        }
       });
      }
      laborCost += (prod.productionTimeMin || 0) * (settings.laborHourlyRate / 60) * item.quantity;
     }
     indirectCost += (settings.indirectCosts || 0) * item.quantity;
    });

    const todayIso = getTodayLocalIso();
    if (rawMaterialCost > 0) {
     addTransaction({
      type: 'expense',
      category: 'Custo de Matéria-Prima (Produção)',
      contactName: originalOrder.clientName,
      value: Number(rawMaterialCost.toFixed(2)),
      date: todayIso,
      paymentMethod: 'Pix',
      notes: `Dedução de insumos para fabricação do Pedido ${originalOrder.orderNumber}`
     });
    }

    if (laborCost > 0) {
     addTransaction({
      type: 'expense',
      category: 'Custo de Mão de Obra (Produção)',
      contactName: originalOrder.clientName,
      value: Number(laborCost.toFixed(2)),
      date: todayIso,
      paymentMethod: 'Pix',
      notes: `Mão de obra direta alocada para o Pedido ${originalOrder.orderNumber}`
     });
    }

    if (indirectCost > 0) {
     addTransaction({
      type: 'expense',
      category: 'Custos Indiretos (Produção)',
      contactName: originalOrder.clientName,
      value: Number(indirectCost.toFixed(2)),
      date: todayIso,
      paymentMethod: 'Pix',
      notes: `Rateio de custos indiretos atribuídos ao Pedido ${originalOrder.orderNumber}`
     });
    }

    addNotification(
     "⚡ Custos de Produção Lançados",
     `O Pedido ${originalOrder.orderNumber} entrou em produção. Custos calculados e lançados no financeiro: Matérias-primas R$ ${rawMaterialCost.toFixed(2)}, Mão de Obra R$ ${laborCost.toFixed(2)}, Custos Indiretos R$ ${indirectCost.toFixed(2)}.`,
     "success"
    );
   }

   if (status === 'completed') {
    addNotification(
     "📦 Pedido Concluído",
     `O Pedido ${originalOrder.orderNumber} do cliente "${originalOrder.clientName}" foi concluído e está disponível para entrega.`,
     "success"
    );
   } else {
    addNotification(
     "ℹ️ Status de Pedido",
     `O Pedido ${originalOrder.orderNumber} avançou para o status "${getStatusLabel(status)}".`,
     "info"
    );
   }
  }

  // Sync to production tasks
  if (fieldsToUpdate.status) {
   let targetTaskStatus: ProductionStatus | null = null;
   if (fieldsToUpdate.status === 'completed') {
    targetTaskStatus = 'done';
   } else if (fieldsToUpdate.status === 'finishing' || fieldsToUpdate.status === 'packing' || fieldsToUpdate.status === 'ready') {
    targetTaskStatus = 'finishing';
   } else if (fieldsToUpdate.status === 'production') {
    targetTaskStatus = 'producing';
   } else if (fieldsToUpdate.status === 'received' || fieldsToUpdate.status === 'approved') {
    targetTaskStatus = 'todo';
   }

   if (targetTaskStatus) {
    const todayIso = getTodayLocalIso();
    setProductionTasks(prevTasks => {
     const updatedT = prevTasks.map(t => {
      if (t.orderId === id) {
       if (targetTaskStatus === 'todo') {
        return { ...t, status: 'todo' as ProductionStatus, startDate: null, endDate: null };
       } else if (targetTaskStatus === 'done' && t.status !== 'done') {
        return { ...t, status: 'done' as ProductionStatus, endDate: todayIso };
       } else if (targetTaskStatus === 'finishing' && t.status !== 'done' && t.status !== 'finishing') {
        return { ...t, status: 'finishing' as ProductionStatus };
       } else if (targetTaskStatus === 'producing' && t.status === 'todo') {
        return { ...t, status: 'producing' as ProductionStatus, startDate: todayIso };
       }
      }
      return t;
     });
     saveToLocal('production_tasks', updatedT);
     return updatedT;
    });
   }
  }
 };

 const deleteOrder = (id: string) => {
   const order = orders.find(o => o.id === id);
   if (!order) return;

   // Refund stock if deleting an active, non-cancelled order
   if (!order.isCancelled && !order.isDeleted) {
     let updatedInventory = [...inventory];
     order.items.forEach(item => {
       const prod = products.find(p => p.id === item.productId);
       if (prod && prod.composition) {
         prod.composition.forEach(comp => {
           updatedInventory = updatedInventory.map(m => {
             if (m.id === comp.materialId) {
               const refundQty = comp.quantity * item.quantity;
               return {
                 ...m,
                 quantity: Number((m.quantity + refundQty).toFixed(2))
               };
             }
             return m;
           });
         });
       }
     });
     setInventory(updatedInventory);
     saveToLocal('inventory', updatedInventory);

     // Soft-delete transactions associated with this order number
     const updatedTransactions = transactions.map(t => {
       if (t.notes && t.notes.includes(order.orderNumber)) {
         return { ...t, isDeleted: true };
       }
       return t;
     });
     setTransactions(updatedTransactions);
     saveToLocal('transactions', updatedTransactions);

     // Remove associated production tasks
     const updatedTasks = productionTasks.filter(t => t.orderId !== id);
     setProductionTasks(updatedTasks);
     saveToLocal('production_tasks', updatedTasks);
   }

   const updated = orders.map(o => o.id === id ? { ...o, isDeleted: true } : o);
   setOrders(updated);
   saveToLocal('orders', updated);
 };

 const cancelOrder = (orderId: string) => {
   const order = orders.find(o => o.id === orderId);
   if (!order || order.isCancelled) return;

   // 1. Register complete cancellation action in timeline
   const cancelledTimeline = [
     ...order.timeline,
     {
       id: 't_' + Date.now() + '_cancel',
       date: new Date().toISOString().replace('T', ' ').substring(0, 16),
       description: `Pedido cancelado pelo usuário. Insumos estornados e receitas estornadas.`,
       user: user?.name || "Ateliê Sagrado"
     }
   ];

   // 2. Automatically refund/restore consumed or reserved materials back to inventory
   let updatedInventory = [...inventory];
   order.items.forEach(item => {
     const prod = products.find(p => p.id === item.productId);
     if (prod && prod.composition) {
       prod.composition.forEach(comp => {
         updatedInventory = updatedInventory.map(m => {
           if (m.id === comp.materialId) {
             const refundQty = comp.quantity * item.quantity;
             return {
               ...m,
               quantity: Number((m.quantity + refundQty).toFixed(2))
             };
           }
           return m;
         });
       });
     }
   });
   setInventory(updatedInventory);
   saveToLocal('inventory', updatedInventory);

   // 3. Financial Flow update: Soft-delete/remove any transactions (income/expense) linked to this order number
   const updatedTransactions = transactions.map(t => {
     if (t.notes && t.notes.includes(order.orderNumber)) {
       return { ...t, isDeleted: true };
     }
     return t;
   });
   setTransactions(updatedTransactions);
   saveToLocal('transactions', updatedTransactions);

   // Cancel associated receivables
   const updatedReceivables = receivables.map(r => {
     if (r.orderId === orderId || (r.orderNumber && r.orderNumber === order.orderNumber)) {
       return { ...r, status: 'cancelled' as ReceivableStatus };
     }
     return r;
   });
   setReceivables(updatedReceivables);
   saveToLocal('receivables', updatedReceivables);

   // 4. Update the order object to reflect cancelled state
   const updatedOrders = orders.map(o => {
     if (o.id === orderId) {
       return {
         ...o,
         status: 'cancelled' as OrderStatus,
         isCancelled: true,
         timeline: cancelledTimeline
       };
     }
     return o;
   });
   setOrders(updatedOrders);
   saveToLocal('orders', updatedOrders);

   // 5. Remove associated production tasks
     addAuditLog({
      user: user?.name || 'Administrador',
      action: `Cancelou o Pedido de Venda ${order.orderNumber} de "${order.clientName}". Insumos devolvidos ao estoque e receitas estornadas.`,
      module: 'orders'
    });

  const updatedTasks = productionTasks.filter(t => t.orderId !== orderId);
   setProductionTasks(updatedTasks);
   saveToLocal('production_tasks', updatedTasks);

   // 6. Send system notifications
   addNotification(
     "❌ Pedido Cancelado",
     `O Pedido ${order.orderNumber} do cliente "${order.clientName}" foi cancelado. Insumos devolvidos ao estoque e receitas correspondentes estornadas.`,
     "info"
   );
 };

 const addOrderTimeline = (orderId: string, description: string) => {
 const updated = orders.map(o => {
 if (o.id === orderId) {
 return {
 ...o,
 timeline: [
 ...o.timeline,
 {
 id: 't_' + Date.now(),
 date: new Date().toISOString().replace('T', ' ').substring(0, 16),
 description,
 user: user?.name || "Ateliê Sagrado"
 }
 ]
 };
 }
 return o;
 });
 setOrders(updated);
 saveToLocal('orders', updated);
 };

 // PRODUCTION TASKS
 const updateProductionTask = (id: string, updatedFields: Partial<ProductionTask>) => {
  const previousTask = productionTasks.find(pt => pt.id === id);
  if (!previousTask) return;

  const affectedTask: ProductionTask = { ...previousTask, ...updatedFields };
  const targetOrderId = previousTask.orderId;

  const nextTasks = productionTasks.map(t => (t.id === id ? affectedTask : t));
  setProductionTasks(nextTasks);
  saveToLocal('production_tasks', nextTasks);

  if (!targetOrderId) return;

  const siblings = nextTasks.filter(pt => pt.orderId === targetOrderId);
  const siblingsCount = siblings.length;
  if (siblingsCount === 0) return;

  const doneCount = siblings.reduce((acc, curr) => {
   if (curr.status === 'done') return acc + 1;
   if (curr.status === 'finishing') return acc + 0.85;
   if (curr.status === 'producing') return acc + 0.5;
   return acc;
  }, 0);
  const progress = Math.round((doneCount / siblingsCount) * 100);

  const timelineEventsToAdd: OrderTimelineEvent[] = [];
  const todayIso = getTodayLocalIso();

  if (updatedFields.status && updatedFields.status !== previousTask.status) {
   const statusLabels: Record<ProductionStatus, string> = {
    todo: 'Pendente',
    producing: 'Em Produção',
    finishing: 'Em Acabamento',
    done: 'Concluído'
   };
   const newStatusLabel = statusLabels[updatedFields.status] || updatedFields.status;
   timelineEventsToAdd.push({
    id: 't_' + Date.now() + '_task_status',
    date: new Date().toISOString().replace('T', ' ').substring(0, 16),
    description: `Chão de Fábrica: Item "${affectedTask.productName}" avançou para o estágio "${newStatusLabel}"`,
    user: user?.name || "Ateliê Sagrado"
   });

   if (updatedFields.status === 'done') {
    addNotification(
     "🛠️ Item Concluído",
     `Chão de Fábrica: O item "${affectedTask.productName}" do Pedido ${affectedTask.orderNumber} foi concluído!`,
     "success"
    );

    addAuditLog({
     user: user?.name || 'Administrador',
     action: `Concluiu a fabricação do item "${affectedTask.productName}" do Pedido ${affectedTask.orderNumber}`,
     module: 'production'
    });

    addAgendaActivity({
     time: '15:00',
     date: todayIso,
     title: `Controle de Qualidade: Item "${affectedTask.productName}" do Pedido ${affectedTask.orderNumber}`,
     type: 'production',
     status: 'Pendente'
    });
   } else {
    addNotification(
     "🛠️ Produção Avançou",
     `Chão de Fábrica: O item "${affectedTask.productName}" do Pedido ${affectedTask.orderNumber} avançou para "${newStatusLabel}".`,
     "info"
    );
   }
  }

  if (updatedFields.responsible && updatedFields.responsible !== previousTask.responsible) {
   timelineEventsToAdd.push({
    id: 't_' + Date.now() + '_task_resp',
    date: new Date().toISOString().replace('T', ' ').substring(0, 16),
    description: `Chão de Fábrica: Artesão "${updatedFields.responsible}" vinculado como responsável pelo item "${affectedTask.productName}"`,
    user: user?.name || "Ateliê Sagrado"
   });
  }

  setOrders(prevOrders => {
   const updatedOrders = prevOrders.map(o => {
    if (o.id === targetOrderId) {
     let orderStatus: OrderStatus = o.status;
     if (progress === 100) {
      orderStatus = 'completed';
     } else if (progress >= 85) {
      orderStatus = 'finishing';
     } else if (progress > 0 && (o.status === 'received' || o.status === 'approved')) {
      orderStatus = 'production';
     }
     return {
      ...o,
      productionProgress: progress,
      status: orderStatus,
      timeline: [...o.timeline, ...timelineEventsToAdd]
     };
    }
    return o;
   });
   saveToLocal('orders', updatedOrders);
   return updatedOrders;
  });
 };

 // FINANCIAL TRANSACTIONS CRUD
 const addTransaction = (transData: Omit<FinancialTransaction, 'id' | 'createdAt'>) => {
 const safeVal = roundCurrency(Math.max(0, safeNumber(transData.value, 0)));
 const newTrans: FinancialTransaction = {
 ...transData,
 value: safeVal,
 tenantId: (transData as any).tenantId || currentTenantId,
 id: 'trans_' + Date.now(),
 createdAt: new Date().toISOString()
 };
 const updated = [newTrans, ...transactions];
 setTransactions(updated);
 saveToLocal('transactions', updated);
 };

 const updateTransaction = (id: string, updatedFields: Partial<FinancialTransaction>) => {
 const fieldsToUpdate = { ...updatedFields };
 if (fieldsToUpdate.value !== undefined) {
  fieldsToUpdate.value = roundCurrency(Math.max(0, safeNumber(fieldsToUpdate.value, 0)));
 }
 const updated = transactions.map(t => t.id === id ? { ...t, ...fieldsToUpdate } : t);
 setTransactions(updated);
 saveToLocal('transactions', updated);
 };

 const deleteTransaction = (id: string) => {
 const updated = transactions.map(t => t.id === id ? { ...t, isDeleted: true } : t);
 setTransactions(updated);
 saveToLocal('transactions', updated);
 };

 // ----------------------------------------------------
 // CONTAS A PAGAR, CONTAS A RECEBER E GATEWAY HANDLERS
 // ----------------------------------------------------
 const addPayable = async (payableData: Omit<AccountPayable, 'id' | 'createdAt'>) => {
   const token = getAuthToken();
   let serverItems: AccountPayable[] | null = null;
   if (token) {
     try {
       const res = await fetch('/api/financial/payables', {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify(payableData)
       });
       if (res.ok) {
         serverItems = await res.json();
       }
     } catch {
       console.warn('API offline, saving payable locally');
     }
   }

   if (serverItems && Array.isArray(serverItems)) {
     setPayables(prev => {
       const updated = [...serverItems!, ...prev];
       saveToLocal('payables', updated);
       return updated;
     });
   } else {
     const count = Math.max(1, payableData.totalInstallments || 1);
     const amount = roundCurrency(Math.max(0, safeNumber(payableData.amount, 0)));
     const totalCents = Math.round(amount * 100);
     const baseCents = Math.floor(totalCents / count);
     const remainderCents = totalCents % count;
     const baseDueIso = payableData.dueDate || payableData.issueDate || getTodayLocalIso();
     const newItems: AccountPayable[] = [];

     for (let i = 1; i <= count; i++) {
       const instCents = baseCents + (i <= remainderCents ? 1 : 0);
       newItems.push({
         ...payableData,
         id: 'pay_' + Date.now() + '_' + i,
         tenantId: currentTenantId,
         description: count > 1 ? `${payableData.description} (${i}/${count})` : payableData.description,
         amount: instCents / 100,
         paidAmount: 0,
         installmentNumber: i,
         totalInstallments: count,
         status: 'pending',
         dueDate: addMonthsClamped(baseDueIso, i - 1),
         createdAt: new Date().toISOString()
       });
     }
     setPayables(prev => {
       const updated = [...newItems, ...prev];
       saveToLocal('payables', updated);
       return updated;
     });
   }

   addNotification("📋 Conta a Pagar Cadastrada", `Título "${payableData.description}" registrado com sucesso.`, "info");
 };

 const updatePayable = async (id: string, updatedFields: Partial<AccountPayable>) => {
   if (getAuthToken()) {
     try {
       await fetch(`/api/financial/payables/${id}`, {
         method: 'PUT',
         headers: getAuthHeaders(),
         body: JSON.stringify(updatedFields)
       });
     } catch {}
   }
   setPayables(prev => {
     const updated = prev.map(p => p.id === id ? { ...p, ...updatedFields } : p);
     saveToLocal('payables', updated);
     return updated;
   });
 };

 const deletePayable = async (id: string) => {
   if (getAuthToken()) {
     try {
       await fetch(`/api/financial/payables/${id}`, {
         method: 'DELETE',
         headers: getAuthHeaders()
       });
     } catch {}
   }
   setPayables(prev => {
     const updated = prev.filter(p => p.id !== id);
     saveToLocal('payables', updated);
     return updated;
   });
 };

 const settlePayable = async (id: string, paidAmount: number, paymentDate: string, paymentMethod: string, notes?: string): Promise<{ success: boolean; error?: string }> => {
   const token = getAuthToken();
   if (token) {
     try {
       const res = await fetch(`/api/financial/payables/${id}/settle`, {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify({ paidAmount, paymentDate, paymentMethod, notes })
       });
       if (res.ok) {
         const data = await res.json();
         setPayables(prev => {
           const next = prev.map(p => p.id === id ? { ...p, ...data.payable } : p);
           saveToLocal('payables', next);
           return next;
         });
         const trRes = await fetch('/api/financial', { headers: getAuthHeaders() });
         if (trRes.ok) {
           const trData = await trRes.json();
           setTransactions(trData);
           saveToLocal('transactions', trData);
         }
         addNotification("💸 Título Liquidado", `Baixa realizada com sucesso no valor de R$ ${Number(paidAmount).toFixed(2)}.`, "success");
         return { success: true };
       }
     } catch (e) {
       console.warn('API error settling payable, running local fallback', e);
     }
   }

   const target = payables.find(p => p.id === id);
   if (!target) return { success: false, error: 'Título não localizado.' };
   const val = safeNumber(paidAmount, 0) || roundCurrency(target.amount - (target.paidAmount || 0));
   const newPaidAmount = roundCurrency((target.paidAmount || 0) + val);
   const newStatus = newPaidAmount >= target.amount ? 'paid' : 'partially_paid';
   const settledDate = paymentDate || getTodayLocalIso();

   setPayables(prev => {
     const updatedPayables = prev.map(p => p.id === id ? {
       ...p,
       paidAmount: newPaidAmount,
       status: newStatus as any,
       paymentDate: settledDate,
       paymentMethod: paymentMethod || 'pix'
     } : p);
     saveToLocal('payables', updatedPayables);
     return updatedPayables;
   });

   addTransaction({
     type: 'expense',
     category: target.category || 'Contas a Pagar',
     contactName: target.supplierName,
     value: val,
     date: settledDate,
     paymentMethod: paymentMethod || 'Pix',
     notes: `Baixa de título #${target.description} - ${notes || 'Liquidação'}`.trim()
   });

   addNotification("💸 Título Liquidado", `Baixa registrada no valor de R$ ${val.toFixed(2)}.`, "success");
   return { success: true };
 };

 const addReceivable = async (recData: Omit<AccountReceivable, 'id' | 'createdAt'>) => {
   const token = getAuthToken();
   let serverItems: AccountReceivable[] | null = null;
   if (token) {
     try {
       const res = await fetch('/api/financial/receivables', {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify(recData)
       });
       if (res.ok) {
         serverItems = await res.json();
       }
     } catch {
       console.warn('API offline, saving receivable locally');
     }
   }

   if (serverItems && Array.isArray(serverItems)) {
     setReceivables(prev => {
       const updated = [...serverItems!, ...prev];
       saveToLocal('receivables', updated);
       return updated;
     });
   } else {
     const count = Math.max(1, recData.totalInstallments || 1);
     const amount = roundCurrency(Math.max(0, safeNumber(recData.amount, 0)));
     const totalCents = Math.round(amount * 100);
     const baseCents = Math.floor(totalCents / count);
     const remainderCents = totalCents % count;
     const baseDueIso = recData.dueDate || recData.issueDate || getTodayLocalIso();
     const newItems: AccountReceivable[] = [];

     for (let i = 1; i <= count; i++) {
       const instCents = baseCents + (i <= remainderCents ? 1 : 0);
       const instId = 'rec_' + Date.now() + '_' + i;
       newItems.push({
         ...recData,
         id: instId,
         tenantId: currentTenantId,
         description: count > 1 ? `${recData.description} (${i}/${count})` : recData.description,
         amount: instCents / 100,
         receivedAmount: 0,
         installmentNumber: i,
         totalInstallments: count,
         status: 'pending',
         dueDate: addMonthsClamped(baseDueIso, i - 1),
         paymentLink: `https://pay.ateliesagrado.com/c/${instId}`,
         createdAt: new Date().toISOString()
       });
     }
     setReceivables(prev => {
       const updated = [...newItems, ...prev];
       saveToLocal('receivables', updated);
       return updated;
     });
   }

   addNotification("💰 Conta a Receber Cadastrada", `Título "${recData.description}" registrado com sucesso.`, "info");
 };

 const updateReceivable = async (id: string, updatedFields: Partial<AccountReceivable>) => {
   if (getAuthToken()) {
     try {
       await fetch(`/api/financial/receivables/${id}`, {
         method: 'PUT',
         headers: getAuthHeaders(),
         body: JSON.stringify(updatedFields)
       });
     } catch {}
   }
   setReceivables(prev => {
     const updated = prev.map(r => r.id === id ? { ...r, ...updatedFields } : r);
     saveToLocal('receivables', updated);
     return updated;
   });
 };

 const deleteReceivable = async (id: string) => {
   if (getAuthToken()) {
     try {
       await fetch(`/api/financial/receivables/${id}`, {
         method: 'DELETE',
         headers: getAuthHeaders()
       });
     } catch {}
   }
   setReceivables(prev => {
     const updated = prev.filter(r => r.id !== id);
     saveToLocal('receivables', updated);
     return updated;
   });
 };

 const settleReceivable = async (id: string, receivedAmount: number, receiptDate: string, paymentMethod: string, notes?: string): Promise<{ success: boolean; error?: string }> => {
   const token = getAuthToken();
   if (token) {
     try {
       const res = await fetch(`/api/financial/receivables/${id}/settle`, {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify({ receivedAmount, receiptDate, paymentMethod, notes })
       });
       if (res.ok) {
         const data = await res.json();
         setReceivables(prev => {
           const next = prev.map(r => r.id === id ? { ...r, ...data.receivable } : r);
           saveToLocal('receivables', next);
           return next;
         });
         const trRes = await fetch('/api/financial', { headers: getAuthHeaders() });
         if (trRes.ok) {
           const trData = await trRes.json();
           setTransactions(trData);
           saveToLocal('transactions', trData);
         }
         addNotification("✅ Recebimento Confirmado", `Recebimento de R$ ${Number(receivedAmount).toFixed(2)} liquidado.`, "success");
         return { success: true };
       }
     } catch (e) {
       console.warn('API error settling receivable, running local fallback', e);
     }
   }

   const target = receivables.find(r => r.id === id);
   if (!target) return { success: false, error: 'Título não localizado.' };
   const val = safeNumber(receivedAmount, 0) || roundCurrency(target.amount - (target.receivedAmount || 0));
   const newReceived = roundCurrency((target.receivedAmount || 0) + val);
   const newStatus = newReceived >= target.amount ? 'received' : 'partially_received';
   const settledDate = receiptDate || getTodayLocalIso();

   setReceivables(prev => {
     const updatedReceivables = prev.map(r => r.id === id ? {
       ...r,
       receivedAmount: newReceived,
       status: newStatus as any,
       receiptDate: settledDate,
       paymentMethod: paymentMethod || 'pix'
     } : r);
     saveToLocal('receivables', updatedReceivables);
     return updatedReceivables;
   });

   addTransaction({
     type: 'income',
     category: target.category || 'Contas a Receber',
     contactName: target.clientName,
     value: val,
     date: settledDate,
     paymentMethod: paymentMethod || 'Pix',
     notes: `Recebimento #${target.description} - ${notes || 'Liquidação'}`.trim()
   });

   addNotification("✅ Recebimento Confirmado", `Recebimento de R$ ${val.toFixed(2)} registrado.`, "success");
   return { success: true };
 };

 const createPaymentCheckout = async (params: { receivableId?: string; orderId?: string; customerName: string; customerDocument?: string; amount: number; method: 'pix' | 'credit_card' | 'bank_slip'; installments?: number }): Promise<OnlinePaymentCharge> => {
   const token = getAuthToken();
   if (token) {
     try {
       const res = await fetch('/api/financial/gateway/checkout', {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify(params)
       });
       if (res.ok) {
         const charge: OnlinePaymentCharge = await res.json();
         setPaymentCharges(prev => {
           const next = [charge, ...prev];
           saveToLocal('payment_charges', next);
           return next;
         });
         return charge;
       }
     } catch (e) {
       console.warn('Gateway checkout API call failed, generating local charge', e);
     }
   }

   const chargeId = 'chg_' + Date.now();
   const cleanAmount = Number(params.amount).toFixed(2);
   const pixKey = paymentConfig.pixKey || 'pix@ateliesagrado.com.br';
   const pixCopyPaste = `00020126580014br.gov.bcb.pix0136${pixKey}520400005303986540${cleanAmount.length.toString().padStart(2, '0')}${cleanAmount}5802BR5921Atelie Sagrado LTDA6009Sao Paulo62190515${chargeId}6304E1F2`;

   const charge: OnlinePaymentCharge = {
     id: chargeId,
     tenantId: currentTenantId,
     receivableId: params.receivableId,
     orderId: params.orderId,
     customerName: params.customerName,
     customerDocument: params.customerDocument,
     amount: Number(params.amount),
     method: params.method,
     status: 'pending',
     pixCopyPaste,
     installments: params.installments || 1,
     gatewayName: paymentConfig.gateway || 'pix_bacen',
     idempotencyKey: 'idemp_' + chargeId,
     createdAt: new Date().toISOString()
   };

   setPaymentCharges(prev => {
     const next = [charge, ...prev];
     saveToLocal('payment_charges', next);
     return next;
   });
   return charge;
 };

 const simulateWebhookPayment = async (chargeId: string): Promise<boolean> => {
   try {
     const res = await fetch('/api/financial/gateway/webhook', {
       method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({
         event: 'payment.confirmed',
         chargeId,
         status: 'paid',
         paymentDate: new Date().toISOString()
       })
     });
     if (res.ok) {
       if (getAuthToken()) {
         const recRes = await fetch('/api/financial/receivables', { headers: getAuthHeaders() });
         if (recRes.ok) {
           const recData = await recRes.json();
           setReceivables(recData);
           saveToLocal('receivables', recData);
         }
         const trRes = await fetch('/api/financial', { headers: getAuthHeaders() });
         if (trRes.ok) {
           const trData = await trRes.json();
           setTransactions(trData);
           saveToLocal('transactions', trData);
         }
       }
       setPaymentCharges(prev => {
         const next = prev.map(c => c.id === chargeId ? { ...c, status: 'paid' as const, paidAt: new Date().toISOString() } : c);
         saveToLocal('payment_charges', next);
         return next;
       });
       addNotification("✅ Pagamento Confirmado", `A cobrança #${chargeId} foi liquidada com sucesso via Webhook do gateway.`, "success");
       return true;
     }
   } catch (e) {
     console.error('Webhook simulation failed', e);
   }
   return false;
 };

 const refundCharge = async (chargeId: string, reason?: string): Promise<boolean> => {
   const token = getAuthToken();
   if (token) {
     try {
       const res = await fetch('/api/financial/gateway/refund', {
         method: 'POST',
         headers: getAuthHeaders(),
         body: JSON.stringify({ chargeId, reason })
       });
       if (res.ok) {
         const trRes = await fetch('/api/financial', { headers: getAuthHeaders() });
         if (trRes.ok) {
           const trData = await trRes.json();
           setTransactions(trData);
           saveToLocal('transactions', trData);
         }
         setPaymentCharges(prev => {
           const next = prev.map(c => c.id === chargeId ? { ...c, status: 'refunded' as const, refundedAt: new Date().toISOString(), refundReason: reason } : c);
           saveToLocal('payment_charges', next);
           return next;
         });
         addNotification("↩️ Estorno Efetuado", `Cobrança #${chargeId} foi reembolsada e gerou lançamento de estorno no extrato.`, "info");
         return true;
       }
     } catch (e) {
       console.error('Refund failed', e);
     }
   }
   return false;
 };

 const updatePaymentConfig = async (configData: Partial<OnlinePaymentConfig>) => {
   if (getAuthToken()) {
     try {
       const res = await fetch('/api/financial/gateway/config', {
         method: 'PUT',
         headers: getAuthHeaders(),
         body: JSON.stringify(configData)
       });
       if (res.ok) {
         const updated = await res.json();
         setPaymentConfig(updated);
         safeStorage.setItem('as_payment_config', JSON.stringify(updated));
         addNotification("⚙️ Configurações Salvas", "Gateway de pagamentos atualizado.", "success");
         return;
       }
     } catch (e) {
       console.warn('API config update failed', e);
     }
   }
   const updated = { ...paymentConfig, ...configData };
   setPaymentConfig(updated);
   safeStorage.setItem('as_payment_config', JSON.stringify(updated));
 };

 const exportFinancialReport = async (type: 'transactions' | 'payables' | 'receivables' | 'cashflow'): Promise<{ success: boolean; filename?: string; error?: string }> => {
   try {
     const res = await fetch(`/api/financial/export?type=${type}`, {
       headers: getAuthHeaders()
     });
     if (!res.ok) {
       return { success: false, error: 'Falha ao gerar relatório no servidor.' };
     }

     const blob = await res.blob();
     const contentDisp = res.headers.get('Content-Disposition');
     let filename = `relatorio-financeiro-${type}.csv`;
     if (contentDisp && contentDisp.includes('filename=')) {
       const match = contentDisp.match(/filename="?([^";]+)"?/);
       if (match && match[1]) filename = match[1];
     }

     const url = window.URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = url;
     a.download = filename;
     document.body.appendChild(a);
     a.click();
     document.body.removeChild(a);
     window.URL.revokeObjectURL(url);

     addNotification("📥 Download Concluído", `Arquivo ${filename} exportado com sucesso.`, "success");
     return { success: true, filename };
   } catch (e: any) {
     return { success: false, error: e.message || 'Erro durante a exportação.' };
   }
 };

 // SYSTEM SETTINGS
 const updateSettings = (updatedFields: Partial<SystemSettings>) => {
 const nextTheme = updatedFields.theme ?? settings.theme ?? 'light';
 const updated: SystemSettings = {
   ...settings,
   ...updatedFields,
   theme: nextTheme === 'dark' ? 'dark' : 'light',
 };
 setSettings(updated);
 safeStorage.setItem('as_settings', JSON.stringify(updated));

 applyThemeMode(updated.theme);
 applyThemeColors({
   primaryColor: updated.primaryColor,
   secondaryColor: updated.secondaryColor,
   accentColor: updated.accentColor,
 });

 // Sincronizar dados de identidade com o Ateliê (Tenant) ativo vinculado ao operador
 const atelierBrandName = updatedFields.nomeFantasia || updatedFields.companyName;
 if (currentTenantId) {
   setTenants(prev => {
     const updatedTenants = prev.map(t => {
       if (t.id === currentTenantId) {
         return {
           ...t,
           name: atelierBrandName || t.name,
           nomeFantasia: updatedFields.nomeFantasia ?? t.nomeFantasia,
           razaoSocial: updatedFields.razaoSocial ?? t.razaoSocial,
           document: updatedFields.cnpj ?? t.document,
           address: updatedFields.address ?? t.address,
           phone: updatedFields.phone ?? t.phone,
           email: updatedFields.email ?? t.email,
           logo: updatedFields.logo ?? t.logo,
           favicon: updatedFields.favicon ?? t.favicon,
           primaryColor: updatedFields.primaryColor ?? t.primaryColor,
           secondaryColor: updatedFields.secondaryColor ?? t.secondaryColor,
           accentColor: updatedFields.accentColor ?? t.accentColor,
           brandIcon: updatedFields.brandIcon ?? t.brandIcon,
           systemTagline: updatedFields.systemTagline ?? t.systemTagline,
           settings: {
             ...(t.settings || {}),
             ...updated
           }
         };
       }
       return t;
     });
     safeStorage.setItem('as_tenants', JSON.stringify(updatedTenants));
     return updatedTenants;
   });
 }

 // Persistir no servidor
 if (getAuthToken()) {
   fetch('/api/settings', {
     method: 'PUT',
     headers: getAuthHeaders(),
     body: JSON.stringify(updated)
   }).catch(() => {});

   if (currentTenantId) {
     fetch(`/api/tenants/${currentTenantId}`, {
       method: 'PUT',
       headers: getAuthHeaders(),
       body: JSON.stringify({
         name: atelierBrandName,
         nomeFantasia: updatedFields.nomeFantasia,
         razaoSocial: updatedFields.razaoSocial,
         document: updatedFields.cnpj,
         address: updatedFields.address,
         phone: updatedFields.phone,
         email: updatedFields.email,
         primaryColor: updatedFields.primaryColor,
         secondaryColor: updatedFields.secondaryColor,
         accentColor: updatedFields.accentColor,
         brandIcon: updatedFields.brandIcon,
         systemTagline: updatedFields.systemTagline,
       })
     }).catch(() => {});
   }
 }
 };

 const getStatusLabel = (status: OrderStatus): string => {
 const labels: Record<OrderStatus, string> = {
 received: 'Pedido Recebido',
 approved: 'Separação de Materiais',
 production: 'Produção',
 finishing: 'Acabamento',
 packing: 'Embalagem',
 ready: 'Pronto para Entrega',
 completed: 'Concluído',
 cancelled: 'Cancelado'
 };
 return labels[status] || status;
 };

 // Dynamically compute reserved and available quantities in real-time (O(N) Map lookup)
 const inventoryWithReserved = React.useMemo(() => {
  const reservedMap = new Map<string, number>();
  const productMap = new Map<string, Product>();
  products.forEach(p => productMap.set(p.id, p));

  quotes.forEach(q => {
   if (!q.isDeleted && (q.status === 'pending' || q.status === 'analysis' || q.status === 'approved')) {
    q.items.forEach(qi => {
     const prod = productMap.get(qi.productId);
     const composition = qi.customComposition || prod?.composition;
     if (composition) {
      composition.forEach(comp => {
       const current = reservedMap.get(comp.materialId) || 0;
       reservedMap.set(comp.materialId, current + (comp.quantity * qi.quantity));
      });
     }
    });
   }
  });

  return inventory.map(item => {
   const reserved = reservedMap.get(item.id) || 0;
   const reservedRounded = Number(reserved.toFixed(2));
   return {
    ...item,
    reserved: reservedRounded,
    available: Math.max(0, Number((item.quantity - reservedRounded).toFixed(2)))
   };
  });
 }, [inventory, quotes, products]);

 // Notification Actions
 const addNotification = (title: string, message: string, type: SystemNotification['type']) => {
  const newNotif: SystemNotification = {
   id: 'notif_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
   tenantId: currentTenantId,
   title,
   message,
   type,
   date: new Date().toISOString(),
   read: false
  };
  setNotifications(prev => {
   const updated = [newNotif, ...prev];
   saveToLocal('notifications', updated);
   return updated;
  });
 };

 const toggleNotificationRead = (id: string) => {
  setNotifications(prev => {
   const updated = prev.map(n => n.id === id ? { ...n, read: !n.read } : n);
   saveToLocal('notifications', updated);
   return updated;
  });
 };

 const markNotificationAsRead = (id: string) => {
  setNotifications(prev => {
   const updated = prev.map(n => n.id === id ? { ...n, read: true } : n);
   saveToLocal('notifications', updated);
   return updated;
  });
 };

 const markAllNotificationsAsRead = () => {
  setNotifications(prev => {
   const updated = prev.map(n => ({ ...n, read: true }));
   saveToLocal('notifications', updated);
   return updated;
  });
 };

 const clearNotification = (id: string) => {
  setNotifications(prev => {
   const updated = prev.filter(n => n.id !== id);
   saveToLocal('notifications', updated);
   return updated;
  });
 };

 const clearAllNotifications = () => {
  setNotifications([]);
  saveToLocal('notifications', []);
 };

 const scanReceipt = async (imageBase64: string): Promise<{ success: boolean; data?: ReceiptOcrData; error?: string }> => {
  try {
   const res = await fetch('/api/ocr/receipt', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ imageBase64 })
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.message || 'Erro ao processar recibo.');
   
   addNotification(
    "✨ Recibo Processado via IA",
    `Os dados do fornecedor "${data.data.vendorName}" de R$ ${data.data.totalAmount.toFixed(2)} foram extraídos com inteligência artificial.`,
    "success"
   );
   
   return { success: true, data: data.data };
  } catch (e: unknown) {
   const msg = e instanceof Error ? e.message : 'Erro ao processar recibo.';
   return { success: false, error: msg };
  }
 };

 const importFinancialFile = async (fileType: 'csv' | 'ofx' | 'xlsx', fileContent: string): Promise<{ success: boolean; count?: number; error?: string }> => {
  try {
   const res = await fetch('/api/financial/import', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ fileType, fileContent })
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.message || 'Erro ao importar arquivo financeiro.');
   
   // Reload financial transactions to keep in sync if backend is active
   if (getAuthToken()) {
    const resTrans = await fetch('/api/financial', {
     headers: getAuthHeaders()
    });
    if (resTrans.ok) {
     const transList = await resTrans.json();
     setTransactions(transList);
     saveToLocal('transactions', transList);
    }
   }
   
   addNotification(
    "📂 Importação Concluída",
    `${data.count} lançamentos financeiros foram importados e reconciliados com sucesso do extrato bancário.`,
    "success"
   );
   
   return { success: true, count: data.count };
  } catch (e: any) {
   return { success: false, error: e.message };
  }
 };

  const currentTenant = useMemo(() => {
    return tenants.find(t => t.id === currentTenantId) || tenants[0] || initialTenants[0];
  }, [tenants, currentTenantId]);

  const switchTenant = (tenantId: string) => {
    const target = tenants.find(t => t.id === tenantId);
    if (target) {
      setCurrentTenantId(tenantId);
      safeStorage.setItem('as_active_tenant_id', tenantId);

      // Carregar configurações do ateliê selecionado
      const tenantSettings = target.settings || {};
      const resolvedTheme =
        target.settings?.theme === 'dark' || target.settings?.theme === 'light'
          ? target.settings.theme
          : settings.theme === 'dark'
          ? 'dark'
          : 'light';
      const newSettings: SystemSettings = {
        ...defaultSettings,
        ...settings,
        ...tenantSettings,
        companyName: target.settings?.companyName || target.name || target.razaoSocial || settings.companyName,
        nomeFantasia: target.settings?.nomeFantasia || target.nomeFantasia || target.name || settings.nomeFantasia,
        razaoSocial: target.settings?.razaoSocial || target.razaoSocial || target.name || settings.razaoSocial,
        cnpj: target.settings?.cnpj || target.document || settings.cnpj,
        address: target.settings?.address || target.address || settings.address,
        phone: target.settings?.phone || target.phone || settings.phone,
        email: target.settings?.email || target.email || settings.email,
        primaryColor: target.settings?.primaryColor || target.primaryColor || settings.primaryColor || '#D4AF37',
        secondaryColor: target.settings?.secondaryColor || target.secondaryColor || settings.secondaryColor || '#1E293B',
        accentColor: target.settings?.accentColor || target.accentColor || settings.accentColor || '#059669',
        brandIcon: target.settings?.brandIcon || target.brandIcon || settings.brandIcon || 'compass',
        systemTagline: target.settings?.systemTagline || target.systemTagline || settings.systemTagline || 'ERP Artesanal',
        logo: target.settings?.logo || target.logo || settings.logo,
        favicon: target.settings?.favicon || target.favicon || settings.favicon,
        theme: resolvedTheme,
      };

      setSettings(newSettings);
      safeStorage.setItem('as_settings', JSON.stringify(newSettings));
      applyThemeMode(resolvedTheme);
      applyThemeColors({
        primaryColor: newSettings.primaryColor,
        secondaryColor: newSettings.secondaryColor,
        accentColor: newSettings.accentColor,
      });
    }
  };

  const createTenant = async (newTenantData: Omit<Tenant, 'id' | 'createdAt'>): Promise<Tenant> => {
    const newTenant: Tenant = {
      ...newTenantData,
      id: 'tenant_' + Date.now(),
      createdAt: new Date().toISOString(),
      status: 'active'
    };
    const updatedTenants = [...tenants, newTenant];
    setTenants(updatedTenants);
    safeStorage.setItem('as_tenants', JSON.stringify(updatedTenants));
    try {
      await fetch('/api/tenants', {
        method: 'POST',
        headers: getAuthHeaders(newTenant.id),
        body: JSON.stringify(newTenant)
      });
    } catch {}
    return newTenant;
  };

  const updateTenant = async (id: string, partial: Partial<Tenant>): Promise<Tenant> => {
    const updatedTenants = tenants.map(t => t.id === id ? { ...t, ...partial } : t);
    setTenants(updatedTenants);
    safeStorage.setItem('as_tenants', JSON.stringify(updatedTenants));
    const updated = updatedTenants.find(t => t.id === id) || tenants[0];
    try {
      await fetch(`/api/tenants/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(id),
        body: JSON.stringify(partial)
      });
    } catch {}
    return updated;
  };

  const deleteTenant = async (id: string): Promise<boolean> => {
    if (tenants.length <= 1) return false;
    const filtered = tenants.filter(t => t.id !== id);
    setTenants(filtered);
    safeStorage.setItem('as_tenants', JSON.stringify(filtered));
    if (currentTenantId === id) {
      setCurrentTenantId(filtered[0].id);
      safeStorage.setItem('as_active_tenant_id', filtered[0].id);
    }
    try {
      await fetch(`/api/tenants/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders(id)
      });
    } catch (e) {}
    return true;
  };

  // --- ATELIÊS OPERACIONAIS DA ORGANIZAÇÃO (1 operador = 1 ateliê exclusivo) ---
  const addAtelier = async (atelierData: Omit<Atelier, 'id' | 'createdAt'>): Promise<{ success: boolean; atelier?: Atelier; error?: string }> => {
    try {
      const orgId = atelierData.organizationId || currentTenantId;
      const res = await fetch('/api/ateliers', {
        method: 'POST',
        headers: getAuthHeaders(orgId),
        body: JSON.stringify({ ...atelierData, organizationId: orgId })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return { success: false, error: errJson.message || errJson.error || 'Erro ao criar ateliê.' };
      }
      const newAtelier: Atelier = await res.json();
      setAteliers(prev => {
        const updated = [...prev, newAtelier];
        saveToLocal('ateliers', updated);
        return updated;
      });
      return { success: true, atelier: newAtelier };
    } catch {
      // Local fallback
      const newAtelier: Atelier = {
        ...atelierData,
        id: 'atl_' + Date.now(),
        organizationId: atelierData.organizationId || currentTenantId,
        createdAt: new Date().toISOString()
      };
      setAteliers(prev => {
        const updated = [...prev, newAtelier];
        saveToLocal('ateliers', updated);
        return updated;
      });
      return { success: true, atelier: newAtelier };
    }
  };

  const updateAtelier = async (id: string, atelierData: Partial<Atelier>): Promise<{ success: boolean; atelier?: Atelier; error?: string }> => {
    try {
      const res = await fetch(`/api/ateliers/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(atelierData)
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return { success: false, error: errJson.message || errJson.error || 'Erro ao atualizar ateliê.' };
      }
      const updated: Atelier = await res.json();
      setAteliers(prev => {
        const next = prev.map(a => a.id === id ? { ...a, ...updated } : a);
        saveToLocal('ateliers', next);
        return next;
      });
      return { success: true, atelier: updated };
    } catch {
      setAteliers(prev => {
        const next = prev.map(a => a.id === id ? { ...a, ...atelierData, updatedAt: new Date().toISOString() } : a);
        saveToLocal('ateliers', next);
        return next;
      });
      return { success: true };
    }
  };

  const deleteAtelier = async (id: string, targetAtelierId?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch(`/api/ateliers/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        body: JSON.stringify({ targetAtelierId })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        if (res.status === 400) {
          return { success: false, error: errJson.message || 'Não é permitido excluir o único ateliê operacional.' };
        }
        console.warn('API delete atelier returned non-ok status, proceeding with local deletion:', errJson);
      }
    } catch (e) {
      console.warn('Network error during deleteAtelier, proceeding with local deletion.');
    }

    setAteliers(prev => {
      let next = prev.filter(a => a.id !== id);
      if (targetAtelierId) {
        // Find bound operators to add to target
        const opsToMove = users.filter(u => u.atelierId === id).map(u => u.id);
        next = next.map(a => {
          if (a.id === targetAtelierId) {
            const combined = Array.from(new Set([...(a.operatorIds || []), ...opsToMove]));
            return { ...a, operatorIds: combined };
          }
          return a;
        });
      }
      saveToLocal('ateliers', next);
      return next;
    });

    // Reassocia ou desvincula operadores que pertenciam exclusivamente a este ateliê
    setUsers(prev => {
      const next = prev.map(u => {
        if (u.atelierId === id) {
          if (targetAtelierId) {
            return { ...u, atelierId: targetAtelierId, atelierIds: [targetAtelierId] };
          }
          return { ...u, atelierId: undefined, atelierIds: [] };
        }
        return u;
      });
      saveToLocal('users', next);
      return next;
    });

    return { success: true };
  };

  const assignOperatorToAtelier = async (atelierId: string, operatorId: string): Promise<{ success: boolean; error?: string }> => {
    // REGRA DE OURO: Cada operador só pode estar relacionado a 1 ateliê exclusivo
    try {
      await fetch(`/api/ateliers/${atelierId}/operators`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ operatorId })
      });
    } catch {}

    setAteliers(prev => {
      const next = prev.map(a => {
        if (a.organizationId === currentTenantId) {
          if (a.id === atelierId) {
            return {
              ...a,
              operatorIds: Array.from(new Set([...(a.operatorIds || []), operatorId]))
            };
          } else {
            // Remove de qualquer outro ateliê para manter o isolamento 1:1 estrito
            return {
              ...a,
              operatorIds: (a.operatorIds || []).filter(opId => opId !== operatorId)
            };
          }
        }
        return a;
      });
      saveToLocal('ateliers', next);
      return next;
    });

    setUsers(prev => {
      const next = prev.map(u => u.id === operatorId ? { ...u, atelierId, atelierIds: [atelierId] } : u);
      saveToLocal('users', next);
      return next;
    });

    return { success: true };
  };

  const removeOperatorFromAtelier = async (atelierId: string, operatorId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await fetch(`/api/ateliers/${atelierId}/operators/${operatorId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
    } catch {}

    setAteliers(prev => {
      const next = prev.map(a => {
        if (a.id === atelierId) {
          return {
            ...a,
            operatorIds: (a.operatorIds || []).filter(opId => opId !== operatorId)
          };
        }
        return a;
      });
      saveToLocal('ateliers', next);
      return next;
    });

    setUsers(prev => {
      const next = prev.map(u => u.id === operatorId && u.atelierId === atelierId ? { ...u, atelierId: undefined, atelierIds: [] } : u);
      saveToLocal('users', next);
      return next;
    });

    return { success: true };
  };

  const syncAllData = () => {
    const loadLatest = <T,>(key: string, fallback: T[] = []): T[] => {
      const stored = safeStorage.getItem(`as_${key}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) return parsed;
        } catch {}
      }
      return fallback;
    };

    setTenants(loadLatest('tenants', initialTenants));
    setAteliers(loadLatest('ateliers', initialAteliers));
    setClients(loadLatest('clients'));
    setInventory(loadLatest('inventory'));
    setProducts(loadLatest('products'));
    setQuotes(loadLatest('quotes'));
    setOrders(loadLatest('orders'));
    setProductionTasks(loadLatest('production_tasks'));
    setTransactions(loadLatest('transactions'));
    setPayables(loadLatest('payables'));
    setReceivables(loadLatest('receivables'));
    setPaymentCharges(loadLatest('payment_charges'));
    setAgendaActivities(loadLatest('agenda_activities'));
    setAuditLogs(loadLatest('audit_logs'));
    setUsers(loadLatest('users'));
    setNotifications(loadLatest('notifications'));

    const storedPayConfig = safeStorage.getItem('as_payment_config');
    if (storedPayConfig) {
      try {
        setPaymentConfig(JSON.parse(storedPayConfig));
      } catch {}
    }

    const storedSettings = safeStorage.getItem('as_settings');
    if (storedSettings) {
      try {
        const parsed = JSON.parse(storedSettings);
        const mergedSettings: SystemSettings = {
          ...defaultSettings,
          ...parsed,
          theme: parsed?.theme === 'dark' ? 'dark' : 'light',
        };
        setSettings(mergedSettings);
        applyThemeMode(mergedSettings.theme);
        applyThemeColors({
          primaryColor: mergedSettings.primaryColor,
          secondaryColor: mergedSettings.secondaryColor,
          accentColor: mergedSettings.accentColor,
        });
      } catch {}
    }

    pushStudioSync({
      inventory: loadLatest('inventory'),
      products: loadLatest('products'),
      quotes: loadLatest('quotes'),
      clients: loadLatest('clients'),
    });
  };

 const resetSystem = () => {
  Object.keys(localStorage).forEach(key => {
   if (key.startsWith('as_')) {
    safeStorage.removeItem(key);
   }
  });
  window.location.reload();
 };

 // Strict multi-tenant isolation: untagged legacy records belong only to the primary default tenant
 const belongsToTenant = (recordTenantId?: string): boolean => {
  if (recordTenantId) return recordTenantId === currentTenantId;
  return currentTenantId === 'tenant_atelie_sagrado';
 };

 const scopedClients = React.useMemo(() => {
  return clients.filter(c => belongsToTenant(c.tenantId));
 }, [clients, currentTenantId]);

 const scopedInventory = React.useMemo(() => {
  return inventoryWithReserved.filter(i => belongsToTenant(i.tenantId));
 }, [inventoryWithReserved, currentTenantId]);

 const scopedProducts = React.useMemo(() => {
  return products.filter(p => belongsToTenant(p.tenantId));
 }, [products, currentTenantId]);

 const scopedQuotes = React.useMemo(() => {
  return quotes.filter(q => belongsToTenant(q.tenantId));
 }, [quotes, currentTenantId]);

 const scopedOrders = React.useMemo(() => {
  return orders.filter(o => belongsToTenant(o.tenantId));
 }, [orders, currentTenantId]);

 const scopedProductionTasks = React.useMemo(() => {
  return productionTasks.filter(t => belongsToTenant(t.tenantId));
 }, [productionTasks, currentTenantId]);

 const scopedTransactions = React.useMemo(() => {
  return transactions.filter(t => belongsToTenant(t.tenantId));
 }, [transactions, currentTenantId]);

 const scopedUsers = React.useMemo(() => {
  return users.filter(u => belongsToTenant(u.tenantId));
 }, [users, currentTenantId]);

 const scopedAgendaActivities = React.useMemo(() => {
  return agendaActivities.filter(a => belongsToTenant(a.tenantId));
 }, [agendaActivities, currentTenantId]);

 const scopedAuditLogs = React.useMemo(() => {
  return auditLogs.filter(l => belongsToTenant(l.tenantId));
 }, [auditLogs, currentTenantId]);

 const scopedNotifications = React.useMemo(() => {
  return notifications.filter(n => belongsToTenant(n.tenantId));
 }, [notifications, currentTenantId]);

 const scopedPayables = React.useMemo(() => {
  return payables.filter(p => !p.isDeleted && belongsToTenant(p.tenantId));
 }, [payables, currentTenantId]);

 const scopedReceivables = React.useMemo(() => {
  return receivables.filter(r => !r.isDeleted && belongsToTenant(r.tenantId));
 }, [receivables, currentTenantId]);

 const scopedPaymentCharges = React.useMemo(() => {
  return paymentCharges.filter(c => belongsToTenant(c.tenantId));
 }, [paymentCharges, currentTenantId]);

 const scopedAteliers = React.useMemo(() => {
  return ateliers.filter(a => belongsToTenant(a.organizationId));
 }, [ateliers, currentTenantId]);

 const contextValue = React.useMemo<DbContextType>(() => ({
  tenants: tenants || [],
  currentTenant: currentTenant || initialTenants[0],
  switchTenant,
  createTenant,
  updateTenant,
  deleteTenant,
  ateliers: scopedAteliers,
  allAteliers: ateliers,
  currentAtelier: currentAtelier || scopedAteliers[0] || null,
  setCurrentAtelier,
  addAtelier,
  updateAtelier,
  deleteAtelier,
  assignOperatorToAtelier,
  removeOperatorFromAtelier,
  clients: scopedClients,
  inventory: scopedInventory,
  products: scopedProducts,
  quotes: scopedQuotes,
  orders: scopedOrders,
  productionTasks: scopedProductionTasks,
  transactions: scopedTransactions,
  settings,
  user,
  login,
  logout,
  resetSystem,
  syncAllData,
  recoverPassword,
  users: scopedUsers,
  allUsers: users,
  addUser,
  updateUser,
  deleteUser,
  addClient,
  updateClient,
  deleteClient,
  addInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  adjustStock,
  addProduct,
  updateProduct,
  deleteProduct,
  addQuote,
  updateQuote,
  deleteQuote,
  duplicateQuote,
  convertToOrder,
  addOrder,
  updateOrder,
  deleteOrder,
  cancelOrder,
  addOrderTimeline,
  updateProductionTask,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  updateSettings,
  notifications: scopedNotifications,
  addNotification,
  toggleNotificationRead,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearNotification,
  clearAllNotifications,
  scanReceipt,
  importFinancialFile,
  agendaActivities: scopedAgendaActivities,
  auditLogs: scopedAuditLogs,
  addAgendaActivity,
  updateAgendaActivity,
  deleteAgendaActivity,
  addAuditLog,
  payables: scopedPayables,
  receivables: scopedReceivables,
  paymentCharges: scopedPaymentCharges,
  paymentConfig,
  addPayable,
  updatePayable,
  deletePayable,
  settlePayable,
  addReceivable,
  updateReceivable,
  deleteReceivable,
  settleReceivable,
  createPaymentCheckout,
  simulateWebhookPayment,
  refundCharge,
  updatePaymentConfig,
  exportFinancialReport
 }), [
  tenants,
  currentTenant,
  ateliers,
  scopedAteliers,
  currentAtelier,
  scopedClients,
  scopedInventory,
  scopedProducts,
  scopedQuotes,
  scopedOrders,
  scopedProductionTasks,
  scopedTransactions,
  settings,
  user,
  users,
  scopedUsers,
  scopedNotifications,
  scopedAgendaActivities,
  scopedAuditLogs,
  scopedPayables,
  scopedReceivables,
  scopedPaymentCharges,
  paymentConfig,
  switchTenant,
  createTenant,
  updateTenant,
  deleteTenant,
  login,
  logout,
  resetSystem,
  syncAllData,
  recoverPassword,
  addUser,
  updateUser,
  deleteUser,
  addClient,
  updateClient,
  deleteClient,
  addInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  adjustStock,
  addProduct,
  updateProduct,
  deleteProduct,
  addQuote,
  updateQuote,
  deleteQuote,
  duplicateQuote,
  convertToOrder,
  addOrder,
  updateOrder,
  deleteOrder,
  cancelOrder,
  addOrderTimeline,
  updateProductionTask,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  updateSettings,
  addNotification,
  toggleNotificationRead,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearNotification,
  clearAllNotifications,
  scanReceipt,
  importFinancialFile,
  addAgendaActivity,
  updateAgendaActivity,
  deleteAgendaActivity,
  addAuditLog,
  addPayable,
  updatePayable,
  deletePayable,
  settlePayable,
  addReceivable,
  updateReceivable,
  deleteReceivable,
  settleReceivable,
  createPaymentCheckout,
  simulateWebhookPayment,
  refundCharge,
  updatePaymentConfig,
  exportFinancialReport
 ]);

 return (
  <DbContext.Provider value={contextValue}>
   {children}
  </DbContext.Provider>
 );
};
