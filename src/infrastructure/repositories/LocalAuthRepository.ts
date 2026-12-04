import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import {
  AuthCredentials,
  RegisterData,
  AuthResponse,
  UserAccount,
  AuthSession,
} from '../../domain/types/auth';
import { LocalUserRepository } from './LocalUserRepository';
import { LocalSessionRepository } from './LocalSessionRepository';
import { LocalSubscriptionRepository } from './LocalSubscriptionRepository';
import { safeStorage } from '../../utils/storage';

const PASSWORDS_KEY = 'as_user_passwords';
const EMAIL_VERIF_CODES_KEY = 'as_email_verif_codes';

interface ResetTokenEntry {
  code: string;
  expiresAt: number;
}

function notifyAuthStateChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('as_auth_changed'));
  }
}

export class LocalAuthRepository implements IAuthRepository {
  private userRepo: LocalUserRepository;
  private sessionRepo: LocalSessionRepository;
  private subRepo: LocalSubscriptionRepository;

  constructor() {
    this.userRepo = new LocalUserRepository();
    this.sessionRepo = new LocalSessionRepository();
    this.subRepo = new LocalSubscriptionRepository();
    this.seedDefaultPasswords();
  }

  private seedDefaultPasswords(): void {
    const raw = safeStorage.getItem(PASSWORDS_KEY);
    if (!raw) {
      const defaultPassMap: Record<string, string> = {
        'admin@atelie.com': '301310Lr',
        'rosana@atelie.com': '123456',
        'lucas@atelie.com': '123456',
        'marcos@atelie.com': '123456',
        'admin@luzdivina.com': '301310Lr',
        'carlos@luzdivina.com': '123456',
        'mariana@luzdivina.com': '123456',
      };
      safeStorage.setItem(PASSWORDS_KEY, JSON.stringify(defaultPassMap));
    }
  }

  private getPasswords(): Record<string, string> {
    const raw = safeStorage.getItem(PASSWORDS_KEY);
    return raw ? JSON.parse(raw) : {};
  }

  private savePasswords(map: Record<string, string>): void {
    safeStorage.setItem(PASSWORDS_KEY, JSON.stringify(map));
  }

  private syncAsUser(user: UserAccount): void {
    if (!user) return;
    const isAdmin = user.role === 'admin' || user.roleLabel?.toLowerCase().includes('admin');
    const isVendas = user.roleLabel?.toLowerCase().includes('vendedor') || user.roleLabel?.toLowerCase().includes('comercial');
    const isArtesao =
      user.roleLabel?.toLowerCase().includes('artes') ||
      user.roleLabel?.toLowerCase().includes('fábrica') ||
      user.roleLabel?.toLowerCase().includes('produção');
    const isEstoquista = user.roleLabel?.toLowerCase().includes('estoqu') || user.roleLabel?.toLowerCase().includes('almoxarif');

    let permissions = {
      dashboard: true,
      inventory: true,
      purchases: true,
      products: true,
      pricing: true,
      clients: true,
      quotes: true,
      orders: true,
      production: true,
      financial: true,
      settings: true,
      subscription: true,
      users: true,
    };

    if (!isAdmin) {
      if (isVendas) {
        permissions = {
          dashboard: true,
          inventory: false,
          purchases: false,
          products: true,
          pricing: true,
          clients: true,
          quotes: true,
          orders: true,
          production: false,
          financial: false,
          settings: false,
          subscription: false,
          users: false,
        };
      } else if (isArtesao) {
        permissions = {
          dashboard: true,
          inventory: false,
          purchases: false,
          products: true,
          pricing: false,
          clients: false,
          quotes: false,
          orders: true,
          production: true,
          financial: false,
          settings: false,
          subscription: false,
          users: false,
        };
      } else if (isEstoquista) {
        permissions = {
          dashboard: true,
          inventory: true,
          purchases: true,
          products: true,
          pricing: false,
          clients: false,
          quotes: false,
          orders: false,
          production: false,
          financial: false,
          settings: false,
          subscription: false,
          users: false,
        };
      } else {
        permissions = {
          dashboard: true,
          inventory: true,
          purchases: true,
          products: true,
          pricing: false,
          clients: true,
          quotes: true,
          orders: true,
          production: true,
          financial: false,
          settings: false,
          subscription: false,
          users: false,
        };
      }
    }

    const dbUserFormat = {
      id: user.id,
      tenantId: user.tenantId || user.activeTenantId || 'tenant_atelie_sagrado',
      username: user.username || user.name,
      name: user.name,
      email: user.email,
      role: user.roleLabel || user.role,
      photoUrl: user.photoUrl,
      createdAt: user.createdAt,
      permissions,
    };
    safeStorage.setItem('as_user', JSON.stringify(dbUserFormat));
    safeStorage.setItem('as_active_tenant_id', dbUserFormat.tenantId);
  }

