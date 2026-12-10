'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import Esqueleto, { type TipoDeEsqueleto } from '../../ui/Esqueleto'
import { esqueletoDaAba } from './esqueletos'
import styles from './aplicativo.module.css'

/** Ao trocar de aba, mês ou filtro pelos links do app, mostra o skeleton da tela que vem enquanto o servidor responde.
    A tela atual só fica escondida, sem desmontar, e reaparece com a animação de entrada. */
export default function TrocaDeTela({ children }: { children: ReactNode }) {
  const caminho = usePathname()
  const busca = useSearchParams().toString()
  const [destino, setDestino] = useState<TipoDeEsqueleto | null>(null)
  const area = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setDestino(null)
    area.current?.parentElement?.querySelectorAll('[data-indo]').forEach((link) => link.removeAttribute('data-indo'))
  }, [caminho, busca])

  useEffect(() => {
    // O menu é irmão da área: escuta os cliques no app inteiro.
    const app = area.current?.parentElement
    if (!app) return
    function aoClicar(evento: MouseEvent) {
      if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return
      const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target || link.hasAttribute('download')) return
      const url = new URL(link.href)
      // Só telas do próprio app; âncoras e a tela que já está aberta não carregam nada.
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search === location.search) return
      // A aba tocada no menu já acende antes de a tela chegar.
      if (link.closest('nav')) link.setAttribute('data-indo', '')
      setDestino(esqueletoDaAba(url.searchParams.get('aba')))
    }
    app.addEventListener('click', aoClicar)
    return () => app.removeEventListener('click', aoClicar)
  }, [])

  useEffect(() => {
    if (!destino) return
    // Se a navegação falhar, a tela anterior volta em vez de o skeleton ficar para sempre.
    const limite = window.setTimeout(() => setDestino(null), 15000)
    return () => window.clearTimeout(limite)
  }, [destino])

  return (
    <div ref={area} className={styles.area}>
      <div className={styles.conteudo} hidden={Boolean(destino)}>{children}</div>
      {destino && <Esqueleto tipo={destino} mensagem="Carregando…" />}
    </div>
  )
}
