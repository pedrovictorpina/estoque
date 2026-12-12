import Link from 'next/link'
import type { PayloadRequest } from 'payload'

import { hojeEmBrasilia } from '../../acessos/datas'
import { formatarPreco } from '../../lojas/moeda'
import type { Casal } from '../casal-comum'
import { DonoDoLancamento } from './Casal'
import { curtoDoMes, dataCurta, enderecoDoApp, meioDoMes, NavegacaoDoMes, nomeDoMes, Topo } from './Comuns'
import { dadosDoPeriodo, situacaoDoLancamento, somarMeses } from './dados'
import styles from './planilha.module.css'

export const periodosDaPlanilha = [1, 3, 6, 12] as const
const rotuloDoPeriodo: Record<number, string> = { 1: '1 mês', 3: '3 meses', 6: '6 meses', 12: '1 ano' }
const rotuloDaSituacao = { pago: 'Pago', aberto: 'Em aberto', atrasado: 'Atrasado' }
const moeda = (centavos: number) => `${centavos < 0 ? '−' : ''}${formatarPreco(Math.abs(centavos))}`

/** Aba Planilha: totais por mês e todos os lançamentos de um período maior, em tabela. */
export async function Planilha({ req, loja, empresa, mes, periodo, base, casal }: {
  req: PayloadRequest
  loja: number
  empresa: string
  mes: string
  periodo: number
  base: string
  casal: Casal | null
}) {
  const hoje = hojeEmBrasilia()
  const meses = await dadosDoPeriodo(req, loja, mes, periodo)
  const link = (novoMes: string, novoPeriodo = periodo) => enderecoDoApp(base, { aba: 'planilha', mes: novoMes, periodo: String(novoPeriodo) })
  const fim = somarMeses(mes, periodo - 1)
  const intervalo = periodo === 1 ? nomeDoMes.format(meioDoMes(mes)) : `${curtoDoMes(mes)} ${mes.slice(0, 4)} – ${curtoDoMes(fim)} ${fim.slice(0, 4)}`
  let acumulado = 0
  const linhas = meses.map((item) => ({ ...item, resultado: item.entradas - item.saidas, acumulado: (acumulado += item.entradas - item.saidas) }))
  const total = linhas.reduce((soma, l) => ({
    entradas: soma.entradas + l.entradas, saidas: soma.saidas + l.saidas,
    abertoReceber: soma.abertoReceber + l.abertoReceber, abertoPagar: soma.abertoPagar + l.abertoPagar,
  }), { entradas: 0, saidas: 0, abertoReceber: 0, abertoPagar: 0 })
  const quantidade = linhas.reduce((soma, l) => soma + l.lancamentos.length, 0)

  return (
    <>
      <Topo titulo="Planilha" empresa={empresa} />
      <div className={styles.controles}>
        <NavegacaoDoMes mes={mes} atual={hoje.slice(0, 7)} link={(novo) => link(novo)} rotulo={intervalo} />
        <nav className={styles.periodos} aria-label="Período">
          {periodosDaPlanilha.map((opcao) => (
            <Link key={opcao} href={link(mes, opcao)} aria-current={opcao === periodo ? 'page' : undefined}>{rotuloDoPeriodo[opcao]}</Link>
          ))}
        </nav>
      </div>

      <section className={styles.bloco} aria-labelledby="totais-por-mes">
        <h2 id="totais-por-mes">Totais por mês</h2>
        <div className={styles.rolagem} tabIndex={0} role="region" aria-labelledby="totais-por-mes">
          <table className={styles.tabela} data-totais>
            <thead>
              <tr><th scope="col">Mês</th><th scope="col">Entradas</th><th scope="col">Saídas</th><th scope="col">Resultado</th><th scope="col">Acumulado</th><th scope="col">Falta receber</th><th scope="col">Falta pagar</th></tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.mes}>
                  <th scope="row"><Link href={enderecoDoApp(base, { mes: l.mes })}>{nomeDoMes.format(meioDoMes(l.mes))}</Link></th>
                  <td data-rotulo="Entradas">{formatarPreco(l.entradas)}</td>
                  <td data-rotulo="Saídas">{formatarPreco(l.saidas)}</td>
                  <td data-rotulo="Resultado" data-destaque data-sinal={l.resultado < 0 ? 'negativo' : undefined}>{moeda(l.resultado)}</td>
                  <td data-rotulo="Acumulado" data-sinal={l.acumulado < 0 ? 'negativo' : undefined}>{moeda(l.acumulado)}</td>
                  <td data-rotulo="Falta receber">{formatarPreco(l.abertoReceber)}</td>
                  <td data-rotulo="Falta pagar">{formatarPreco(l.abertoPagar)}</td>
                </tr>
              ))}
            </tbody>
            {periodo > 1 && (
              <tfoot>
                <tr>
                  <th scope="row">Total do período</th>
                  <td data-rotulo="Entradas">{formatarPreco(total.entradas)}</td>
                  <td data-rotulo="Saídas">{formatarPreco(total.saidas)}</td>
                  <td data-rotulo="Resultado" data-destaque data-sinal={total.entradas - total.saidas < 0 ? 'negativo' : undefined}>{moeda(total.entradas - total.saidas)}</td>
                  <td data-vazio />
                  <td data-rotulo="Falta receber">{formatarPreco(total.abertoReceber)}</td>
                  <td data-rotulo="Falta pagar">{formatarPreco(total.abertoPagar)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      <section className={styles.bloco} aria-labelledby="todos-os-lancamentos">
        <h2 id="todos-os-lancamentos">Lançamentos <small>{quantidade}</small></h2>
        {!quantidade ? <p className={styles.vazio}>Nenhum lançamento neste período.</p> : (
          <div className={styles.rolagem} tabIndex={0} role="region" aria-labelledby="todos-os-lancamentos">
            <table className={styles.tabela} data-detalhada>
              <thead>
                <tr><th scope="col">Vencimento</th><th scope="col">Descrição</th><th scope="col">Tipo</th><th scope="col">Valor</th><th scope="col">Situação</th><th scope="col">Baixa</th></tr>
              </thead>
              {linhas.filter((l) => l.lancamentos.length).map((l) => (
                <tbody key={l.mes}>
                  <tr className={styles.grupo}>
                    <th scope="rowgroup" colSpan={3}>{nomeDoMes.format(meioDoMes(l.mes))}</th>
                    <td colSpan={3}>{moeda(l.resultado)}</td>
                  </tr>
                  {l.lancamentos.map((lancamento) => {
                    const situacao = situacaoDoLancamento(lancamento, hoje)
                    return (
                      <tr key={lancamento.id}>
                        <td data-campo="vencimento">{dataCurta.format(new Date(lancamento.vencimento))}</td>
                        <th scope="row">{lancamento.descricao}{casal && <> <DonoDoLancamento casal={casal} lancamento={lancamento} /></>}</th>
                        <td data-campo="tipo">{lancamento.tipo === 'receber' ? 'Entrada' : 'Saída'}</td>
                        <td data-campo="valor" data-tipo={lancamento.tipo}>{lancamento.tipo === 'receber' ? '+' : '−'} {formatarPreco(lancamento.valorCentavos)}</td>
                        <td data-campo="situacao"><span className={styles.situacao} data-situacao={situacao}>{rotuloDaSituacao[situacao]}</span></td>
                        <td data-campo="baixa">{lancamento.pagoEm ? dataCurta.format(new Date(lancamento.pagoEm)) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </section>
    </>
  )
}
