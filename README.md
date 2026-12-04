# Ateliê Sagrado ERP

Sistema Integrado de Gestão (ERP) para ateliês de terços, joias devocionais e artigos sacros.

## Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript 5, Tailwind CSS v4, shadcn/ui, Recharts, Lucide Icons, Motion, `@dnd-kit`
- **Backend / API**: Next.js API Routes (`src/app/api/*`) + Server Components
- **Banco de Dados & Auth**: Supabase (PostgreSQL + RLS + Auth) com fallback estruturado em `data/database.json`
- **Pagamentos & E-mail**: Stripe (Checkout + Webhooks) e Resend
- **Deploy**: Vercel + Supabase

## Scripts

```bash
npm run dev     # Servidor de desenvolvimento em http://localhost:3000
npm run build   # Build de produção Next.js (.next/)
npm start       # Servidor de produção Next.js
npm run lint    # Validação de tipos TypeScript (tsc --noEmit)
npm test        # Suíte de testes de precisão financeira e custeio
npm run clean   # Remove a pasta .next/
```

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` e preencha conforme seu ambiente:

```bash
cp .env.example .env.local
```
