export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      tenants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          document: string | null;
          razao_social: string | null;
          nome_fantasia: string | null;
          email: string | null;
          phone: string | null;
          address: string | null;
          primary_color: string;
          plan_id: string;
          status: 'active' | 'trial' | 'suspended' | 'cancelled';
          owner_id: string | null;
          settings: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['tenants']['Row']> & {
          name: string;
          slug: string;
        };
        Update: Partial<Database['public']['Tables']['tenants']['Row']>;
      };
      profiles: {
        Row: {
          id: string;
          tenant_id: string;
          atelier_id: string | null;
          email: string;
          username: string | null;
          name: string;
          phone: string | null;
          role: 'admin' | 'manager' | 'seller' | 'artisan' | 'stockist' | 'viewer';
          role_label: string | null;
          photo_url: string | null;
          is_owner: boolean;
          is_active: boolean;
          preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & {
          id: string;
          tenant_id: string;
          email: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
      };
      subscriptions: {
        Row: {
          id: string;
          tenant_id: string;
          plan_id: string;
          status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';
          billing_cycle: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
          price_brl: number;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          stripe_price_id: string | null;
          current_period_start: string;
          current_period_end: string;
          cancel_at_period_end: boolean;
          canceled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['subscriptions']['Row']> & {
          tenant_id: string;
          plan_id: string;
        };
        Update: Partial<Database['public']['Tables']['subscriptions']['Row']>;
      };
      billing_invoices: {
        Row: {
          id: string;
          tenant_id: string;
          subscription_id: string | null;
          invoice_number: string;
          amount_brl: number;
          status: 'paid' | 'open' | 'void' | 'uncollectible';
          billing_cycle: string;
          stripe_invoice_id: string | null;
          hosted_invoice_url: string | null;
          issued_at: string;
        };
        Insert: Partial<Database['public']['Tables']['billing_invoices']['Row']> & {
          tenant_id: string;
          invoice_number: string;
          amount_brl: number;
        };
        Update: Partial<Database['public']['Tables']['billing_invoices']['Row']>;
      };
      clients: {
        Row: {
          id: string;
          tenant_id: string;
          type: 'PF' | 'PJ';
          name: string;
          document: string | null;
          email: string | null;
          phone: string | null;
          whatsapp: string | null;
          address: Json;
          notes: string | null;
          is_deleted: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['clients']['Row']> & {
          tenant_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['clients']['Row']>;
      };
      inventory_items: {
        Row: {
          id: string;
          tenant_id: string;
          code: string | null;
          name: string;
          category: string;
          supplier: string | null;
          unit: string;
          quantity: number;
          min_quantity: number;
          unit_value: number;
          calc_method: string;
          status: 'active' | 'inactive';
          is_deleted: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['inventory_items']['Row']> & {
          tenant_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['inventory_items']['Row']>;
      };
      products: {
        Row: {
          id: string;
          tenant_id: string;
          sku: string | null;
          name: string;
          category: string;
          description: string | null;
          production_time_min: number;
          final_weight_g: number;
          selling_price: number;
          composition: Json;
          status: 'active' | 'inactive';
          is_deleted: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['products']['Row']> & {
          tenant_id: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['products']['Row']>;
      };
      orders: {
        Row: {
          id: string;
          tenant_id: string;
          order_number: string;
          client_id: string | null;
          client_name: string;
          items: Json;
          total_value: number;
          status: string;
          priority: 'Baixa' | 'Média' | 'Alta' | 'Urgente';
          responsible: string | null;
          due_date: string | null;
          is_archived: boolean;
          is_cancelled: boolean;
          is_deleted: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['orders']['Row']> & {
          tenant_id: string;
          order_number: string;
          client_name: string;
        };
        Update: Partial<Database['public']['Tables']['orders']['Row']>;
      };
    };
  };
}
