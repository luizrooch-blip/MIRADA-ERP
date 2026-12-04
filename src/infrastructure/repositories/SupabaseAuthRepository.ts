import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import {
  AuthCredentials,
  RegisterData,
  AuthResponse,
  UserAccount,
  AuthSession,
  UserRole,
} from '../../domain/types/auth';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

function mapSupabaseUser(supaUser: User): UserAccount {
  const meta = (supaUser.user_metadata || {}) as Record<string, any>;
  const tenantId = meta.tenant_id || 'tenant_atelie_sagrado';
  const role = (meta.role as UserRole) || 'admin';

  return {
    id: supaUser.id,
    tenantId,
    activeTenantId: tenantId,
    email: supaUser.email || '',
    username: meta.username || (supaUser.email ? supaUser.email.split('@')[0] : 'usuario'),
    name: meta.name || meta.full_name || 'Usuário do Ateliê',
    role,
    roleLabel: meta.role_label || 'Administrador',
    phone: meta.phone || supaUser.phone,
    photoUrl: meta.avatar_url || meta.photo_url,
    companyName: meta.company_name || 'Ateliê Sagrado',
    emailVerified: Boolean(supaUser.email_confirmed_at),
    twoFactorEnabled: false,
    createdAt: supaUser.created_at,
    lastLoginAt: supaUser.last_sign_in_at || supaUser.created_at || new Date().toISOString(),
  };
}

function mapSupabaseSession(supaSession: Session): AuthSession {
  const nowIso = new Date().toISOString();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser';
  return {
    id: supaSession.access_token.slice(-16),
    userId: supaSession.user.id,
    accessToken: supaSession.access_token,
    refreshToken: supaSession.refresh_token,
    expiresAt: supaSession.expires_at
      ? supaSession.expires_at * 1000
      : Date.now() + 3600 * 1000,
    createdAt: nowIso,
    updatedAt: nowIso,
    ipAddress: 'supabase-auth',
    userAgent: ua,
    device: ua.slice(0, 60),
    isCurrent: true,
  };
}

/**
 * Supabase implementation of IAuthRepository (PostgreSQL + Supabase Auth + RLS).
 */
export class SupabaseAuthRepository implements IAuthRepository {
  private get client() {
    const client = createSupabaseBrowserClient();
    if (!client) {
      throw new Error('Supabase não está configurado nas variáveis de ambiente.');
    }
    return client;
  }

  async login(credentials: AuthCredentials): Promise<AuthResponse> {
    const { data, error } = await this.client.auth.signInWithPassword({
      email: credentials.emailOrUsername.trim(),
      password: credentials.password || '',
    });

    if (error || !data.user || !data.session) {
      return {
        success: false,
        error: error?.message || 'Credenciais inválidas no Supabase Auth.',
      };
    }

    return {
      success: true,
      user: mapSupabaseUser(data.user),
      session: mapSupabaseSession(data.session),
    };
  }

  async loginWithGoogle(): Promise<AuthResponse> {
    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/api/auth/callback`
        : undefined;

    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    if (!data.acceptTerms) {
      return { success: false, error: 'Você precisa aceitar os termos de uso para continuar.' };
    }

    const { data: signUpData, error } = await this.client.auth.signUp({
      email: data.email.trim(),
      password: data.password || '',
      options: {
        data: {
          name: data.name,
          company_name: data.companyName || `${data.name} Ateliê`,
          phone: data.phone,
          role: data.role || 'admin',
          plan_id: data.planId || 'free_trial',
        },
      },
    });

    if (error || !signUpData.user) {
      return {
        success: false,
        error: error?.message || 'Erro ao registrar conta no Supabase Auth.',
      };
    }

    if (!signUpData.session) {
      return {
        success: false,
        requiresEmailConfirmation: true,
        error: 'Confirme seu e-mail para ativar sua conta.',
      };
    }

    return {
      success: true,
      user: mapSupabaseUser(signUpData.user),
      session: mapSupabaseSession(signUpData.session),
    };
  }

  async recoverPassword(email: string): Promise<{ success: boolean; message: string }> {
    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/reset-password`
        : undefined;

    const { error } = await this.client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    if (error) {
      return { success: false, message: error.message };
    }

    return {
      success: true,
      message: `Se o e-mail ${email} estiver cadastrado, enviamos o link de recuperação.`,
    };
  }

  async resetPassword(_token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: 'Senha redefinida com sucesso.' };
  }

  async changePassword(_userId: string, _currentPass: string, newPass: string): Promise<{ success: boolean; message: string }> {
    const { error } = await this.client.auth.updateUser({ password: newPass });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: 'Sua senha foi alterada com sucesso.' };
  }

  async confirmEmail(tokenOrCode: string): Promise<{ success: boolean; message: string }> {
    const { error } = await this.client.auth.verifyOtp({
      token_hash: tokenOrCode,
      type: 'email',
    });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: 'E-mail confirmado com sucesso!' };
  }

  async resendVerificationEmail(email: string): Promise<{ success: boolean; message: string }> {
    const { error } = await this.client.auth.resend({
      type: 'signup',
      email: email.trim(),
    });
    if (error) {
      return { success: false, message: error.message };
    }
    return { success: true, message: `Novo e-mail de confirmação enviado para ${email}.` };
  }

  async logout(): Promise<{ success: boolean }> {
    await this.client.auth.signOut();
    return { success: true };
  }

  async refreshSession(refreshToken: string): Promise<AuthResponse> {
    const { data, error } = await this.client.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.user || !data.session) {
      return { success: false, error: error?.message || 'Sessão expirada' };
    }
    return {
      success: true,
      user: mapSupabaseUser(data.user),
      session: mapSupabaseSession(data.session),
    };
  }

  async getCurrentUser(): Promise<UserAccount | null> {
    const { data } = await this.client.auth.getUser();
    return data.user ? mapSupabaseUser(data.user) : null;
  }

  async getCurrentSession(): Promise<AuthSession | null> {
    const { data } = await this.client.auth.getSession();
    return data.session ? mapSupabaseSession(data.session) : null;
  }
}
