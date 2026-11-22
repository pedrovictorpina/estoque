'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import styles from './seletor-personalizado.module.css'

export type OpcaoSeletor = { valor: string; rotulo: string; disabled?: boolean }

export default function SeletorPersonalizado({ id, name, rotulo, opcoes, valor, valorInicial, aoAlterar, disabled = false }: {
  id: string
  name?: string
  rotulo?: string
  opcoes: OpcaoSeletor[]
  valor?: string
  valorInicial?: string
  aoAlterar?: (valor: string) => void
  disabled?: boolean
}) {
  const [pronto, setPronto] = useState(false)
  const [interno, setInterno] = useState(valorInicial ?? opcoes[0]?.valor ?? '')
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)
  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const digitado = useRef('')
  const ultimoTeclado = useRef(0)
  const selecionado = valor ?? interno
  const indiceSelecionado = Math.max(0, opcoes.findIndex((opcao) => opcao.valor === selecionado))
  const listaId = `${id}-lista`

  useEffect(() => setPronto(true), [])
  useEffect(() => { if (valor === undefined && valorInicial !== undefined) setInterno(valorInicial) }, [valor, valorInicial])
  useEffect(() => { if (disabled) setAberto(false) }, [disabled])
  useEffect(() => {
    if (!aberto) return
    function fechar(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fechar)
    return () => document.removeEventListener('pointerdown', fechar)
  }, [aberto])
  useEffect(() => {
    if (aberto) document.getElementById(`${listaId}-opcao-${ativo}`)?.scrollIntoView({ block: 'nearest' })
  }, [aberto, ativo, listaId])

  function selecionar(indice: number) {
    const opcao = opcoes[indice]
    if (!opcao || opcao.disabled) return
    if (valor === undefined) setInterno(opcao.valor)
    aoAlterar?.(opcao.valor)
    setAberto(false)
    gatilho.current?.focus()
  }

  function proximo(inicio: number, direcao: number) {
    for (let n = 0; n < opcoes.length; n++) {
      const indice = (inicio + n * direcao + opcoes.length * 2) % opcoes.length
      if (!opcoes[indice].disabled) return indice
    }
    return inicio
  }

  function teclado(evento: KeyboardEvent<HTMLButtonElement>) {
    const { key } = evento
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      evento.preventDefault()
      const direcao = key === 'ArrowDown' ? 1 : -1
      setAtivo(proximo(aberto ? ativo + direcao : indiceSelecionado, direcao))
      setAberto(true)
    } else if (key === 'Home' || key === 'End') {
      evento.preventDefault()
      setAtivo(proximo(key === 'Home' ? 0 : opcoes.length - 1, key === 'Home' ? 1 : -1))
      setAberto(true)
    } else if (key === 'Enter' || key === ' ') {
      evento.preventDefault()
      if (aberto) selecionar(ativo)
      else { setAtivo(proximo(indiceSelecionado, 1)); setAberto(true) }
    } else if (key === 'Escape' && aberto) {
      evento.preventDefault()
      setAberto(false)
    } else if (key === 'Tab') {
      setAberto(false)
    } else if (key.length === 1 && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
      const agora = Date.now()
      digitado.current = (agora - ultimoTeclado.current > 700 ? '' : digitado.current) + key.toLocaleLowerCase('pt-BR')
      ultimoTeclado.current = agora
      const indice = opcoes.findIndex((opcao) => !opcao.disabled && opcao.rotulo.toLocaleLowerCase('pt-BR').startsWith(digitado.current))
      if (indice >= 0) { setAtivo(indice); setAberto(true) }
    }
  }

  if (!pronto) return (
    <select id={id} name={name} aria-label={rotulo} value={selecionado} disabled={disabled}
      onChange={(evento) => { if (valor === undefined) setInterno(evento.target.value); aoAlterar?.(evento.target.value) }}>
      {opcoes.map((opcao) => <option key={opcao.valor} value={opcao.valor} disabled={opcao.disabled}>{opcao.rotulo}</option>)}
    </select>
  )

  return (
    <div className={styles.seletor} ref={raiz}>
      {name && <input type="hidden" name={name} value={selecionado} disabled={disabled} />}
      <button id={id} ref={gatilho} className={styles.gatilho} type="button" role="combobox"
        aria-label={rotulo} aria-expanded={aberto} aria-controls={listaId} aria-haspopup="listbox"
        aria-activedescendant={aberto ? `${listaId}-opcao-${ativo}` : undefined}
        disabled={disabled} onKeyDown={teclado} onClick={() => { setAtivo(proximo(indiceSelecionado, 1)); setAberto(!aberto) }}>
        <span>{opcoes[indiceSelecionado]?.rotulo}</span><span className={styles.seta} aria-hidden="true" />
      </button>
      {aberto && <div className={styles.lista} role="listbox" id={listaId} aria-label={rotulo}>
        {opcoes.map((opcao, indice) => <div key={opcao.valor} id={`${listaId}-opcao-${indice}`} role="option"
          aria-selected={opcao.valor === selecionado} aria-disabled={opcao.disabled || undefined}
          className={styles.opcao} data-ativo={ativo === indice} data-selecionado={opcao.valor === selecionado}
          onPointerMove={(evento) => { if (evento.pointerType === 'mouse' && !opcao.disabled) setAtivo(indice) }}
          onClick={() => selecionar(indice)}>{opcao.rotulo}</div>)}
      </div>}
    </div>
  )
}
