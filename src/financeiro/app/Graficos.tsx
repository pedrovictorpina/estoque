'use client'

import Link from 'next/link'
import { useState, type CSSProperties, type ReactNode } from 'react'

import { formatarPreco } from '../../lojas/moeda'
import styles from './graficos.module.css'

export type PontoDoMes = { mes: string; curto: string; rotulo: string; href: string }

// Escrito à mão: o formato "compact" do Intl muda entre o Node e o navegador e quebra a hidratação.
function emReais(centavos: number) {
  const reais = Math.abs(centavos) / 100
  const [valor, sufixo] = reais >= 1e6 ? [reais / 1e6, ' mi'] : reais >= 1e3 ? [reais / 1e3, ' mil'] : [reais, '']
  return `${centavos < 0 ? '−' : ''}R$ ${String(Math.round(valor * 10) / 10).replace('.', ',')}${sufixo}`
}
const comSinal = (centavos: number) => `${centavos < 0 ? '−' : '+'} ${formatarPreco(Math.abs(centavos))}`

/** Teto "redondo" para a escala: 1, 2 ou 5 vezes uma potência de dez. */
function tetoDaEscala(valor: number) {
  if (valor <= 0) return 1
  const potencia = 10 ** Math.floor(Math.log10(valor))
  return ([1, 2, 5, 10].find((passo) => passo * potencia >= valor) ?? 10) * potencia
}

function Legenda({ itens }: { itens: { serie: string; nome: string }[] }) {
  return (
    <ul className={styles.legenda} role="list">
      {itens.map(({ serie, nome }) => <li key={serie}><span className={styles.marca} data-serie={serie} aria-hidden="true" />{nome}</li>)}
    </ul>
  )
}

/** Coluna com área de toque inteira: passar o mouse, focar ou tocar mostra a dica. */
function Coluna({ ponto, ativo, aoAtivar, descricao, dica, children }: {
  ponto: PontoDoMes
  ativo: boolean
  aoAtivar: (mes: string | null) => void
  descricao: string
  dica: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={styles.coluna} data-ativa={ativo || undefined} onMouseEnter={() => aoAtivar(ponto.mes)} onMouseLeave={() => aoAtivar(null)}>
      <button type="button" className={styles.alvo} aria-label={descricao} aria-expanded={ativo}
        onFocus={() => aoAtivar(ponto.mes)} onBlur={() => aoAtivar(null)} onClick={() => aoAtivar(ponto.mes)} />
      {children}
      <span className={styles.rotulo} aria-hidden="true">{ponto.curto}</span>
      {ativo && (
        <div className={styles.dica} role="status">
          <strong>{ponto.rotulo}</strong>
          {dica}
          <Link href={ponto.href} onMouseDown={(e) => e.preventDefault()}>Abrir o mês</Link>
        </div>
      )}
    </div>
  )
}

function Grade({ teto, minimo = 0 }: { teto: number; minimo?: number }) {
  const marcas = minimo < 0 ? [teto, 0, minimo] : [teto, teto / 2, 0]
  return (
    <div className={styles.grade} aria-hidden="true">
      {marcas.map((valor) => (
        <span key={valor} style={{ bottom: `${(valor - minimo) / (teto - minimo) * 100}%` }} data-zero={valor === 0 || undefined} data-valor={emReais(valor)} />
      ))}
    </div>
  )
}

/** Barras agrupadas de entradas e saídas por mês. */
export function GraficoFluxo({ meses, atual }: { meses: (PontoDoMes & { entradas: number; saidas: number })[]; atual: string }) {
  const [ativo, setAtivo] = useState<string | null>(null)
  const teto = tetoDaEscala(Math.max(...meses.flatMap(({ entradas, saidas }) => [entradas, saidas])))
  return (
    <figure className={styles.grafico}>
      <figcaption className={styles.cabecalho}>
        <h2>Entradas e saídas</h2>
        <Legenda itens={[{ serie: 'entradas', nome: 'Entradas' }, { serie: 'saidas', nome: 'Saídas' }]} />
      </figcaption>
      <div className={styles.area}>
        <Grade teto={teto} />
        <div className={styles.colunas}>
          {meses.map((ponto) => (
            <Coluna key={ponto.mes} ponto={ponto} ativo={ativo === ponto.mes} aoAtivar={setAtivo}
              descricao={`${ponto.rotulo}: entradas ${formatarPreco(ponto.entradas)}, saídas ${formatarPreco(ponto.saidas)}`}
              dica={<>
                <span><i className={styles.marca} data-serie="entradas" />Entradas {formatarPreco(ponto.entradas)}</span>
                <span><i className={styles.marca} data-serie="saidas" />Saídas {formatarPreco(ponto.saidas)}</span>
                <span>Resultado {comSinal(ponto.entradas - ponto.saidas)}</span>
              </>}>
              <span className={styles.barras} data-atual={ponto.mes === atual || undefined} aria-hidden="true">
                <span data-serie="entradas" style={{ height: `${ponto.entradas / teto * 100}%` }} />
                <span data-serie="saidas" style={{ height: `${ponto.saidas / teto * 100}%` }} />
              </span>
            </Coluna>
          ))}
        </div>
      </div>
    </figure>
  )
}

