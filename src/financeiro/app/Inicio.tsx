import Link from 'next/link'
import type { PayloadRequest } from 'payload'

import { formatarPreco } from '../../lojas/moeda'
import { curtoDoMes, dataCurta, enderecoDoApp, meioDoMes, NavegacaoDoMes, nomeDoMes, Topo } from './Comuns'
import { dadosDoFinanceiro, dadosDoPeriodo, gastosPorDescricao, situacaoDoLancamento, somarMeses, type Lancamento, type Situacao } from './dados'
import { GraficoFluxo, GraficoGastos, GraficoSaldo } from './Graficos'
import { AlternarPagamento, MenuDoLancamento, NovoLancamento } from './Interacoes'
import Planejamento from './Planejamento'
import type { Preferencias } from './preferencias'
import styles from './aplicativo.module.css'

const rotuloDaSituacao: Record<Situacao, string> = { pago: 'Pago', aberto: 'Em aberto', atrasado: 'Atrasado' }
const filtros = [{ valor: '', rotulo: 'Todas' }, { valor: 'receber', rotulo: 'A receber' }, { valor: 'pagar', rotulo: 'A pagar' }]
const comSinal = (centavos: number) => `${centavos < 0 ? '−' : ''}${formatarPreco(Math.abs(centavos))}`

function Conta({ loja, lancamento, hoje }: { loja: number; lancamento: Lancamento; hoje: string }) {
  const situacao = situacaoDoLancamento(lancamento, hoje)
  const entrada = lancamento.tipo === 'receber'
  return (
    <li className={styles.conta} data-situacao={situacao}>
      <AlternarPagamento lancamento={lancamento} situacao={situacao} hoje={hoje} />
      <div className={styles.texto}>
        <strong>{lancamento.descricao}</strong>
        <span>
          {entrada ? 'A receber' : 'A pagar'} · {situacao === 'pago' && lancamento.pagoEm
            ? `${entrada ? 'recebido' : 'pago'} em ${dataCurta.format(new Date(lancamento.pagoEm))}`
            : `vence ${dataCurta.format(new Date(lancamento.vencimento))}`}
        </span>
        {lancamento.observacao && <span>{lancamento.observacao}</span>}
      </div>
      <div className={styles.valor}>
        <strong data-tipo={lancamento.tipo}>{entrada ? '+' : '−'} {formatarPreco(lancamento.valorCentavos)}</strong>
        <small className={styles.situacao} data-situacao={situacao}>{situacao === 'pago' && entrada ? 'Recebido' : rotuloDaSituacao[situacao]}</small>
      </div>
      <MenuDoLancamento loja={loja} lancamento={lancamento} />
    </li>
  )
}

