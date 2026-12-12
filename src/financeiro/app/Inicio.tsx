import Link from 'next/link'
import type { PayloadRequest } from 'payload'

import { formatarPreco } from '../../lojas/moeda'
import type { Casal } from '../casal-comum'
import { DonoDoLancamento, ResumoDoCasal, textoDoPagador } from './Casal'
import { curtoDoMes, dataCurta, enderecoDoApp, meioDoMes, NavegacaoDoMes, nomeDoMes, Topo } from './Comuns'
import { atividadeDoCasal, dadosDoFinanceiro, dadosDoPeriodo, gastosPorDescricao, situacaoDoLancamento, somarMeses, type Lancamento, type Situacao } from './dados'
import { GraficoFluxo, GraficoGastos, GraficoSaldo } from './Graficos'
import { AlternarPagamento, MenuDoLancamento, NovoLancamento } from './Interacoes'
import { AtalhoDoMes, CartoesDoMes, EstadoMeuMes } from './MeuMes'
import Planejamento from './Planejamento'
import type { Preferencias } from './preferencias'
import styles from './aplicativo.module.css'

const rotuloDaSituacao: Record<Situacao, string> = { pago: 'Pago', aberto: 'Em aberto', atrasado: 'Atrasado' }
const filtros = [{ valor: '', rotulo: 'Todas' }, { valor: 'receber', rotulo: 'A receber' }, { valor: 'pagar', rotulo: 'A pagar' }]
const comSinal = (centavos: number) => `${centavos < 0 ? '−' : ''}${formatarPreco(Math.abs(centavos))}`

