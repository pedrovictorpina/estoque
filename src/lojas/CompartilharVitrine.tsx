'use client'

import { useId, useRef, useState } from 'react'
import { useField } from '@payloadcms/ui'

import styles from './convite-cliente.module.css'
import apresentacao from './compartilhar-vitrine.module.css'

export default function CompartilharVitrine({ url, local, ativo }: { url: string | null; local: boolean; ativo: boolean }) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState('')
  const { value, setValue, disabled } = useField<boolean>({ path: 'vitrineAtiva' })
  const alterado = typeof value === 'boolean' && value !== ativo

  async function copiar() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setMensagem('Link copiado.')
    } catch {
      campo.current?.focus()
      campo.current?.select()
      setMensagem('Link selecionado. Use o comando de copiar do seu dispositivo.')
    }
  }

  async function compartilhar() {
    if (!url) return
    if (!navigator.share) {
      await copiar()
      return
    }
    try {
      await navigator.share({ title: 'Minha loja', url })
    } catch (erro) {
      if (erro instanceof Error && erro.name === 'AbortError') return
      await copiar()
    }
  }

  return (
    <section className={`${styles.convite} ${apresentacao.painel}`} aria-labelledby={`${id}-titulo`}>
      <div className={apresentacao.cabecalho}>
        <h2 id={`${id}-titulo`}>Minha loja</h2>
        <span className={apresentacao.situacao} data-ativo={ativo}>{ativo ? 'Loja ativa' : 'Loja inativa'}</span>
      </div>
      <label className={apresentacao.controle}>
        <input type="checkbox" role="switch" checked={value ?? ativo} disabled={disabled}
          onChange={(event) => setValue(event.target.checked)} />
        <span className={apresentacao.chave} aria-hidden="true"><span /></span>
        <span>Loja disponível para clientes</span>
      </label>
      {alterado && <p role="status">{value ? 'Ativação' : 'Desativação'} selecionada. Clique em Salvar para confirmar.</p>}
      {!ativo ? (
        <p>A loja está inativa. Após a publicação, o link ficará disponível para compartilhar.</p>
      ) : !url ? (
        <p>O endereço público da loja ainda precisa ser configurado.</p>
      ) : (
        <>
          <label htmlFor={id}>Link da loja</label>
          <input id={id} className={apresentacao.endereco} ref={campo} type="text" value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
          {local && <p>Este endereço funciona apenas neste computador. Para compartilhar com clientes, publique a loja em um endereço acessível.</p>}
          <div className={styles.actions}>
            <button className={styles.button} type="button" onClick={compartilhar}>Compartilhar</button>
            <button className={styles.button} type="button" onClick={copiar}>Copiar link</button>
            <a className={`${styles.button} ${apresentacao.link}`} href={url} target="_blank" rel="noopener">Abrir loja <span aria-hidden="true">↗</span></a>
          </div>
        </>
      )}
      <div role="status">{mensagem}</div>
    </section>
  )
}
