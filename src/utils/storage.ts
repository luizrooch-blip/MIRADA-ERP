/**
 * Utilitário seguro para persistência local (LocalStorage) com fallback em memória.
 * Evita telas brancas (white screen of death) caso o navegador execute em modo anônimo,
 * iframe seguro (AI Studio/Hostinger), ou com políticas restritas de cookies/storage.
 */

const memoryStorage = new Map<string, string>();

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch {
      // Ignora erro de acesso a storage (ex.: SecurityError / DOMException em iframes)
    }
    return memoryStorage.get(key) ?? null;
  },

  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback para memória caso localStorage esteja inacessível
    }
    memoryStorage.set(key, value);
  },

  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Fallback
    }
    memoryStorage.delete(key);
  },

  clear(): void {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.clear();
      }
    } catch {
      // Fallback
    }
    memoryStorage.clear();
  }
};
