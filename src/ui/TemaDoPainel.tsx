'use client'

import { useTheme, type Theme } from '@payloadcms/ui'
import { useEffect } from 'react'

export default function TemaDoPainel() {
  const { autoMode, setTheme } = useTheme()

  useEffect(() => {
    if (!autoMode) return

    const aparencia = window.matchMedia('(prefers-color-scheme: dark)')
    // O provedor do Payload aceita 'auto', mas sua declaração só lista claro e escuro.
    const aplicarTema = setTheme as (tema: Theme | 'auto') => void
    const sincronizar = () => aplicarTema('auto')
    aparencia.addEventListener('change', sincronizar)
    return () => aparencia.removeEventListener('change', sincronizar)
  }, [autoMode, setTheme])

  return null
}
