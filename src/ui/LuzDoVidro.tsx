'use client'

import { useEffect } from 'react'

const INCLINACAO_MAXIMA = 5 // graus

/** Move o reflexo dos vidros com [data-luz] até o ponteiro e inclina o cartão em 3D. Só em mouse e sem "reduzir movimento". */
export default function LuzDoVidro() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const inclinar = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let quadro = 0
    let atual: HTMLElement | null = null

    const soltar = () => {
      atual?.style.setProperty('--inclinar-x', '0deg')
      atual?.style.setProperty('--inclinar-y', '0deg')
      atual = null
    }
    const mover = (evento: PointerEvent) => {
      const alvo = (evento.target as Element | null)?.closest?.<HTMLElement>('[data-luz]') ?? null
      if (alvo !== atual) soltar()
      if (!alvo) return
      atual = alvo
      cancelAnimationFrame(quadro)
      quadro = requestAnimationFrame(() => {
        const { left, top, width, height } = alvo.getBoundingClientRect()
        const x = evento.clientX - left
        const y = evento.clientY - top
        alvo.style.setProperty('--luz-x', `${x}px`)
        alvo.style.setProperty('--luz-y', `${y}px`)
        if (!inclinar) return
        alvo.style.setProperty('--inclinar-x', `${((x / width) - .5) * 2 * INCLINACAO_MAXIMA}deg`)
        alvo.style.setProperty('--inclinar-y', `${(.5 - (y / height)) * 2 * INCLINACAO_MAXIMA}deg`)
      })
    }
    document.addEventListener('pointermove', mover, { passive: true })
    document.documentElement.addEventListener('pointerleave', soltar)
    return () => {
      document.removeEventListener('pointermove', mover)
      document.documentElement.removeEventListener('pointerleave', soltar)
      cancelAnimationFrame(quadro)
    }
  }, [])
  return null
}
