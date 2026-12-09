'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { cookieDoPedido } from '@/acessos/lembrar-acesso-cookies'
import styles from './opcoes-do-login.module.css'

function pedirParaLembrar(lembrar: boolean) {
  // Lido pelo servidor só no login; expira sozinho em 10 minutos.
  document.cookie = `${cookieDoPedido}=${lembrar ? '1' : ''}; Path=/; SameSite=Lax; Max-Age=${lembrar ? 600 : 0}`
}

/** Deixa a tela de login no tema escuro e acrescenta "Manter conectado" antes do botão Entrar. */
export default function OpcoesDoLogin() {
  const [destino, setDestino] = useState<HTMLElement>()
  const [lembrar, setLembrar] = useState(false)

  useLayoutEffect(() => {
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
  }, [])

  useEffect(() => {
    pedirParaLembrar(false)
    let container: HTMLDivElement | undefined
    const posicionar = () => {
      const botao = document.querySelector<HTMLElement>('form.login__form .form-submit')
      if (!botao || container?.isConnected) return
      container = document.createElement('div')
      botao.before(container)
      setDestino(container)
    }
    posicionar()
    const observer = new MutationObserver(posicionar)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      container?.remove()
    }
  }, [])

  if (!destino) return null
  return createPortal(
    <label className={styles.lembrar}>
      <input type="checkbox" checked={lembrar} onChange={(evento) => {
        setLembrar(evento.target.checked)
        pedirParaLembrar(evento.target.checked)
      }} />
      <span>
        Manter conectado
        <small>Por 30 dias neste navegador. Não use em computadores compartilhados.</small>
      </span>
    </label>,
    destino,
  )
}
