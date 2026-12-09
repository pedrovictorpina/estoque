'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import type { ItemDaBusca } from './inicio-dados'
import styles from './busca-rapida.module.css'

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
const grupos = ['Clientes', 'Atalhos'] as const

const Lupa = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z M16 16l5 5" /></svg>

/** Busca no estilo Spotlight: clientes e atalhos do painel, aberta pelo botão ou por ⌘K / Ctrl+K. */
export default function BuscaRapida({ itens, classeDoGatilho }: { itens: ItemDaBusca[]; classeDoGatilho?: string }) {
  const router = useRouter()
  const base = useId()
  const janela = useRef<HTMLDialogElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const [termo, setTermo] = useState('')
  const [ativo, setAtivo] = useState(0)
  const [atalho, setAtalho] = useState('Ctrl K')

  const resultados = useMemo(() => {
    const busca = normalizar(termo.trim())
    const achados = itens.filter(({ titulo, detalhe }) => !busca || normalizar(`${titulo} ${detalhe}`).includes(busca)).slice(0, 12)
    // Mesma ordem da tela (por grupo), para as setas seguirem o que se vê.
    return grupos.flatMap((grupo) => achados.filter((item) => item.grupo === grupo))
  }, [itens, termo])

  function abrir() {
    setTermo('')
    setAtivo(0)
    janela.current?.showModal()
    campo.current?.focus()
  }

  function ir(item?: ItemDaBusca) {
    if (!item) return
    janela.current?.close()
    router.push(item.href)
  }

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setAtalho('⌘K')
    const teclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key.toLowerCase() !== 'k' || !(evento.metaKey || evento.ctrlKey)) return
      evento.preventDefault()
      if (janela.current?.open) janela.current.close()
      else abrir()
    }
    document.addEventListener('keydown', teclar)
    return () => document.removeEventListener('keydown', teclar)
  }, [])

  function navegar(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault()
      const passo = evento.key === 'ArrowDown' ? 1 : -1
      setAtivo((atual) => (atual + passo + resultados.length) % Math.max(resultados.length, 1))
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      ir(resultados[ativo])
    }
  }

  return (
    <>
      <button type="button" className={classeDoGatilho ?? `${styles.gatilho} vidro`} onClick={abrir} aria-haspopup="dialog">
        <Lupa />
        <span>Buscar</span>
        <kbd>{atalho}</kbd>
      </button>
      <dialog ref={janela} className={`${styles.janela} vidro`} aria-label="Busca rápida"
        onClick={(evento) => { if (evento.target === janela.current) janela.current.close() }}>
        <div className={styles.campo}>
          <Lupa />
          <input ref={campo} type="search" value={termo} placeholder="Cliente, e-mail ou atalho" aria-label="Buscar"
            role="combobox" aria-expanded="true" aria-controls={`${base}-lista`}
            aria-activedescendant={resultados[ativo] ? `${base}-${resultados[ativo].chave}` : undefined}
            onChange={(evento) => { setTermo(evento.target.value); setAtivo(0) }} onKeyDown={navegar} />
          <kbd>esc</kbd>
        </div>
        <ul id={`${base}-lista`} className={styles.resultados} role="listbox" aria-label="Resultados">
          {!resultados.length && <li className={styles.nada} role="presentation">Nada encontrado para “{termo}”.</li>}
          {grupos.map((grupo) => {
            const doGrupo = resultados.filter((item) => item.grupo === grupo)
            if (!doGrupo.length) return null
            return (
              <li key={grupo} role="presentation">
                <span className={styles.grupo} aria-hidden="true">{grupo}</span>
                <ul role="presentation">
                  {doGrupo.map((item) => {
                    const indice = resultados.indexOf(item)
                    return (
                      <li key={item.chave} id={`${base}-${item.chave}`} role="option" aria-selected={indice === ativo}
                        className={styles.resultado} onMouseMove={() => setAtivo(indice)} onClick={() => ir(item)}>
                        <span className={styles.inicial} aria-hidden="true">{Array.from(item.titulo)[0]?.toLocaleUpperCase('pt-BR')}</span>
                        <span className={styles.texto}><strong>{item.titulo}</strong><span>{item.detalhe}</span></span>
                        <span className={styles.enter} aria-hidden="true">↵</span>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ul>
      </dialog>
    </>
  )
}