function Conta({ loja, lancamento, hoje, casal }: { loja: number; lancamento: Lancamento; hoje: string; casal: Casal | null }) {
  const situacao = situacaoDoLancamento(lancamento, hoje)
  const entrada = lancamento.tipo === 'receber'
  return (
    <li className={styles.conta} data-situacao={situacao}>
      <AlternarPagamento lancamento={lancamento} situacao={situacao} hoje={hoje} />
      <div className={styles.texto}>
        <strong>{lancamento.descricao}</strong>
        {casal && <DonoDoLancamento casal={casal} lancamento={lancamento} />}
        <span>
          {entrada ? 'A receber' : 'A pagar'} · {situacao === 'pago' && lancamento.pagoEm
            ? `${entrada ? 'recebido' : 'pago'}${casal ? textoDoPagador(casal, lancamento) : ''} em ${dataCurta.format(new Date(lancamento.pagoEm))}`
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
export async function Inicio({ req, loja, empresa, mes, tipo, base, preferencias, casal }: {
  req: PayloadRequest
  loja: number
  empresa: string
  mes: string
  tipo: string
  base: string
  preferencias: Preferencias
  casal: Casal | null
}) {
  const mostrar = (bloco: Preferencias['ocultos'][number]) => !preferencias.ocultos.includes(bloco)
  const inicioDoGrafico = somarMeses(mes, -2)
  const [dados, periodo, atividade] = await Promise.all([
    dadosDoFinanceiro(req, loja, mes), dadosDoPeriodo(req, loja, inicioDoGrafico, 6), casal ? atividadeDoCasal(req, loja, casal.eu) : [],
  ])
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
  const novoVisual = preferencias.visual === 'meu-mes'
  const atual = mes === hoje.slice(0, 7)
  const abertas = dados.lancamentos.filter((l) => l.tipo === 'pagar' && !l.pagoEm)
  const proximas = abertas.filter((l) => situacaoDoLancamento(l, hoje) === 'aberto').slice(0, 3)
  const graficos = [mostrar('fluxo'), mostrar('saldo'), mostrar('gastos')].filter(Boolean).length

  return (
    <EstadoMeuMes key={loja}>
      <Topo titulo="Financeiro" empresa={empresa}>
        {!novoVisual && <NovoLancamento key={mes} loja={loja} vencimentoPadrao={vencimentoPadrao} />}
      </Topo>
      <NavegacaoDoMes mes={mes} atual={hoje.slice(0, 7)} link={(novo) => link(novo)} />

      {novoVisual && (
        <div className={styles.painelDoMes}>
          <div className={styles.colunaDoMes}>
            {mostrar('resumo') && <CartoesDoMes mes={mes} atual={atual} planejamento={mostrar('planejamento')}
              aPagar={abertas.reduce((total, l) => total + l.valorCentavos, 0)} quantidade={abertas.length} mostraContas={mostrar('contas')} resultado={resultado} />}
            <div className={styles.atalhos} role="group" aria-label="Atalhos de lançamento">
              <NovoLancamento key={`receita-${mes}`} loja={loja} vencimentoPadrao={vencimentoPadrao} atalho="receber" />
              <NovoLancamento key={`despesa-${mes}`} loja={loja} vencimentoPadrao={vencimentoPadrao} atalho="pagar" />
              {mostrar('planejamento') && <AtalhoDoMes id={atual ? 'meu-mes-previsao' : 'meu-mes-faturas'} foco={atual ? 'meu-mes-saldo' : undefined} className={styles.atalho}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="3" /><path d="M8 8h8m-8 4h2m4 0h2m-8 4h2m4 0h2" /></svg>
                <span>Simular</span>
              </AtalhoDoMes>}
            </div>
          </div>
          {mostrar('contas') && <section className={styles.proximas} id="proximas-contas" tabIndex={-1} aria-labelledby="titulo-proximas">
            <div className={styles.cabecalhoDaSecao}>
              <h2 id="titulo-proximas">Próximas contas</h2>
              <a href={`${link(mes, '')}#contas-do-mes`} className={styles.ajustesAtalho}>Ver todas</a>
            </div>
            {proximas.length ? <ul className={styles.contas} role="list">
              {proximas.map((l) => <Conta key={l.id} loja={loja} lancamento={l} hoje={hoje} casal={casal} />)}
            </ul> : <p className={styles.vazio}>Não há contas a vencer no mês selecionado.</p>}
          </section>}
        </div>
      )}

      {novoVisual && mostrar('planejamento') && <Planejamento key={loja} hoje={hoje} mes={mes} lancamentos={[...dados.lancamentos, ...dados.atrasados]} />}

      {/* No Padrão 2 os cartões empilhados já fazem o resumo. */}
      {!novoVisual && mostrar('resumo') && (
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

      {!novoVisual && mostrar('planejamento') && <Planejamento key={loja} hoje={hoje} mes={mes} lancamentos={[...dados.lancamentos, ...dados.atrasados]} />}

      {casal && <ResumoDoCasal casal={casal} lancamentos={dados.lancamentos} nomeDoMes={nomeDoMes.format(meioDoMes(mes)).split(' ')[0]} atividade={atividade} />}

      {dados.atrasados.length > 0 && (
        <section className={styles.secao} aria-labelledby="contas-atrasadas">
          <h2 id="contas-atrasadas">Contas em atraso</h2>
          <ul className={styles.contas} role="list">
            {dados.atrasados.map((l) => <Conta key={l.id} loja={loja} lancamento={l} hoje={hoje} casal={casal} />)}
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
          {!visiveis.length ? <p className={styles.vazio}>Nenhuma conta neste mês. Use {novoVisual ? 'Receita ou Despesa' : 'Novo lançamento'} para registrar uma.</p> : (
            <ul className={styles.contas} role="list">
              {visiveis.map((l) => <Conta key={l.id} loja={loja} lancamento={l} hoje={hoje} casal={casal} />)}
            </ul>
          )}
        </section>
      )}

      <p className={styles.personalizar}><Link href={enderecoDoApp(base, { aba: 'ajustes' })}>Escolher o que aparece no Início</Link></p>
    </EstadoMeuMes>
  )
}
