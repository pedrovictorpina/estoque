'use client'

import { FieldError, useDocumentInfo, useField } from '@payloadcms/ui'
import type { UploadFieldClientProps } from 'payload'
import Esqueleto from '@/ui/Esqueleto'
import { useEffect, useId, useRef, useState } from 'react'

import { carregarLogotipo, idDoLogotipo, tiposDeLogotipo } from './logotipo'
import styles from './marca-admin.module.css'

export default function CampoImagemDeFundo({ path, readOnly }: UploadFieldClientProps) {
  const { id } = useDocumentInfo()
  const { value, setValue, disabled, errorMessage, showError } = useField<number | null>({ path })
  const arquivoInput = useRef<HTMLInputElement>(null)
  const legenda = useId()
  const fotoId = idDoLogotipo(value)
  const [previa, setPrevia] = useState<{ id: number; url: string }>()
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const somenteLeitura = disabled || readOnly || enviando

  useEffect(() => {
    if (!fotoId) return
    const controller = new AbortController()
    let url: string | undefined
    carregarLogotipo(fotoId, controller.signal).then((arquivo) => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(arquivo)
      setPrevia({ id: fotoId, url })
    }).catch(() => {})
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [fotoId])

  async function enviar(arquivo: File) {
    if (!id || somenteLeitura) return
    setErro('')
    if (!tiposDeLogotipo.includes(arquivo.type) || arquivo.size > 5 * 1024 * 1024) {
      setErro('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.')
      return
    }
    setEnviando(true)
    try {
      const dados = new FormData()
      dados.append('_payload', JSON.stringify({ alt: 'Imagem de fundo da loja', tenant: Number(id) }))
      dados.append('file', arquivo)
      const resposta = await fetch('/api/fotos-produtos', { method: 'POST', body: dados, redirect: 'error' })
      const novoId = idDoLogotipo(resposta.ok ? (await resposta.json())?.doc : null)
      if (!novoId) throw new Error('Falha ao enviar.')
      setValue(novoId)
    } catch {
      setErro('Não foi possível enviar a imagem de fundo. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className={styles.logo} aria-labelledby={legenda}>
      <h3 id={legenda}>Imagem de fundo</h3>
      <FieldError message={errorMessage} path={path} showError={showError} />
      {previa && previa.id === fotoId && (
        // A URL pertence a um arquivo carregado pelo navegador com a sessão do painel.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previa.url} className={`${styles.previa} ${styles.previaFundo}`} alt="" />
      )}
      <p>
        {id
          ? 'Aparece no topo da vitrine, tingida com a cor da loja. Prefira uma foto horizontal, em JPG, PNG ou WebP de até 5 MB.'
          : 'Salve a loja antes de enviar a imagem de fundo.'}
      </p>
      {id && (
        <div className={styles.acoes}>
          <input
            type="file" hidden ref={arquivoInput} accept={tiposDeLogotipo.join(',')}
            onChange={(event) => {
              const arquivo = event.target.files?.[0]
              event.target.value = ''
              if (arquivo) void enviar(arquivo)
            }}
          />
          <button type="button" className={styles.botao} disabled={somenteLeitura} onClick={() => arquivoInput.current?.click()}>
            {enviando ? 'Enviando…' : fotoId ? 'Trocar imagem de fundo' : 'Enviar imagem de fundo'}
          </button>
          {fotoId && (
            <button type="button" className={styles.botao} disabled={somenteLeitura} onClick={() => setValue(null)}>
              Remover imagem de fundo
            </button>
          )}
        </div>
      )}
      {enviando && <Esqueleto mensagem="Enviando imagem de fundo…" />}
      {erro && <p role="alert" className={styles.erro}>{erro}</p>}
    </section>
  )
}
