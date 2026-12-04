'use client';

import React from 'react';
import App from '../App';
import { ErrorBoundary } from './ui/ErrorBoundary';

export interface ServerStackCapabilities {
  supabase: boolean;
  stripe: boolean;
  resend: boolean;
  geminiOcr: boolean;
}

export function ErpClientShell({
  stackCapabilities,
}: {
  stackCapabilities?: ServerStackCapabilities;
}) {
  return (
    <ErrorBoundary>
      <div data-stack-capabilities={stackCapabilities ? JSON.stringify(stackCapabilities) : undefined}>
        <App />
      </div>
    </ErrorBoundary>
  );
}
