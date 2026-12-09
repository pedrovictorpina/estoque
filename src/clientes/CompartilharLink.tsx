'use client'

import { useId, useRef, useState } from 'react'

import styles from './clientes.module.css'

/** Link de acesso de um cliente, com compartilhar (no celular), copiar e abrir. */
export default function CompartilharLink({ titulo, descricao, url, local, mensagemDoCompartilhamento, aviso }: {
  titulo: string
  descricao: string
  url: string
  local: boolean
  mensagemDoCompartilhamento: string
  aviso?: string
}) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState('')

  async function copiar() {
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
    if (!navigator.share) return copiar()
    try {
      await navigator.share({ title: titulo, text: mensagemDoCompartilhamento, url })
    } catch (erro) {
      if (erro instanceof Error && erro.name === 'AbortError') return
      await copiar()
    }
  }

  return (
    <section className={styles.compartilhar} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className={styles.subtitulo}>{titulo}</h2>
      <p>{descricao}</p>
      {aviso && <p className={styles.alerta}>{aviso}</p>}
      <label htmlFor={id}>Link de acesso</label>
      <input id={id} ref={campo} className={styles.endereco} type="text" value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
      {local && <p className={styles.alerta}>Este endereço funciona apenas neste computador. Para o cliente acessar, publique o sistema em um endereço acessível pela internet.</p>}
      <div className={styles.acoes}>
        <button className={styles.primario} type="button" onClick={compartilhar}>Compartilhar</button>
        <button className={styles.secundario} type="button" onClick={copiar}>Copiar link</button>
        <a className={styles.secundario} href={url} target="_blank" rel="noopener">Abrir <span aria-hidden="true">↗</span></a>
      </div>
      <p role="status" className={styles.estado}>{mensagem}</p>
    </section>
  )
}
