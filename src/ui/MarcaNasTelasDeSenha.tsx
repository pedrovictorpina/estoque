'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { PainelDaMarca } from './MarcaDoPainel'
import { useTemaEscuroNoAcesso } from './tema-escuro-no-acesso'

const telasDeSenha = /\/admin\/(forgot|reset)(\/|$)/

/** O Payload não tem um encaixe como o beforeLogin nessas telas: o painel da marca entra pelo DOM. */
export default function MarcaNasTelasDeSenha() {
  const ativo = telasDeSenha.test(usePathname() ?? '')
  const [destino, setDestino] = useState<HTMLElement>()
  useTemaEscuroNoAcesso(ativo)

  useEffect(() => {
    if (!ativo) return
    let container: HTMLDivElement | undefined
    const posicionar = () => {
      const moldura = document.querySelector<HTMLElement>('.template-minimal__wrap')
      if (!moldura || container?.parentElement === moldura) return
      container?.remove()
      container = document.createElement('div')
      container.style.display = 'contents'
      moldura.prepend(container)
      setDestino(container)
    }
    posicionar()
    const observer = new MutationObserver(posicionar)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      container?.remove()
      setDestino(undefined)
    }
  }, [ativo])

  return ativo && destino ? createPortal(<PainelDaMarca />, destino) : null
}
