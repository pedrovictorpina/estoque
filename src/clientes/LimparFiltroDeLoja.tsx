'use client'

import { useEffect } from 'react'
import { useTenantSelection } from '@payloadcms/plugin-multi-tenant/client'

// Sem o menu lateral não há seletor de loja visível; ao voltar ao Início, o Dev volta a ver todas as lojas.
export default function LimparFiltroDeLoja() {
  const { selectedTenantID, setTenant } = useTenantSelection()
  useEffect(() => {
    if (selectedTenantID !== undefined) setTenant({ id: undefined, refresh: false })
  }, [selectedTenantID, setTenant])
  return null
}
