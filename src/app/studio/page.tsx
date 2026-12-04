import React from 'react';
import { StudioVirtualApp } from '../../components/studio/StudioVirtualApp';

export const dynamic = 'force-dynamic';

export default function StudioVirtualPage({
  searchParams,
}: {
  searchParams?: { tenant?: string; atelier?: string; share?: string };
}) {
  const tenantId = searchParams?.tenant || searchParams?.atelier || 'tenant_atelie_sagrado';
  const shareSlug = searchParams?.share || '';

  return <StudioVirtualApp initialTenantId={tenantId} initialShareSlug={shareSlug} />;
}
