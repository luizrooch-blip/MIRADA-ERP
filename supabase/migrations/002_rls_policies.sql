-- =============================================================================
-- Ateliê Sagrado ERP - Row Level Security (RLS) & Provisionamento Automático
-- Garante isolamento estrito multi-tenant no PostgreSQL (Supabase)
-- =============================================================================

-- Funções auxiliares de contexto do usuário autenticado
CREATE OR REPLACE FUNCTION public.current_user_tenant_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$;

-- Trigger para provisionar Tenant + Profile + Assinatura no cadastro via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id TEXT;
  v_company_name TEXT;
  v_slug TEXT;
BEGIN
  v_company_name := COALESCE(NEW.raw_user_meta_data->>'company_name', split_part(NEW.email, '@', 1) || ' Ateliê');
  v_slug := regexp_replace(lower(v_company_name), '[^a-z0-9]+', '-', 'g') || '-' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  v_tenant_id := COALESCE(NEW.raw_user_meta_data->>'tenant_id', 'tenant_' || substr(replace(NEW.id::text, '-', ''), 1, 16));

  INSERT INTO public.tenants (id, name, slug, email, owner_id, plan_id, status)
  VALUES (
    v_tenant_id,
    v_company_name,
    v_slug,
    NEW.email,
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'plan_id', 'basic'),
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, tenant_id, email, name, role, role_label, is_owner)
  VALUES (
    NEW.id,
    v_tenant_id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'admin'),
    'Administrador Titular',
    true
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subscriptions (tenant_id, plan_id, status, billing_cycle, price_brl)
  VALUES (v_tenant_id, 'basic', 'trialing', 'monthly', 49.90)
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ateliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Políticas de Isolamento Multi-Tenant
CREATE POLICY "tenants_select_own" ON public.tenants
  FOR SELECT USING (id = public.current_user_tenant_id());

CREATE POLICY "tenants_update_admin" ON public.tenants
  FOR UPDATE USING (id = public.current_user_tenant_id() AND public.is_current_user_admin());

CREATE POLICY "profiles_select_tenant" ON public.profiles
  FOR SELECT USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "profiles_update_self_or_admin" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR (tenant_id = public.current_user_tenant_id() AND public.is_current_user_admin()));

CREATE POLICY "ateliers_tenant_isolation" ON public.ateliers
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "subscriptions_select_tenant" ON public.subscriptions
  FOR SELECT USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "billing_invoices_select_tenant" ON public.billing_invoices
  FOR SELECT USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "clients_tenant_isolation" ON public.clients
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "inventory_tenant_isolation" ON public.inventory_items
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "products_tenant_isolation" ON public.products
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "quotes_tenant_isolation" ON public.quotes
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "orders_tenant_isolation" ON public.orders
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "financial_tenant_isolation" ON public.financial_transactions
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "payment_charges_tenant_isolation" ON public.payment_charges
  FOR ALL USING (tenant_id = public.current_user_tenant_id())
  WITH CHECK (tenant_id = public.current_user_tenant_id());

CREATE POLICY "audit_logs_select_tenant" ON public.audit_logs
  FOR SELECT USING (tenant_id = public.current_user_tenant_id());

CREATE POLICY "audit_logs_insert_tenant" ON public.audit_logs
  FOR INSERT WITH CHECK (tenant_id = public.current_user_tenant_id());
