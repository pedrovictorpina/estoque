import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { AvisoVisaoDoCliente, Voltar } from '../../clientes/GradeDeClientes'
import { ModeloDoPainel } from '../../clientes/ModeloDoPainel'
import { isDev } from '../../lojas/collections'
import PainelPlanilhas from '../planilhas/PainelPlanilhas'
import ClientesDoEstoque from './ClientesDoEstoque'
import { ErroPainelEstoque, obterPainel, obterRelatorio, rotulosMovimento } from './dados'
import EditarEstoque from './EditarEstoque'
import FiltrosPainel from './FiltrosPainel'
import { formatarDataHora, formatarDia, mesAtual, obterPeriodo, periodos, type TipoPeriodo } from './periodo'
import styles from './painel.module.css'

const numero = new Intl.NumberFormat('pt-BR')

function Indicadores({ itens }: { itens: { rotulo: string; valor: number }[] }) {
  return (
    <dl className={styles.indicadores}>
      {itens.map(({ rotulo, valor }) => (
        <div key={rotulo} className={styles.indicador}><dt>{rotulo}</dt><dd>{numero.format(valor)}</dd></div>
      ))}
    </dl>
  )
}

function Relatorio({ dados, loja }: { dados: Awaited<ReturnType<typeof obterRelatorio>>; loja: string }) {
  const { inicio, fim, coberturaDesde, resumo, movimentos } = dados
  const params = new URLSearchParams({ loja, inicio, fim })
  const series = [
    { rotulo: 'Entradas', valor: resumo.entradas, classe: styles.entrada },
    { rotulo: 'Saídas', valor: resumo.saidas, classe: styles.saida },
    { rotulo: 'Ajustes líquidos', valor: resumo.ajustes, classe: styles.ajuste },
  ]
  const maior = Math.max(1, ...series.map(({ valor }) => Math.abs(valor)))

  return (
    <>
      <p>{formatarDia(inicio)} a {formatarDia(fim)} · horário de Brasília</p>
      <p className={styles.secundario}>{coberturaDesde
        ? `Histórico registrado desde ${formatarDia(coberturaDesde)} no escopo selecionado.`
        : 'Ainda não há movimentações registradas para as lojas selecionadas.'}</p>
      <Indicadores itens={[
        { rotulo: 'Saldo na abertura', valor: resumo.saldoInicial },
        { rotulo: 'Saldos cadastrados', valor: resumo.saldoCadastrado },
        { rotulo: 'Saldo no fechamento', valor: resumo.saldoFinal },
      ]} />
      <ul className={styles.grafico} aria-label="Movimentações no período">
        {series.map(({ rotulo, valor, classe }) => (
          <li key={rotulo}>
            <span>{rotulo}</span><strong>{numero.format(valor)}</strong>
            <span className={styles.trilha} aria-hidden="true"><span className={classe} style={{ width: `${Math.abs(valor) / maior * 100}%` }} /></span>
          </li>
        ))}
      </ul>
      <div className={styles.acoes}>
        <a className={styles.primario} href={`/api/estoque/relatorio?${params}`}>Baixar imagem PNG</a>
        <a className={styles.botao} href={`/api/estoque/planilha?tipo=relatorio&${params}`}>Baixar relatório Excel</a>
      </div>
      {movimentos.length > 0 && <p className={styles.secundario}>{numero.format(movimentos.length)} {movimentos.length === 1 ? 'registro no período' : 'registros no período'}.</p>}
    </>
  )
}

