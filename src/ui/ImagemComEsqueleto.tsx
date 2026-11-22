'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './imagem-com-esqueleto.module.css'

export default function ImagemComEsqueleto({ src, alt, width, height }: {
  src: string
  alt: string
  width?: number
  height?: number
}) {
  const [carregando, setCarregando] = useState(true)
  const imagem = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setCarregando(!imagem.current?.complete)
  }, [src])

  return (
    <div className={`${styles.moldura} ${carregando ? styles.carregando : ''}`}>
      <img ref={imagem} className="vitrine__foto" src={src} alt={alt} width={width} height={height}
        loading="lazy" decoding="async" onLoad={() => setCarregando(false)} onError={() => setCarregando(false)} />
      {carregando && <span className={styles.oculto} role="status">Carregando imagem…</span>}
    </div>
  )
}