/** Aba Início: resumo, gráficos e contas do mês, na ordem e com os blocos que o cliente escolheu. */
export async function Inicio({ req, loja, empresa, mes, tipo, base, preferencias }: {
  req: PayloadRequest
  loja: number
  empresa: string
  mes: string
  tipo: string
  base: string
  preferencias: Preferencias
}) {
  const mostrar = (bloco: Preferencias['ocultos'][number]) => !preferencias.ocultos.includes(bloco)
  const inicioDoGrafico = somarMeses(mes, -2)
  const [dados, periodo] = await Promise.all([dadosDoFinanceiro(req, loja, mes), dadosDoPeriodo(req, loja, inicioDoGrafico, 6)])
  const { hoje } = dados
  const filtro = filtros.some(({ valor }) => valor === tipo) ? tipo : ''
  const visiveis = dados.lancamentos.filter((l) => !filtro || l.tipo === filtro)
  const link = (novoMes: string, novoTipo = filtro) => enderecoDoApp(base, { mes: novoMes, tipo: novoTipo })
  const resultado = dados.resumo.entradas - dados.resumo.saidas
  const vencimentoPadrao = mes === hoje.slice(0, 7) ? hoje : `${mes}-10`
  const pontos = periodo.map(({ mes: referencia, entradas, saidas }) => ({
    mes: referencia, curto: curtoDoMes(referencia), rotulo: nomeDoMes.format(meioDoMes(referencia)), href: link(referencia, ''), entradas, saidas,
  }))
  let acumulado = 0
  const saldo = pontos.map((ponto) => ({ ...ponto, valor: (acumulado += ponto.entradas - ponto.saidas) }))
  const nomeDoMesAtual = nomeDoMes.format(meioDoMes(mes))
  const graficos = [mostrar('fluxo'), mostrar('saldo'), mostrar('gastos')].filter(Boolean).length

  return (
    <>
      <Topo titulo="Financeiro" empresa={empresa}>
        <NovoLancamento key={mes} loja={loja} vencimentoPadrao={vencimentoPadrao} />
      </Topo>
      <NavegacaoDoMes mes={mes} atual={hoje.slice(0, 7)} link={(novo) => link(novo)} />

      {mostrar('resumo') && (
        <dl className={styles.resumo}>
          <div data-destaque={resultado < 0 ? 'negativo' : 'positivo'} className={styles.principal}>
            <dt>Resultado previsto</dt><dd>{comSinal(resultado)}</dd><small>Entradas menos saídas de {nomeDoMesAtual}</small>
          </div>
          <div><dt>Entradas</dt><dd>{formatarPreco(dados.resumo.entradas)}</dd><small>{formatarPreco(dados.resumo.recebido)} recebido</small></div>
          <div><dt>Saídas</dt><dd>{formatarPreco(dados.resumo.saidas)}</dd><small>{formatarPreco(dados.resumo.pago)} pago</small></div>
          <div data-destaque={dados.atrasados.length ? 'alerta' : undefined}><dt>Em atraso</dt><dd>{dados.atrasados.length}</dd>
            <small>{dados.atrasados.length ? `${formatarPreco(dados.resumo.atrasadoPagar + dados.resumo.atrasadoReceber)} no total` : 'Tudo em dia'}</small></div>
        </dl>
      )}

      {mostrar('planejamento') && <Planejamento key={loja} hoje={hoje} mes={mes} lancamentos={[...dados.lancamentos, ...dados.atrasados]} />}

      {dados.atrasados.length > 0 && (
        <section className={styles.secao} aria-labelledby="contas-atrasadas">
          <h2 id="contas-atrasadas">Contas em atraso</h2>
          <ul className={styles.contas} role="list">
            {dados.atrasados.map((l) => <Conta key={l.id} loja={loja} lancamento={l} hoje={hoje} />)}
          </ul>
        </section>
      )}

      {graficos > 0 && (
        <div className={styles.paineis} data-quantidade={graficos}>
          {mostrar('fluxo') && <div className={styles.cartao} data-largo><GraficoFluxo meses={pontos} atual={mes} /></div>}
          {mostrar('saldo') && <div className={styles.cartao}><GraficoSaldo pontos={saldo} /></div>}
          {mostrar('gastos') && <div className={styles.cartao}><GraficoGastos itens={gastosPorDescricao(dados.lancamentos)} mes={nomeDoMesAtual} /></div>}
        </div>
      )}

      {mostrar('contas') && (
        <section className={styles.secao} aria-labelledby="contas-do-mes">
          <div className={styles.cabecalhoDaSecao}>
            <h2 id="contas-do-mes">Contas de {nomeDoMesAtual}</h2>
            <nav className={styles.filtros} aria-label="Tipo de conta">
              {filtros.map(({ valor, rotulo }) => (
                <Link key={rotulo} href={link(mes, valor)} aria-current={filtro === valor ? 'page' : undefined}>{rotulo}</Link>
              ))}
            </nav>
          </div>
          {!visiveis.length ? <p className={styles.vazio}>Nenhuma conta neste mês. Use “Novo lançamento” para registrar uma.</p> : (
            <ul className={styles.contas} role="list">
              {visiveis.map((l) => <Conta key={l.id} loja={loja} lancamento={l} hoje={hoje} />)}
            </ul>
          )}
        </section>
      )}

      <p className={styles.personalizar}><Link href={enderecoDoApp(base, { aba: 'ajustes' })}>Escolher o que aparece no Início</Link></p>
    </>
  )
}
