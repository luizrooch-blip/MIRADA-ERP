import { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { LocalAuthRepository } from './LocalAuthRepository';
import { SupabaseAuthRepository } from './SupabaseAuthRepository';

/**
 * Factory selector: uses Supabase Auth when configured, otherwise LocalAuthRepository.
 */
export function createAuthRepository(): IAuthRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseAuthRepository();
  }
  return new LocalAuthRepository();
}