export default async function PainelEstoque(props: AdminViewServerProps) {
  const { initPageResult, searchParams } = props
  const { req, locale, permissions, visibleEntities } = initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Festoque')

  const parametro = (nome: string) => typeof searchParams?.[nome] === 'string' ? searchParams[nome] : undefined
  // O Dev começa pela lista de clientes; o painel de uma loja é a mesma tela que o cliente vê.
  if (isDev(req.user) && !parametro('loja')) {
    return <ModeloDoPainel props={props}><ClientesDoEstoque props={props} /></ModeloDoPainel>
  }
  const loja = parametro('loja') ?? 'todas'
  const periodoPesquisado = parametro('periodo')
  const periodo = periodos.includes(periodoPesquisado as TipoPeriodo) ? periodoPesquisado as TipoPeriodo : 'mensal'
  const referencia = parametro('mes') ?? mesAtual()
  const intervalo = obterPeriodo(periodo, referencia, parametro('inicio'), parametro('fim'))
  let painel: Awaited<ReturnType<typeof obterPainel>> | undefined
  let relatorio: Awaited<ReturnType<typeof obterRelatorio>> | undefined
  let erro = ''

  try {
    painel = await obterPainel(req.payload, req.user, loja)
    if (intervalo && painel.selecionadas.length) relatorio = await obterRelatorio(req.payload, req.user, { loja, ...intervalo })
    else if (!intervalo) erro = 'Informe um período válido.'
  } catch (falha) {
    if (!(falha instanceof ErroPainelEstoque)) throw falha
    erro = falha.message
  }

  return (
    <DefaultTemplate i18n={req.i18n} locale={locale} params={props.params} payload={req.payload} permissions={permissions}
      req={req} searchParams={searchParams} user={props.user} visibleEntities={visibleEntities} viewActions={props.viewActions}>
      <Gutter className={styles.painel}>
        {!isDev(req.user) && <Voltar />}
        <header className={styles.intro}>
          <h1>Painel de estoque</h1>
          <p>Acompanhe os saldos, registre movimentações e consulte relatórios das suas lojas.</p>
        </header>
        {isDev(req.user) && painel?.selecionadas.length === 1 && loja !== 'todas' && (
          <AvisoVisaoDoCliente nome={painel.selecionadas[0].nome} voltar={`/admin/estoque/clientes/${painel.selecionadas[0].id}`} />
        )}
        {erro && <p className={styles.erro} role="alert">{erro}</p>}
        {!painel && <Link href="/admin/estoque" className={styles.botao}>Voltar ao painel de estoque</Link>}
        {painel && (!painel.lojas.length ? <p>Nenhuma loja vinculada à sua conta.</p> : (
          <>
            <FiltrosPainel lojas={painel.lojas} loja={loja} referencia={referencia} periodo={periodo}
              inicio={parametro('inicio')} fim={parametro('fim')} />

            <section className={styles.secao} aria-labelledby="resumo-do-estoque">
              <h2 id="resumo-do-estoque">Estoque atual</h2>
              <Indicadores itens={[
                { rotulo: 'Produtos cadastrados', valor: painel.produtos.length },
                { rotulo: 'Unidades em estoque', valor: painel.produtos.reduce((soma, { estoque }) => soma + estoque, 0) },
                { rotulo: 'Estoque baixo', valor: painel.produtos.filter(({ estoque }) => estoque > 0 && estoque <= 5).length },
                { rotulo: 'Esgotados', valor: painel.produtos.filter(({ estoque }) => estoque === 0).length },
              ]} />
              <p className={styles.secundario}>Estoque baixo considera de 1 a 5 unidades.</p>
              {painel.selecionadas.length === 1 && loja !== 'todas' && (
                <Link href={`/admin/collections/tenants/${painel.selecionadas[0].id}`} className={styles.botao}>Gerenciar catálogo da loja</Link>
              )}
            </section>

            <section className={styles.secao} aria-labelledby="produtos-do-estoque">
              <h2 id="produtos-do-estoque">Produtos</h2>
              {loja === 'todas' && <p className={styles.secundario}>Selecione uma loja para registrar entradas, saídas e ajustes.</p>}
              {!painel.produtos.length ? <p>Nenhum produto nesta seleção.</p> : (
                <ul className={styles.cartoes} role="list">
                  {painel.produtos.map(({ id, nome, sku, loja: nomeLoja, estoque }) => (
                    <li key={id} className={styles.cartao}>
                      <div className={styles.linhaProduto}>
                        <div><h3>{nome}</h3><p>{nomeLoja}{sku ? ` · ${sku}` : ''}</p></div>
                        <div className={styles.saldoProduto}>
                          <strong>{numero.format(estoque)} un.</strong>
                          <small data-alerta={estoque <= 5 ? 'true' : undefined}>
                            {estoque === 0 ? 'Esgotado' : estoque <= 5 ? 'Estoque baixo' : 'Em estoque'}
                          </small>
                        </div>
                      </div>
                      {loja !== 'todas' && <EditarEstoque produtoId={id} />}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.secao} aria-labelledby="movimentos-recentes">
              <h2 id="movimentos-recentes">Movimentações recentes</h2>
              {!painel.recentes.length ? <p>Nenhuma movimentação registrada.</p> : (
                <ol className={styles.recentes} role="list">
                  {painel.recentes.map(({ id, produtoNome, loja: nomeLoja, tipo, quantidade, ocorridoEm, saldoNovo }) => (
                    <li key={id} className={styles.cartao}>
                      <strong>{produtoNome}</strong>
                      <span>{nomeLoja} · {formatarDataHora(ocorridoEm)}</span>
                      <span>{rotulosMovimento[tipo]} · {quantidade > 0 ? '+' : ''}{numero.format(quantidade)} un. · saldo {numero.format(saldoNovo)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className={styles.secao} aria-labelledby="relatorio-de-estoque">
              <h2 id="relatorio-de-estoque">Relatório por período</h2>
              {relatorio && <Relatorio dados={relatorio} loja={loja} />}
            </section>

            <PainelPlanilhas key={loja} lojas={painel.lojas} lojaInicial={loja === 'todas' ? undefined : Number(loja)} />
          </>
        ))}
      </Gutter>
    </DefaultTemplate>
  )
}
