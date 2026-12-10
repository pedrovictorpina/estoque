import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import type { Payload, PayloadRequest } from 'payload'

import { isDev } from '../lojas/collections'
import ConviteCliente from '../lojas/ConviteCliente'
import { formatarPreco } from '../lojas/moeda'
import { dadosDoInicio, haQuanto, type Atividade, type MesDeReceita, type Pendencia } from './inicio-dados'
import LimparFiltroDeLoja from './LimparFiltroDeLoja'
import styles from './inicio.module.css'

const numero = new Intl.NumberFormat('pt-BR')
const contar = (quantidade: number, singular: string, plural: string) => `${numero.format(quantidade)} ${quantidade === 1 ? singular : plural}`
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' })
const dataLonga = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' })

function saudacao(agora: Date) {
  const h = Number(hora.format(agora))
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const icones = {
  estoque: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z M3.5 7.5 12 12l8.5-4.5 M12 12v9',
  financeiro: 'M4 20V10 M10 20V4 M16 20v-7 M21 20H3',
  acesso: 'M7 11V8a5 5 0 0 1 10 0v3 M5.5 11h13v9.5h-13z M12 15v2.5',
  convite: 'M3.5 6.5h17v11h-17z M3.5 7l8.5 6.5L20.5 7',
}

/** Número que entra rolando, dígito a dígito; leitores de tela recebem o valor inteiro. */
function NumeroRolante({ texto, atraso = 0 }: { texto: string; atraso?: number }) {
  return (
    <span className={styles.numero} style={{ '--atraso': `${atraso}ms` } as CSSProperties}>
      <span className={styles.somenteLeitor}>{texto}</span>
      <span aria-hidden="true">{Array.from(texto).map((c, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{c}</span>)}</span>
    </span>
  )
}

function Bloco({ titulo, acao, children, ordem }: { titulo: string; acao?: ReactNode; children: ReactNode; ordem: number }) {
  return (
    <section className={`${styles.bloco} vidro`} style={{ '--ordem': ordem } as CSSProperties} aria-label={titulo}>
      <header className={styles.cabecalhoDoBloco}><h2>{titulo}</h2>{acao}</header>
      {children}
    </section>
  )
}

/** Tela inicial do Dev: resumo do negócio, módulos, pendências e o que aconteceu por último. */
export default async function InicioDoDev({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (!isDev(user)) return null

  const agora = new Date()
  const { resumo, pendencias, atividade, receita, aguardando } = await dadosDoInicio(payload, user, agora)
  const indicadores = [
    { rotulo: 'Clientes', valor: numero.format(resumo.clientes), detalhe: `${numero.format(resumo.comEstoque)} no estoque · ${numero.format(resumo.comFinanceiro)} no financeiro` },
    { rotulo: 'Receita mensal', valor: formatarPreco(resumo.receita), detalhe: contar(resumo.pagantes, 'cliente pagante', 'clientes pagantes') },
    {
      rotulo: 'Renovações em 30 dias', valor: numero.format(resumo.renovacoes), alerta: resumo.encerrados > 0,
      detalhe: resumo.encerrados ? `${contar(resumo.encerrados, 'prazo encerrado', 'prazos encerrados')} · ${formatarPreco(resumo.valorARenovar)}` : `${formatarPreco(resumo.valorARenovar)} em mensalidades`,
    },
    { rotulo: 'Produtos', valor: numero.format(resumo.produtos), detalhe: contar(resumo.esgotados, 'esgotado', 'esgotados'), alerta: resumo.esgotados > 0 },
  ]
  const modulos = [
    { href: '/admin/estoque', titulo: 'Estoque', texto: 'Lojas, produtos, saldos e vitrine', icone: icones.estoque, numeros: [contar(resumo.comEstoque, 'cliente', 'clientes'), contar(resumo.esgotados, 'esgotado', 'esgotados')] },
    { href: '/admin/financeiro', titulo: 'Financeiro', texto: 'Planos, prazos e mensalidades', icone: icones.financeiro, numeros: [contar(resumo.pagantes, 'ativo', 'ativos'), `${formatarPreco(resumo.receita)}/mês`] },
  ]

  return (
    <section className={styles.inicio} aria-labelledby="inicio-titulo">
      <LimparFiltroDeLoja />
      <header className={styles.topo}>
        <div className={styles.saudacao}>
          <p>{dataLonga.format(agora)}</p>
          <h1 id="inicio-titulo">{saudacao(agora)}</h1>
        </div>
        <div className={styles.acoesRapidas}>
          <ConviteCliente />
          <Link className={styles.botaoPrincipal} href="/admin/clientes/novo">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14 M5 12h14" /></svg>Novo cliente
          </Link>
        </div>
      </header>

      {aguardando.length > 0 && (
        <aside className={`${styles.aprovacoes} vidro`} aria-labelledby="aprovacoes-titulo">
          <span className={styles.sino} aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15z M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
          </span>
          <div className={styles.textoDasAprovacoes}>
            <h2 id="aprovacoes-titulo">{contar(aguardando.length, 'cadastro aguardando', 'cadastros aguardando')} aprovação</h2>
            <p>Criaram o login pelo convite e ainda não acessam nada. Escolha a empresa e os módulos para liberar.</p>
          </div>
          <ul className={styles.listaDeAprovacoes} role="list">
            {aguardando.slice(0, 3).map(({ id, email }) => (
              <li key={id}>
                <span>{email}</span>
                <Link href={`/admin/clientes/novo?conta=${id}`} aria-label={`Aprovar ${email}`}>Aprovar</Link>
              </li>
            ))}
            {aguardando.length > 3 && <li className={styles.maisAprovacoes}>Mais {numero.format(aguardando.length - 3)} em Precisam de atenção</li>}
          </ul>
        </aside>
      )}

      <dl className={styles.resumo}>
        {indicadores.map(({ rotulo, valor, detalhe, alerta }, i) => (
          <div key={rotulo} className={`${styles.indicador} vidro`} data-luz data-alerta={alerta || undefined} style={{ '--ordem': i } as CSSProperties}>
            <dt>{rotulo}</dt>
            <dd><NumeroRolante texto={valor} atraso={120 + i * 70} /></dd>
            <dd className={styles.detalhe}>{detalhe}</dd>
            {rotulo === 'Receita mensal' && <dd className={styles.grafico}><GraficoDeReceita meses={receita} /></dd>}
          </div>
        ))}
      </dl>

      <ul className={styles.modulos} role="list">
        {modulos.map(({ href, titulo, texto, icone, numeros }, i) => (
          <li key={href} style={{ '--ordem': 4 + i } as CSSProperties}>
            <Link className={`${styles.modulo} vidro`} href={href} data-luz>
              <span className={styles.icone} data-modulo={titulo}><Icone d={icone} /></span>
              <span className={styles.textoDoModulo}><strong>{titulo}</strong><span>{texto}</span></span>
              <span className={styles.numerosDoModulo}>{numeros.map((n) => <span key={n}>{n}</span>)}</span>
              <span className={styles.seta} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.colunas}>
        <Bloco titulo="Precisam de atenção" ordem={6}
          acao={pendencias.length > 0 && <span className={styles.contador}>{numero.format(pendencias.length)}</span>}>
          <ListaDePendencias itens={pendencias} />
        </Bloco>
        <Bloco titulo="Atividade recente" ordem={7}>
          <ListaDeAtividade itens={atividade} agora={agora} />
        </Bloco>
      </div>
    </section>
  )
}

/** Barras da receita estimada dos últimos meses; o mês atual em destaque. */
function GraficoDeReceita({ meses }: { meses: MesDeReceita[] }) {
  const maior = Math.max(...meses.map(({ centavos }) => centavos), 1)
  return (
    <figure className={styles.figura}>
      <ol className={styles.barras} aria-label="Receita estimada pelos planos ativos em cada mês">
        {meses.map(({ mes, rotulo, centavos }, i) => (
          <li key={mes} tabIndex={0} data-atual={i === meses.length - 1 || undefined}
            style={{ '--altura': `${Math.max((centavos / maior) * 100, 4)}%`, '--i': i } as CSSProperties}>
            <span className={styles.barra} />
            <span className={styles.valorDaBarra}>{formatarPreco(centavos)}</span>
            <span className={styles.mesDaBarra}>{rotulo}</span>
          </li>
        ))}
      </ol>
      <figcaption className={styles.legendaDoGrafico}>Estimativa pelos planos ativos em cada mês</figcaption>
    </figure>
  )
}

const textoDaGravidade = { alta: 'Urgente', media: 'Em breve', baixa: 'Quando puder' }

function ListaDePendencias({ itens }: { itens: Pendencia[] }) {
  if (!itens.length) {
    return <p className={styles.tudoEmDia}><Icone d="M5 12.5 10 17.5 19 7" />Tudo em dia. Nenhum prazo, conta ou vitrine pendente.</p>
  }
  const linha = ({ chave, nome, motivo, href, gravidade, modulo }: Pendencia, i: number) => (
    <li key={chave} style={{ '--i': i } as CSSProperties}>
      <Link href={href} className={styles.linha}>
        <span className={styles.gravidade} data-gravidade={gravidade}><span className={styles.somenteLeitor}>{textoDaGravidade[gravidade]}</span></span>
        <span className={styles.textoDaLinha}><strong>{nome}</strong><span>{motivo}</span></span>
        <span className={styles.etiqueta}>{modulo}</span>
        <span className={styles.seta} aria-hidden="true" />
      </Link>
    </li>
  )
  const resto = itens.slice(6)
  return (
    <>
      <ul className={styles.lista} role="list">{itens.slice(0, 6).map(linha)}</ul>
      {resto.length > 0 && (
        <details className={styles.mais}>
          <summary>Ver mais {contar(resto.length, 'pendência', 'pendências')}</summary>
          <ul className={styles.lista} role="list">{resto.map(linha)}</ul>
        </details>
      )}
    </>
  )
}

function ListaDeAtividade({ itens, agora }: { itens: Atividade[]; agora: Date }) {
  if (!itens.length) return <p className={styles.vazio}>Nada aconteceu por aqui ainda.</p>
  const linha = ({ chave, tipo, titulo, detalhe, quando, href }: Atividade, i: number) => {
    const conteudo = (
      <>
        <span className={styles.iconeDaAtividade} data-tipo={tipo}><Icone d={icones[tipo]} /></span>
        <span className={styles.textoDaLinha}><strong>{titulo}</strong><span>{detalhe}</span></span>
        <time dateTime={quando} className={styles.quando}>{haQuanto(quando, agora)}</time>
      </>
    )
    return (
      <li key={chave} style={{ '--i': i } as CSSProperties}>
        {href ? <Link href={href} className={styles.linha}>{conteudo}</Link> : <div className={styles.linha}>{conteudo}</div>}
      </li>
    )
  }
  const resto = itens.slice(5)
  return (
    <>
      <ol className={styles.lista} role="list">{itens.slice(0, 5).map(linha)}</ol>
      {resto.length > 0 && (
        <details className={styles.mais}>
          <summary>Ver mais {contar(resto.length, 'atividade', 'atividades')}</summary>
          <ol className={styles.lista} role="list" start={6}>{resto.map(linha)}</ol>
        </details>
      )}
    </>
  )
}
