'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './imagem-com-esqueleto.module.css'

/** Imagem com esqueleto só visual; `prioridade` para a imagem principal da tela (LCP). */
export default function ImagemComEsqueleto({ src, alt, width, height, srcSet, sizes, prioridade = false }: {
  src: string
  alt: string
  width?: number
  height?: number
  srcSet?: string
  sizes?: string
  prioridade?: boolean
}) {
  const [carregando, setCarregando] = useState(true)
  const imagem = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setCarregando(!imagem.current?.complete)
  }, [src])

  return (
    <div className={`${styles.moldura} ${carregando ? styles.carregando : ''}`}>
      <img ref={imagem} className="vitrine__foto" src={src} srcSet={srcSet} sizes={sizes} alt={alt} width={width} height={height}
        loading={prioridade ? 'eager' : 'lazy'} fetchPriority={prioridade ? 'high' : undefined} decoding="async"
        onLoad={() => setCarregando(false)} onError={() => setCarregando(false)} />
    </div>
  )
}
