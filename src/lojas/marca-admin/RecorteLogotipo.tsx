'use client'

import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import Esqueleto from '@/ui/Esqueleto'

import marca from './marca-admin.module.css'
import styles from './recorte-logotipo.module.css'
import { limitarRecorte, type Quadrado } from './recorte-logotipo'

export default function RecorteLogotipo({ imagem, nome, enviando, onCancelar, onConfirmar }: {
  imagem: ImageBitmap
  nome: string
  enviando: boolean
  onCancelar: () => void
  onConfirmar: (arquivo: File) => Promise<boolean>
}) {
  const { width: largura, height: altura } = imagem
  const ladoMaximo = Math.min(largura, altura)
  const [quadrado, setQuadrado] = useState<Quadrado>(() => limitarRecorte(largura, altura, {
    x: (largura - ladoMaximo) / 2,
    y: (altura - ladoMaximo) / 2,
    lado: ladoMaximo,
  }))
  const [preparando, setPreparando] = useState(false)
  const [erro, setErro] = useState('')
  const ocupado = enviando || preparando
  const dialogo = useRef<HTMLDialogElement>(null)
  const titulo = useId()
  const legenda = useRef<HTMLHeadingElement>(null)
  const quadro = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const arraste = useRef<{ id: number; x: number; y: number; inicial: Quadrado } | null>(null)
  const escala = Math.min(1, 640 / largura, 400 / altura)

  useEffect(() => {
    const elemento = dialogo.current
    elemento?.showModal()
    legenda.current?.focus()
    return () => elemento?.close()
  }, [])

  useEffect(() => {
    const previa = canvas.current
    if (previa) previa.getContext('2d')?.drawImage(imagem, 0, 0, previa.width, previa.height)
  }, [imagem])

  function arrastar(event: PointerEvent<HTMLDivElement>) {
    const inicio = arraste.current
    const caixa = quadro.current?.getBoundingClientRect()
    if (!inicio || inicio.id !== event.pointerId || !caixa?.width || !caixa.height) return

    const { lado, x, y } = inicio.inicial
    setQuadrado(limitarRecorte(largura, altura, {
      lado,
      x: x + (event.clientX - inicio.x) * largura / caixa.width,
      y: y + (event.clientY - inicio.y) * altura / caixa.height,
    }))
  }

  function alterarTamanho(lado: number) {
    setQuadrado(({ x, y, lado: anterior }) => limitarRecorte(largura, altura, {
      lado,
      x: x + (anterior - lado) / 2,
      y: y + (anterior - lado) / 2,
    }))
  }

  async function confirmar() {
    if (ocupado) return
    setErro('')
    setPreparando(true)
    try {
      const resultado = document.createElement('canvas')
      const { x, y, lado } = quadrado
      const tamanho = Math.min(lado, 1024)
      resultado.width = tamanho
      resultado.height = tamanho
      const contexto = resultado.getContext('2d')
      if (!contexto) throw new Error()
      contexto.drawImage(imagem, x, y, lado, lado, 0, 0, tamanho, tamanho)
      const foto = await new Promise<Blob | null>((resolver) => resultado.toBlob(resolver, 'image/png'))
      if (!foto || foto.size > 5 * 1024 * 1024) throw new Error()
      const nomeBase = nome.replace(/\.[^.]+$/, '') || 'logotipo'
      const enviado = await onConfirmar(new File([foto], `${nomeBase}-recorte.png`, { type: 'image/png' }))
      if (!enviado) setErro('Não foi possível enviar a imagem. Tente novamente.')
    } catch {
      setErro('Não foi possível preparar o recorte. Tente novamente.')
    } finally {
      setPreparando(false)
    }
  }

  return (
    <dialog ref={dialogo} className={styles.editor} aria-labelledby={titulo} aria-busy={ocupado}
      onCancel={(event) => { event.preventDefault(); if (!ocupado) onCancelar() }}>
      <h4 id={titulo} ref={legenda} tabIndex={-1}>Recortar logotipo</h4>
      <p>Arraste o quadrado sobre a imagem ou use os controles para escolher a área.</p>
      <div ref={quadro} className={styles.quadro} aria-hidden="true"
        style={{ aspectRatio: `${largura} / ${altura}`, maxInlineSize: Math.min(640, 400 * largura / altura) }}>
        <canvas ref={canvas} width={Math.max(1, Math.round(largura * escala))}
          height={Math.max(1, Math.round(altura * escala))} />
        <div className={styles.selecao} data-ocupado={ocupado} style={{
          left: `${quadrado.x / largura * 100}%`,
          top: `${quadrado.y / altura * 100}%`,
          width: `${quadrado.lado / largura * 100}%`,
          height: `${quadrado.lado / altura * 100}%`,
        }}
          onPointerDown={(event) => {
            if (ocupado || arraste.current || event.button !== 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            arraste.current = { id: event.pointerId, x: event.clientX, y: event.clientY, inicial: quadrado }
          }}
          onPointerMove={arrastar}
          onLostPointerCapture={(event) => {
            if (arraste.current?.id === event.pointerId) arraste.current = null
          }} />
      </div>
      <div className={styles.controles}>
        <label>Tamanho do quadrado
          <input type="range" min={1} max={ladoMaximo} value={quadrado.lado} disabled={ocupado || ladoMaximo === 1}
            onChange={(event) => alterarTamanho(event.currentTarget.valueAsNumber)} />
        </label>
        <label>Posição horizontal
          <input type="range" min={0} max={largura - quadrado.lado} value={quadrado.x} disabled={ocupado || largura === quadrado.lado}
            onChange={(event) => setQuadrado({ ...quadrado, x: event.currentTarget.valueAsNumber })} />
        </label>
        <label>Posição vertical
          <input type="range" min={0} max={altura - quadrado.lado} value={quadrado.y} disabled={ocupado || altura === quadrado.lado}
            onChange={(event) => setQuadrado({ ...quadrado, y: event.currentTarget.valueAsNumber })} />
        </label>
      </div>
      {erro && <p role="alert" className={marca.erro}>{erro}</p>}
      {preparando && !enviando && <Esqueleto mensagem="Preparando recorte…" />}
      <div className={marca.acoes}>
        <button type="button" className={marca.botao} disabled={ocupado} onClick={confirmar}>
          {enviando ? 'Enviando…' : preparando ? 'Preparando…' : 'Usar recorte'}
        </button>
        <button type="button" className={marca.botao} disabled={ocupado} onClick={onCancelar}>Cancelar recorte</button>
      </div>
    </dialog>
  )
}
