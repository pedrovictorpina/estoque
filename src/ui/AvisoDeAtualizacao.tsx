'use client'

import { useEffect, useRef, useState } from 'react'

import styles from './aviso-de-atualizacao.module.css'

const versaoDestaPagina = process.env.NEXT_PUBLIC_VERSAO
const intervalo = 5 * 60_000
// Vitrine pública (início e /loja/...): o visitante não perde nada sem o aviso e cada aba aberta pouparia pedidos.
const naVitrinePublica = (caminho: string) => caminho === '/' || caminho.startsWith('/loja/')
// "Depois" adia o aviso; ele volta depois deste tempo se a página continuar desatualizada.
const adiamento = 5 * 60_000

/** Modal que pede para recarregar quando sai uma versão nova do sistema (painel e cadastro; a vitrine pública não consulta). */
export default function AvisoDeAtualizacao() {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [desatualizada, setDesatualizada] = useState(false)
  const adiadoAte = useRef(0)

  useEffect(() => {
    let ativo = true
    async function conferir() {
      if (document.visibilityState !== 'visible' || Date.now() < adiadoAte.current || naVitrinePublica(window.location.pathname)) return
      try {
        const resposta = await fetch('/api/versao', { cache: 'no-store' })
        if (!resposta.ok) return
        const { versao } = (await resposta.json()) as { versao?: string }
        if (ativo && versao && versao !== versaoDestaPagina) setDesatualizada(true)
      } catch {
        // Sem rede ou servidor reiniciando no meio do deploy: confere de novo na próxima vez.
      }
    }
    const timer = window.setInterval(conferir, intervalo)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      ativo = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [])

  useEffect(() => {
    if (desatualizada && !dialogo.current?.open) dialogo.current?.showModal()
  }, [desatualizada])

  function depois() {
    adiadoAte.current = Date.now() + adiamento
    dialogo.current?.close()
    setDesatualizada(false)
  }

  return (
    <dialog ref={dialogo} className={styles.aviso} aria-labelledby="aviso-atualizacao-titulo" aria-describedby="aviso-atualizacao-texto" onCancel={depois}>
      <span className={styles.icone} aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7" /></svg>
      </span>
      <h2 id="aviso-atualizacao-titulo">Nova versão disponível</h2>
      <p id="aviso-atualizacao-texto">O sistema foi atualizado. Atualize a página para usar a versão nova. Se estiver preenchendo algo, salve antes.</p>
      <div className={styles.acoes}>
        <button type="button" className={styles.principal} onClick={() => window.location.reload()} autoFocus>Atualizar página</button>
        <button type="button" className={styles.secundario} onClick={depois}>Depois</button>
      </div>
    </dialog>
  )
}
