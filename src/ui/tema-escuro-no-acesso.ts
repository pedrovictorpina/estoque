'use client'

import { useLayoutEffect } from 'react'

/** Deixa as telas de acesso (login, esqueci e redefinir a senha) no tema escuro enquanto estão abertas. */
export function useTemaEscuroNoAcesso(ativo: boolean) {
  useLayoutEffect(() => {
    if (!ativo) return
    const html = document.documentElement
    let anterior = html.dataset.theme
    const forcarEscuro = () => {
      if (html.dataset.theme === 'dark') return
      anterior = html.dataset.theme
      html.dataset.theme = 'dark'
    }
    forcarEscuro()
    // O provedor de tema do Payload pode reaplicar a preferência depois desta tela montar.
    const observer = new MutationObserver(forcarEscuro)
    observer.observe(html, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      observer.disconnect()
      if (anterior) html.dataset.theme = anterior
    }
  }, [ativo])
}
