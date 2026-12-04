'use client';

import React, { useState } from 'react';
import { DbProvider, useDb } from './context/DbContext';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { ModernAuthView } from './components/auth/ModernAuthView';
import { LandingPageView } from './components/landing/LandingPageView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { ProductsView } from './components/ProductsView';
import { PricingView } from './components/PricingView';
import { ClientsView } from './components/ClientsView';
import { QuotesView } from './components/QuotesView';
import { OrdersView } from './components/OrdersView';
import { ProductionView } from './components/ProductionView';
import { FinancialView } from './components/FinancialView';
import { SettingsView } from './components/SettingsView';
import { PurchasesView } from './components/PurchasesView';
import { StudioAdminView } from './components/StudioAdminView';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { ToastContainer, toast } from './components/Toast';

import { useAuth } from './hooks/useAuth';
import { useSubscription } from './hooks/useSubscription';

export const AppContent: React.FC = () => {
  const { user: dbUser, settings } = useDb();
  const { user: authUser, loading: authLoading } = useAuth();
  const [currentView, setCurrentView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewParams, setViewParams] = useState<Record<string, any>>({});

  // Public Landing Page URL detection (?page=landing, #landing, /landing)
  const initialWantsLanding =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('page') === 'landing' ||
      window.location.hash === '#landing' ||
      window.location.pathname === '/landing');

  const [publicLandingActive, setPublicLandingActive] = useState<boolean>(initialWantsLanding);
  const [unauthScreen, setUnauthScreen] = useState<'landing' | 'auth'>(
    initialWantsLanding ? 'landing' : 'auth'
  );
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');

  const user = authUser || dbUser;

  const isFirstSetup = settings?.firstSetup;
  const activeView = isFirstSetup ? 'settings' : currentView;

  // Handle Navigation with optional filter parameters and consolidated Settings sub-tab redirects
  const handleNavigate = (view: string, params?: Record<string, any>) => {
    if (view === 'subscription') {
      setViewParams((prev) => ({
        ...prev,
        settings: { ...(prev.settings || {}), ...(params || {}), tab: 'subscription' },
      }));
      setCurrentView('settings');
      return;
    }

    if (view === 'profile') {
      setViewParams((prev) => ({
        ...prev,
        settings: { ...(prev.settings || {}), ...(params || {}), tab: 'profile' },
      }));
      setCurrentView('settings');
      return;
    }

    if (view === 'account_security') {
      setViewParams((prev) => ({
        ...prev,
        settings: { ...(prev.settings || {}), ...(params || {}), tab: 'security' },
      }));
      setCurrentView('settings');
      return;
    }

    if (params) {
      setViewParams((prev) => ({ ...prev, [view]: params }));
    }
    setCurrentView(view);
  };

  // Track effective subscription view so expiry redirects straight to Settings -> Assinatura without looping
  const effectiveSubscriptionView =
    activeView === 'settings' && viewParams.settings?.tab === 'subscription'
      ? 'subscription'
      : activeView;

  useSubscription(handleNavigate, effectiveSubscriptionView);

  // Show loading indicator during initial authentication check
  if (authLoading) {
    const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--fg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--primary)] border-t-transparent" />
          <p className="text-sm font-medium text-[var(--fg-muted)]">Carregando {brandName}...</p>
        </div>
      </div>
    );
  }

  // Public institutional Landing Page remains accessible exclusively via its public URL
  if (user && publicLandingActive) {
    return (
      <>
        <LandingPageView
          onLogin={() => setPublicLandingActive(false)}
          onRegister={() => setPublicLandingActive(false)}
          onOpenApp={() => {
            setPublicLandingActive(false);
            setCurrentView('dashboard');
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('page');
              url.hash = '';
              if (url.pathname === '/landing') url.pathname = '/';
              window.history.replaceState({}, '', url.toString());
            }
          }}
          isAuthenticated={true}
          userName={user?.name}
        />
        <ToastContainer />
      </>
    );
  }

  if (!user) {
    if (unauthScreen === 'landing') {
      return (
        <>
          <LandingPageView
            onLogin={() => {
              setAuthInitialMode('login');
              setUnauthScreen('auth');
            }}
            onRegister={() => {
              setAuthInitialMode('register');
              setUnauthScreen('auth');
            }}
            onOpenApp={() => {
              setAuthInitialMode('login');
              setUnauthScreen('auth');
            }}
            isAuthenticated={false}
          />
          <ToastContainer />
        </>
      );
    }

    return (
      <>
        <ModernAuthView
          initialMode={authInitialMode}
          onBackToLanding={() => setUnauthScreen('landing')}
        />
        <ToastContainer />
      </>
    );
  }

  // Handle Quick Action Trigger with direct navigation
  const handleQuickAction = (actionType: 'order' | 'client' | 'product' | 'quote') => {
    switch (actionType) {
      case 'order':
        handleNavigate('orders');
        toast.info('Ações Rápidas', "Redirecionado para Pedidos. Clique em 'Novo Pedido' para iniciar.");
        break;
      case 'client':
        handleNavigate('clients');
        toast.info('Ações Rápidas', "Redirecionado para Clientes. Clique em 'Novo Cliente' para registrar.");
        break;
      case 'product':
        handleNavigate('products', { screen: 'create' });
        toast.info('Ações Rápidas', 'Redirecionado para Cadastro de Novo Produto.');
        break;
      case 'quote':
        handleNavigate('quotes');
        toast.info('Ações Rápidas', "Redirecionado para Orçamentos. Clique em 'Novo Orçamento' para simular.");
        break;
    }
  };

  // Render active ERP view
  const renderMainContent = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardView onViewChange={handleNavigate} onQuickAction={handleQuickAction} />;
      case 'inventory':
        return <InventoryView initialFilter={viewParams.inventory} />;
      case 'purchases':
        return <PurchasesView initialFilter={viewParams.purchases} />;
      case 'products':
        return <ProductsView initialScreen={viewParams.products?.screen} onNavigate={handleNavigate} />;
      case 'pricing':
        return <PricingView onNavigate={handleNavigate} />;
      case 'clients':
        return <ClientsView />;
      case 'quotes':
        return <QuotesView />;
      case 'orders':
        return <OrdersView initialFilter={viewParams.orders} />;
      case 'production':
        return <ProductionView />;
      case 'financial':
        return <FinancialView initialFilter={viewParams.financial} />;
      case 'settings':
        return (
          <SettingsView
            onViewChange={handleNavigate}
            initialTab={viewParams.settings?.tab}
          />
        );
      case 'studio-admin':
        return <StudioAdminView onNavigate={handleNavigate} />;
      default:
        return <DashboardView onViewChange={handleNavigate} onQuickAction={handleQuickAction} />;
    }
  };

  return (
    <AppShell
      currentView={activeView}
      onViewChange={handleNavigate}
      onQuickAction={handleQuickAction}
      sidebarOpen={sidebarOpen}
      onSidebarToggle={() => setSidebarOpen(!sidebarOpen)}
      onSidebarClose={() => setSidebarOpen(false)}
      isFirstSetup={Boolean(isFirstSetup)}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {renderMainContent()}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
};

export default function App({ children }: { children?: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <DbProvider>
          {children || <AppContent />}
        </DbProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
