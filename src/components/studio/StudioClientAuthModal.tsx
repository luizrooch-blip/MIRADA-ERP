'use client';

import React, { useState } from 'react';
import { Lock, Mail, Phone, User, X } from 'lucide-react';
import type { StudioClientAccount } from '../../types/studio';

interface StudioClientAuthModalProps {
  open: boolean;
  tenantId: string;
  atelierName: string;
  onClose: () => void;
  onAuthenticated: (token: string, client: StudioClientAccount) => void;
}

export function StudioClientAuthModal({
  open,
  tenantId,
  atelierName,
  onClose,
  onAuthenticated,
}: StudioClientAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/studio/auth/login' : '/api/studio/auth/register';
      const payload =
        mode === 'login'
          ? { email, password, tenantId }
          : { name, email, phone, password, tenantId };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Não foi possível concluir a autenticação.');
        return;
      }
      onAuthenticated(data.token, data.client);
      onClose();
    } catch {
      setError('Falha de conexão com o servidor do ateliê.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E6DFD3] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#FAF7F2] border-b border-[#E6DFD3]">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#2A2420]">
              {mode === 'login' ? 'Acessar Minha Conta' : 'Criar Conta no Studio'}
            </h2>
            <p className="text-xs text-[#6B6258]">{atelierName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6258] hover:bg-[#E6DFD3]/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-[#2A2420] shadow-xs border border-[#E6DFD3]'
                  : 'text-[#6B6258]'
              }`}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-[#2A2420] shadow-xs border border-[#E6DFD3]'
                  : 'text-[#6B6258]'
              }`}
            >
              Novo cadastro
            </button>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#2A2420] mb-1">Nome completo</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#6B6258] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maria Clara"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] text-sm text-[#2A2420] focus:outline-none focus:border-[#D4A039]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A2420] mb-1">WhatsApp / Telefone</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#6B6258] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] text-sm text-[#2A2420] focus:outline-none focus:border-[#D4A039]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2A2420] mb-1">E-mail</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B6258] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] text-sm text-[#2A2420] focus:outline-none focus:border-[#D4A039]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2A2420] mb-1">Senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6B6258] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] text-sm text-[#2A2420] focus:outline-none focus:border-[#D4A039]"
              />
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#D4A039] hover:bg-[#B8862A] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {loading
              ? 'Processando...'
              : mode === 'login'
              ? 'Entrar no Studio'
              : 'Criar Conta & Salvar Criações'}
          </button>
        </form>
      </div>
    </div>
  );
}