/** Linha do resultado acumulado (entradas menos saídas) mês a mês. */
export function GraficoSaldo({ pontos }: { pontos: (PontoDoMes & { valor: number })[] }) {
  const [ativo, setAtivo] = useState<string | null>(null)
  const valores = pontos.map(({ valor }) => valor)
  const teto = tetoDaEscala(Math.max(0, ...valores))
  const minimo = Math.min(0, ...valores) < 0 ? -tetoDaEscala(-Math.min(...valores)) : 0
  const x = (i: number) => (i + 0.5) / pontos.length * 100
  const y = (valor: number) => (teto - valor) / (teto - minimo) * 100
  const linha = pontos.map(({ valor }, i) => `${x(i)},${y(valor)}`).join(' ')
  const ultimo = pontos.at(-1)
  return (
    <figure className={styles.grafico}>
      <figcaption className={styles.cabecalho}>
        <h2>Resultado acumulado</h2>
        {ultimo && <p>{comSinal(ultimo.valor)} até {ultimo.rotulo.toLowerCase()}</p>}
      </figcaption>
      <div className={styles.area}>
        <Grade teto={teto} minimo={minimo} />
        <svg className={styles.linha} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`${x(0)},${y(0)} ${linha} ${x(pontos.length - 1)},${y(0)}`} />
          <polyline points={linha} />
        </svg>
        <div className={styles.colunas}>
          {pontos.map((ponto, i) => (
            <Coluna key={ponto.mes} ponto={ponto} ativo={ativo === ponto.mes} aoAtivar={setAtivo}
              descricao={`${ponto.rotulo}: acumulado ${comSinal(ponto.valor)}`}
              dica={<span>Acumulado {comSinal(ponto.valor)}</span>}>
              <span className={styles.ponto} style={{ '--y': y(ponto.valor) } as CSSProperties} data-ultimo={i === pontos.length - 1 || undefined} aria-hidden="true" />
            </Coluna>
          ))}
        </div>
      </div>
    </figure>
  )
}

/** Barra única dividida pelas maiores saídas do mês, com a legenda trazendo os valores. */
export function GraficoGastos({ itens, mes }: { itens: { nome: string; valor: number }[]; mes: string }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const total = itens.reduce((soma, { valor }) => soma + valor, 0)
  const serie = (i: number, nome: string) => (nome === 'Outros' ? 'outros' : `c${i + 1}`)
  const porcentagem = (valor: number) => `${Math.round(valor / total * 100)}%`
  return (
    <figure className={styles.grafico}>
      <figcaption className={styles.cabecalho}>
        <h2>Para onde vai o dinheiro</h2>
        <p>Saídas de {mes}</p>
      </figcaption>
      {!total ? <p className={styles.vazio}>Nenhuma saída neste mês.</p> : (
        <>
          <div className={styles.segmentos} aria-hidden="true">
            {itens.map(({ nome, valor }, i) => (
              <span key={nome} data-serie={serie(i, nome)} data-ativo={ativo === i || undefined} style={{ flexGrow: valor }}
                onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)} />
            ))}
          </div>
          <ul className={styles.itensDosGastos} role="list">
            {itens.map(({ nome, valor }, i) => (
              <li key={nome} data-ativo={ativo === i || undefined} onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)}>
                <span className={styles.marca} data-serie={serie(i, nome)} aria-hidden="true" />
                <span className={styles.nomeDoGasto}>{nome}</span>
                <span className={styles.porcento}>{porcentagem(valor)}</span>
                <strong>{formatarPreco(valor)}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </figure>
  )
}
