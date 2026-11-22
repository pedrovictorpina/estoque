'use client'

import { FieldError, useDocumentInfo, useField } from '@payloadcms/ui'
import type { UploadFieldClientProps } from 'payload'
import Esqueleto from '@/ui/Esqueleto'
import { useEffect, useId, useRef, useState } from 'react'

import RecorteLogotipo from './RecorteLogotipo'
import { carregarLogotipo, idDoLogotipo, tiposDeLogotipo } from './logotipo'
import styles from './marca-admin.module.css'

export default function CampoLogo({ path, readOnly }: UploadFieldClientProps) {
  const { id } = useDocumentInfo()
  const { value, setValue, disabled, errorMessage, showError } = useField<number | null>({ path })
  const arquivoInput = useRef<HTMLInputElement>(null)
  const botaoEnviar = useRef<HTMLButtonElement>(null)
  const legenda = useId()
  const fotoId = idDoLogotipo(value)
  const [previa, setPrevia] = useState<{ id: number; url: string }>()
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [abrindo, setAbrindo] = useState(false)
  const [recorte, setRecorte] = useState<{ imagem: ImageBitmap; nome: string }>()
  const leitura = useRef<AbortController | null>(null)
  const somenteLeitura = disabled || readOnly || enviando

  useEffect(() => () => leitura.current?.abort(), [])
  useEffect(() => () => recorte?.imagem.close(), [recorte])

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
    if (!id || somenteLeitura) return false
    setErro('')
    setEnviando(true)
    try {
      const dados = new FormData()
      dados.append('_payload', JSON.stringify({ alt: 'Logotipo da loja', tenant: Number(id) }))
      dados.append('file', arquivo)
      const resposta = await fetch('/api/fotos-produtos', { method: 'POST', body: dados, redirect: 'error' })
      const resultado = resposta.ok ? await resposta.json() : null
      const novoId = idDoLogotipo(resultado?.doc)
      if (!novoId) throw new Error('Falha ao enviar.')
      setValue(novoId)
      return true
    } catch {
      setErro('Não foi possível enviar o logotipo. Tente novamente.')
      return false
    } finally {
      setEnviando(false)
    }
  }

  async function selecionar(arquivo: File) {
    if (!id || somenteLeitura || abrindo) return
    setErro('')
    if (!tiposDeLogotipo.includes(arquivo.type) || arquivo.size > 5 * 1024 * 1024) {
      setErro('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.')
      return
    }

    const controller = new AbortController()
    leitura.current?.abort()
    leitura.current = controller
    setAbrindo(true)
    try {
      const imagem = await createImageBitmap(arquivo)
      if (controller.signal.aborted) {
        imagem.close()
        return
      }
      if (!imagem.width || !imagem.height) {
        imagem.close()
        throw new Error('Imagem vazia.')
      }
      if (imagem.width === imagem.height) {
        imagem.close()
        await enviar(arquivo)
      } else {
        setRecorte({ imagem, nome: arquivo.name })
      }
    } catch {
      if (!controller.signal.aborted) setErro('Não foi possível abrir a imagem. Tente outro arquivo.')
    } finally {
      if (leitura.current === controller) {
        leitura.current = null
        if (!controller.signal.aborted) setAbrindo(false)
      }
    }
  }

  function fecharRecorte() {
    setRecorte(undefined)
    requestAnimationFrame(() => botaoEnviar.current?.focus())
  }

  return (
    <section className={styles.logo} aria-labelledby={legenda}>
      <h3 id={legenda}>Logotipo da loja</h3>
      <FieldError message={errorMessage} path={path} showError={showError} />
      {previa && previa.id === fotoId && (
        // A URL pertence a um arquivo carregado pelo navegador com a sessão do painel.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previa.url} className={styles.previa} alt="" width={92} height={92} />
      )}
      <p>{id ? 'Envie uma imagem JPG, PNG ou WebP de até 5 MB. Se ela não for quadrada, ajuste o recorte.' : 'Salve a loja antes de enviar o logotipo.'}</p>
      {id && !recorte && (
        <div className={styles.acoes}>
          <input
            type="file" hidden ref={arquivoInput} accept={tiposDeLogotipo.join(',')}
            onChange={(event) => {
              const arquivo = event.target.files?.[0]
              event.target.value = ''
              if (arquivo) void selecionar(arquivo)
            }}
          />
          <button type="button" ref={botaoEnviar} className={styles.botao} disabled={somenteLeitura || abrindo} onClick={() => arquivoInput.current?.click()}>
            {enviando ? 'Enviando…' : abrindo ? 'Abrindo imagem…' : fotoId ? 'Trocar logotipo' : 'Enviar logotipo'}
          </button>
          {fotoId && (
            <button type="button" className={styles.botao} disabled={somenteLeitura || abrindo} onClick={() => setValue(null)}>
              Remover logotipo
            </button>
          )}
        </div>
      )}
      {recorte && (
        <RecorteLogotipo imagem={recorte.imagem} nome={recorte.nome} enviando={enviando}
          onCancelar={() => { setErro(''); fecharRecorte() }}
          onConfirmar={async (arquivo) => {
            const recebido = await enviar(arquivo)
            if (recebido) fecharRecorte()
            return recebido
          }} />
      )}
      {(abrindo || enviando) && <Esqueleto mensagem={enviando ? 'Enviando logotipo…' : 'Abrindo imagem…'} />}
      {erro && <p role="alert" className={styles.erro}>{erro}</p>}
    </section>
  )
}