  async login(credentials: AuthCredentials): Promise<AuthResponse> {
    const { emailOrUsername, password } = credentials;
    if (!emailOrUsername || !password) {
      return { success: false, error: 'Informe e-mail/usuário e senha para continuar.' };
    }

    const allUsers = await this.userRepo.getAll();
    const passwords = this.getPasswords();

    const user = allUsers.find(
      (u) =>
        (u.email && u.email.toLowerCase() === emailOrUsername.toLowerCase()) ||
        (u.username && u.username.toLowerCase() === emailOrUsername.toLowerCase())
    );

    if (!user) {
      // Try backend authentication in case user was registered on server
      try {
        const serverRes = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ emailOrUsername, password }),
        });
        if (!serverRes.ok) {
          return { success: false, error: 'Usuário ou senha inválidos.' };
        }
        const json = await serverRes.json();
        if (json.accessToken) safeStorage.setItem('as_jwt', json.accessToken);
        if (json.refreshToken) safeStorage.setItem('as_refresh_token', json.refreshToken);
        if (json.user) {
          const syncedUser = await this.userRepo.createUser({
            email: json.user.email,
            username: json.user.username || json.user.email.split('@')[0],
            name: json.user.name,
            role: (json.user.role || '').toLowerCase() === 'admin' ? 'admin' : 'authenticated',
            roleLabel: json.user.role,
            tenantId: json.user.tenantId,
            activeTenantId: json.user.activeTenantId,
            emailVerified: true,
            twoFactorEnabled: false,
          });
          const session = await this.sessionRepo.createSession(syncedUser.id);
          const subscription = await this.subRepo.getUserSubscription(syncedUser.id);
          this.syncAsUser(syncedUser);
          notifyAuthStateChanged();
          return { success: true, user: syncedUser, session, subscription };
        }
      } catch {
        // Fall through
      }
      return { success: false, error: 'Usuário ou e-mail não encontrado.' };
    }

    const storedPass = passwords[user.email.toLowerCase()];
    if (!storedPass || password !== storedPass) {
      return { success: false, error: 'Senha incorreta. Verifique suas credenciais.' };
    }

    if (!user.emailVerified) {
      return {
        success: false,
        requiresEmailConfirmation: true,
        error: 'Sua conta está pendente de confirmação de e-mail. Verifique sua caixa de entrada.',
      };
    }

    const updatedUser = await this.userRepo.updateProfile(user.id, {
      lastLoginAt: new Date().toISOString(),
    });

    const session = await this.sessionRepo.createSession(user.id);
    const subscription = await this.subRepo.getUserSubscription(user.id);

    this.syncAsUser(updatedUser);

    try {
      const serverRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrUsername: user.email,
          password,
        }),
      });
      if (serverRes.ok) {
        const json = await serverRes.json();
        if (json.accessToken) {
          safeStorage.setItem('as_jwt', json.accessToken);
          if (json.refreshToken) {
            safeStorage.setItem('as_refresh_token', json.refreshToken);
          }
        }
      }
    } catch {
      // Offline preview mode fallback
    }

    notifyAuthStateChanged();
    return {
      success: true,
      user: updatedUser,
      session,
      subscription,
    };
  }

  async loginWithGoogle(_googleToken?: string): Promise<AuthResponse> {
    const email = 'artsllumos@gmail.com';
    let user = await this.userRepo.getByEmail(email);

    if (!user) {
      user = await this.userRepo.createUser({
        email,
        username: 'artsllumos',
        name: 'Arthur Santos',
        role: 'admin',
        roleLabel: 'Administrador Master',
        photoUrl: 'https://lh3.googleusercontent.com/a/default-user',
        companyName: 'Ateliê Sagrado',
        emailVerified: true,
        twoFactorEnabled: false,
      });
    }

    const session = await this.sessionRepo.createSession(user.id);
    const subscription = await this.subRepo.getUserSubscription(user.id);

    this.syncAsUser(user);
    notifyAuthStateChanged();

    return {
      success: true,
      user,
      session,
      subscription,
    };
  }

  async register(data: RegisterData): Promise<AuthResponse> {
    if (!data.acceptTerms) {
      return { success: false, error: 'Você precisa aceitar os termos de uso para continuar.' };
    }
    if (!data.password || data.password.length < 6) {
      return { success: false, error: 'A senha deve ter pelo menos 6 caracteres.' };
    }

    const existing = await this.userRepo.getByEmail(data.email);
    if (existing) {
      return { success: false, error: 'Já existe um usuário cadastrado com este e-mail.' };
    }

    const username = data.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '_');
    const tenantSlug = data.tenantSlug || username.toLowerCase().replace(/[^a-z0-9]/g, '-');
    let tenantId = 'tenant_' + tenantSlug + '_' + Math.floor(Math.random() * 1000);
    const tenantName = data.companyName || `${data.name} Ateliê`;
    let newTenantRecord: any = null;

    // Register on backend API to persist user, tenant, and issue JWT
    try {
      const serverRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          password: data.password,
          companyName: tenantName,
          planId: data.planId || 'free_trial',
        }),
      });
      if (serverRes.ok) {
        const json = await serverRes.json();
        if (json.accessToken) safeStorage.setItem('as_jwt', json.accessToken);
        if (json.refreshToken) safeStorage.setItem('as_refresh_token', json.refreshToken);
        if (json.tenant?.id) {
          tenantId = json.tenant.id;
          newTenantRecord = json.tenant;
        }
      } else if (serverRes.status === 409) {
        return { success: false, error: 'Já existe um usuário cadastrado com este e-mail.' };
      }
    } catch {
      // Offline preview fallback
    }

    const newUser = await this.userRepo.createUser({
      tenantId,
      activeTenantId: tenantId,
      tenants: [
        {
          tenantId,
          tenantName,
          tenantSlug,
          role: data.role || 'admin',
          roleLabel: data.role === 'admin' ? 'Administrador' : 'Gestor do Ateliê',
          joinedAt: new Date().toISOString(),
        },
      ],
      email: data.email,
      username,
      name: data.name,
      role: data.role || 'admin',
      roleLabel: data.role === 'admin' ? 'Administrador' : 'Gestor do Ateliê',
      phone: data.phone,
      companyName: tenantName,
      emailVerified: true,
      twoFactorEnabled: false,
    });

    try {
      const existingTenantsRaw = safeStorage.getItem('as_tenants');
      const existingTenants = existingTenantsRaw ? JSON.parse(existingTenantsRaw) : [];
      const recordToSave = newTenantRecord || {
        id: tenantId,
        name: tenantName,
        slug: tenantSlug,
        document: data.document || '',
        email: data.email,
        phone: data.phone || '',
        planId: data.planId || 'free_trial',
        status: 'active',
        ownerId: newUser.id,
        createdAt: new Date().toISOString(),
      };
      if (!existingTenants.some((t: any) => t.id === recordToSave.id)) {
        existingTenants.push(recordToSave);
        safeStorage.setItem('as_tenants', JSON.stringify(existingTenants));
      }
    } catch (e) {
      console.error('Failed to persist tenant list', e);
    }

    const passMap = this.getPasswords();
    passMap[data.email.toLowerCase()] = data.password;
    this.savePasswords(passMap);

    if (data.planId && data.planId !== 'free_trial') {
      await this.subRepo.upgradePlan(newUser.id, data.planId, 'monthly');
    } else {
      await this.subRepo.getUserSubscription(newUser.id);
    }

    const session = await this.sessionRepo.createSession(newUser.id);
    const subscription = await this.subRepo.getUserSubscription(newUser.id);

    this.syncAsUser(newUser);
    notifyAuthStateChanged();

    return {
      success: true,
      user: newUser,
      session,
      subscription,
      activeTenantId: tenantId,
    };
  }

  async recoverPassword(email: string): Promise<{ success: boolean; message: string }> {
    const cleanEmail = email.trim().toLowerCase();

    try {
      await fetch('/api/auth/recover-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
    } catch {
      // Offline fallback continues locally
    }

    const user = await this.userRepo.getByEmail(cleanEmail);
    if (user) {
      const codesRaw = safeStorage.getItem(EMAIL_VERIF_CODES_KEY);
      const codes: Record<string, ResetTokenEntry | string> = codesRaw ? JSON.parse(codesRaw) : {};
      const resetToken = 'REC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
      codes[cleanEmail] = { code: resetToken, expiresAt: Date.now() + 15 * 60 * 1000 };
      safeStorage.setItem(EMAIL_VERIF_CODES_KEY, JSON.stringify(codes));
    }

    return {
      success: true,
      message: `Se o e-mail ${cleanEmail} estiver cadastrado no Ateliê Sagrado, você receberá as instruções de recuperação.`,
    };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const cleanToken = token.trim().toUpperCase();
    if (!cleanToken || !newPassword || newPassword.length < 6) {
      return { success: false, message: 'Informe um código válido e uma senha com pelo menos 6 caracteres.' };
    }

    try {
      const serverRes = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: cleanToken, newPassword }),
      });
      if (serverRes.ok) {
        return { success: true, message: 'Sua senha foi redefinida com sucesso. Faça login com a nova senha.' };
      }
    } catch {
      // Fallback to local verification if API unreachable
    }

    const codesRaw = safeStorage.getItem(EMAIL_VERIF_CODES_KEY);
    const codes: Record<string, ResetTokenEntry | string> = codesRaw ? JSON.parse(codesRaw) : {};

    let targetEmail: string | null = null;
    for (const [e, entry] of Object.entries(codes)) {
      if (typeof entry === 'string') {
        if (entry.toUpperCase() === cleanToken) {
          targetEmail = e;
          break;
        }
      } else if (entry && entry.code.toUpperCase() === cleanToken && entry.expiresAt > Date.now()) {
        targetEmail = e;
        break;
      }
    }

    if (!targetEmail) {
      return { success: false, message: 'Código ou token de redefinição inválido ou expirado.' };
    }

    const passMap = this.getPasswords();
    passMap[targetEmail.toLowerCase()] = newPassword;
    this.savePasswords(passMap);

    delete codes[targetEmail];
    safeStorage.setItem(EMAIL_VERIF_CODES_KEY, JSON.stringify(codes));

    return { success: true, message: 'Sua senha foi redefinida com sucesso. Faça login com a nova senha.' };
  }

  async changePassword(userId: string, currentPass: string, newPass: string): Promise<{ success: boolean; message: string }> {
    if (!newPass || newPass.length < 6) {
      return { success: false, message: 'A nova senha deve ter no mínimo 6 caracteres.' };
    }

    const user = await this.userRepo.getById(userId);
    if (!user) return { success: false, message: 'Usuário não encontrado.' };

    const passMap = this.getPasswords();
    const stored = passMap[user.email.toLowerCase()];

    if (!stored || currentPass !== stored) {
      return { success: false, message: 'A senha atual informada está incorreta.' };
    }

    const jwt = safeStorage.getItem('as_jwt');
    if (jwt) {
      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${jwt}`,
          },
          body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (res.status === 400) {
            return { success: false, message: err.message || 'Erro ao alterar senha no servidor.' };
          }
        }
      } catch {
        // Offline fallback
      }
    }

    passMap[user.email.toLowerCase()] = newPass;
    this.savePasswords(passMap);

    return { success: true, message: 'Sua senha foi alterada com sucesso.' };
  }

  async confirmEmail(_tokenOrCode: string): Promise<{ success: boolean; message: string }> {
    return { success: true, message: 'E-mail confirmado com sucesso. Sua conta está totalmente liberada!' };
  }

  async resendVerificationEmail(email: string): Promise<{ success: boolean; message: string }> {
    return { success: true, message: `Novo e-mail de confirmação enviado para ${email}.` };
  }

  async logout(sessionId?: string): Promise<{ success: boolean }> {
    const token = safeStorage.getItem('as_jwt');
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
        });
      } catch {}
    }
    safeStorage.removeItem('as_user');
    safeStorage.removeItem('as_jwt');
    safeStorage.removeItem('as_refresh_token');
    if (sessionId) {
      await this.sessionRepo.revokeSession(sessionId);
    } else {
      const currentSess = await this.sessionRepo.getCurrentSession();
      if (currentSess) {
        await this.sessionRepo.revokeSession(currentSess.id);
      }
    }
    notifyAuthStateChanged();
    return { success: true };
  }

  async refreshSession(_refreshToken: string): Promise<AuthResponse> {
    const current = await this.getCurrentUser();
    if (!current) return { success: false, error: 'Sessão não encontrada' };

    const newSession = await this.sessionRepo.createSession(current.id);
    const subscription = await this.subRepo.getUserSubscription(current.id);

    return {
      success: true,
      user: current,
      session: newSession,
      subscription,
    };
  }

  async getCurrentUser(): Promise<UserAccount | null> {
    const session = await this.sessionRepo.getCurrentSession();
    if (!session) return null;
    return this.userRepo.getById(session.userId);
  }

  async getCurrentSession(): Promise<AuthSession | null> {
    return this.sessionRepo.getCurrentSession();
  }
}
