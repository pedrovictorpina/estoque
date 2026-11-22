'use client'

import { useId, useRef, useState } from 'react'
import Esqueleto from '@/ui/Esqueleto'

import { dataDoConvite } from '@/convites/gestao'

import ConviteHistorico from './ConviteHistorico'
import styles from './convite-cliente.module.css'

type Convite = { id: number; url: string; expiresAt: string }

export default function ConviteCliente({ gerenciar = false }: { gerenciar?: boolean }) {
  const linkId = useId()
  const linkInput = useRef<HTMLInputElement>(null)
  const [convite, setConvite] = useState<Convite>()
  const [gerando, setGerando] = useState(false)
  const [status, setStatus] = useState('')
  const [erro, setErro] = useState('')

  async function gerarConvite() {
    setGerando(true)
    setStatus('')
    setErro('')

    try {
      const resposta = await fetch('/api/convites', { method: 'POST' })
      const dados = await resposta.json().catch(() => null)
      if (!resposta.ok || typeof dados?.id !== 'number' || typeof dados.url !== 'string' || typeof dados.expiresAt !== 'string') {
        setErro(typeof dados?.message === 'string' ? dados.message : 'Não foi possível gerar o convite.')
        return
      }

      setConvite({ id: dados.id, url: dados.url, expiresAt: dados.expiresAt })
      setStatus('Convite gerado. Copie o link para compartilhar com seu cliente.')
    } catch {
      setErro('Não foi possível gerar o convite. Tente novamente.')
    } finally {
      setGerando(false)
    }
  }

  async function copiarLink() {
    if (!convite) return

    try {
      await navigator.clipboard.writeText(convite.url)
      setStatus('Link copiado.')
    } catch {
      linkInput.current?.focus()
      linkInput.current?.select()
      setStatus('Link selecionado. Use o comando de copiar do seu dispositivo.')
    }
  }

  return (
    <div className={styles.convite}>
      <button type="button" className={styles.button} onClick={gerarConvite} disabled={gerando}>
        {gerando ? 'Gerando convite…' : convite ? 'Gerar outro convite' : 'Gerar convite'}
      </button>
      {gerando && <Esqueleto mensagem="Gerando convite…" />}

      {convite && (
        <div className={styles.linkBox}>
          <label htmlFor={linkId}>Link de cadastro</label>
          <p className={styles.expiry}>
            Uso único. Expira em {dataDoConvite.format(Date.parse(convite.expiresAt))}.
          </p>
          <div className={styles.actions}>
            <input id={linkId} ref={linkInput} type="text" value={convite.url} readOnly />
            <button type="button" className={styles.button} onClick={copiarLink}>Copiar link</button>
          </div>
        </div>
      )}

      <div role="status">{status}</div>
      <div role="alert">{erro}</div>
      {gerenciar && <ConviteHistorico
        novoConviteId={convite?.id}
        onIndisponivel={(id) => {
          if (convite?.id !== id) return
          setConvite(undefined)
          setStatus('')
        }}
      />}
    </div>
  )
}
