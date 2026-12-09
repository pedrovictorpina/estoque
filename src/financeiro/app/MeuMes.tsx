'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { centavosDoPrecoColado, formatarPreco } from '../../lojas/moeda'
import { preverFaturas, type Parcela } from './planejamento'
import styles from './aplicativo.module.css'

export function lerValor(texto: string) {
  const limpo = texto.trim()
  const negativo = limpo.startsWith('-')
  const numero = centavosDoPrecoColado(negativo ? limpo.slice(1).trim() : limpo)
  return numero == null || numero > 999_999_999 ? null : numero * (negativo ? -1 : 1)
}

function useEstadoDoMes() {
  const [saldo, setSaldo] = useState('')
  const [parcelas, setParcelas] = useState<Parcela[]>([])
  return { saldo, setSaldo, parcelas, setParcelas }
}

const EstadoDoMes = createContext<ReturnType<typeof useEstadoDoMes> | null>(null)
export function EstadoMeuMes({ children }: { children: ReactNode }) {
  const estado = useEstadoDoMes()
  return <EstadoDoMes.Provider value={estado}>{children}</EstadoDoMes.Provider>
}

export function useMeuMes() {
  const estado = useContext(EstadoDoMes)
  if (!estado) throw new Error('O planejamento precisa de EstadoMeuMes.')
  return estado
}

export function AtalhoDoMes({ id, foco, className, children }: { id: string; foco?: string; className: string; children: ReactNode }) {
  return <button type="button" className={className} aria-controls={id} onClick={() => {
    const parte = document.getElementById(id)
    if (parte instanceof HTMLDetailsElement) parte.open = true
    const alvo = (foco && document.getElementById(foco)) || parte?.querySelector('summary') || parte
    if (alvo instanceof HTMLElement) alvo.focus({ preventScroll: true })
    parte?.scrollIntoView({ block: 'start' })
  }}>{children}</button>
}

export function CartoesDoMes({ mes, atual, planejamento, aPagar, quantidade, mostraContas, resultado }: {
  mes: string; atual: boolean; planejamento: boolean; aPagar: number; quantidade: number; mostraContas: boolean; resultado: number
}) {
  const { saldo, parcelas } = useMeuMes()
  const valor = atual && planejamento ? lerValor(saldo) : null
  const fatura = planejamento ? preverFaturas(parcelas, mes)[0] : undefined
  const frente = atual && planejamento
    ? <><span>Saldo disponível</span><strong>{valor == null ? 'Informar saldo' : formatarPreco(valor)}</strong><small>{valor == null ? 'Digite o valor para simular o mês' : 'Saldo informado por você'}</small></>
    : <><span>Resultado previsto do mês</span><strong>{formatarPreco(resultado)}</strong><small>Entradas menos saídas</small></>
  return <section className={styles.carteira} aria-label="Resumo do Meu Mês">
    {planejamento && <AtalhoDoMes id="meu-mes-faturas" className={styles.faixaFatura}>
      <span>Próxima fatura <small>(simulação)</small></span><strong>{fatura ? formatarPreco(fatura.total) : 'Não simulada'}</strong>
    </AtalhoDoMes>}
    {mostraContas ? <AtalhoDoMes id="proximas-contas" className={styles.faixaContas}>
      <span>Contas a pagar</span><strong>{formatarPreco(aPagar)}</strong>
    </AtalhoDoMes> : <div className={styles.faixaContas}><span>Contas a pagar</span><strong>{formatarPreco(aPagar)}</strong></div>}
    {atual && planejamento ? <AtalhoDoMes id="meu-mes-previsao" foco="meu-mes-saldo" className={styles.faixaSaldo}>{frente}</AtalhoDoMes>
      : <div className={styles.faixaSaldo}>{frente}</div>}
    <p className={styles.somenteLeitor}>{quantidade} contas a pagar no mês selecionado.</p>
  </section>
}
