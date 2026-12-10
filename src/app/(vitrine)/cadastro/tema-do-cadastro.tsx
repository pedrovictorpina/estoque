'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'

import styles from './cadastro.module.css'

// A mesma chave do seletor da vitrine: a escolha vale nas duas telas.
const chave = 'estoque-tema-da-vitrine'
const consultaEscuro = '(prefers-color-scheme: dark)'

function acompanharSistema(callback: () => void) {
  const consulta = window.matchMedia(consultaEscuro)
  consulta.addEventListener('change', callback)
  return () => consulta.removeEventListener('change', callback)
}

/** Página do cadastro com o botão de tema claro/escuro; começa pelo tema do aparelho. */
export default function TemaDoCadastro({ children }: { children: ReactNode }) {
  const [escolhido, setEscolhido] = useState<'claro' | 'escuro' | null>(null)
  const sistemaEscuro = useSyncExternalStore(acompanharSistema, () => window.matchMedia(consultaEscuro).matches, () => false)

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(chave)
      if (salvo === 'claro' || salvo === 'escuro') setEscolhido(salvo)
    } catch {
      // Sem armazenamento, vale o tema do aparelho.
    }
  }, [])

  const escuro = escolhido ? escolhido === 'escuro' : sistemaEscuro

  function alternar() {
    const novo = escuro ? 'claro' : 'escuro'
    setEscolhido(novo)
    try {
      localStorage.setItem(chave, novo)
    } catch {
      // A escolha vale nesta página mesmo sem armazenamento.
    }
  }

  return (
    <div className={`vitrine ${styles.pagina}`} data-tema={escolhido ?? 'automatico'}>
      <div className={styles.ambiente} aria-hidden="true"><span /><span /><span /></div>
      <header className={styles.topo}>
        <span className={styles.marca}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 3 3.5 7.5 12 12l8.5-4.5L12 3Z" /><path d="m3.5 12 8.5 4.5 8.5-4.5" /><path d="m3.5 16.5 8.5 4.5 8.5-4.5" />
          </svg>
          Estoque
        </span>
        <button type="button" className={styles.tema} onClick={alternar} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} title={escuro ? 'Tema claro' : 'Tema escuro'}>
          {escuro ? (
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="4.25" />
              <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
            </svg>
          ) : (
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
            </svg>
          )}
        </button>
      </header>
      {children}
    </div>
  )
}
