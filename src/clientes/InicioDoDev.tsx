import Link from 'next/link'
import type { Payload, PayloadRequest } from 'payload'

import { situacaoDoFinanceiro, type Financeiro } from '../financeiro/assinatura'
import { isDev } from '../lojas/collections'
import { formatarPreco } from '../lojas/moeda'
import LimparFiltroDeLoja from './LimparFiltroDeLoja'
import styles from './inicio.module.css'

const numero = new Intl.NumberFormat('pt-BR')
const contar = (quantidade: number, singular: string, plural: string) => `${numero.format(quantidade)} ${quantidade === 1 ? singular : plural}`

const IconeEstoque = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z M3.5 7.5 12 12l8.5-4.5 M12 12v9" /></svg>
)
const IconeFinanceiro = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10 M10 20V4 M16 20v-7 M21 20H3" /></svg>
)

/** Tela inicial do Dev: os dois módulos como portas de entrada. */
export default async function InicioDoDev({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (!isDev(user)) return null

  const [{ docs: lojas }, { totalDocs: produtos }, { totalDocs: esgotados }] = await Promise.all([
    payload.find({ collection: 'tenants', depth: 0, pagination: false, overrideAccess: false, user, select: { usaLoja: true, financeiro: true } }),
    payload.count({ collection: 'products', overrideAccess: false, user }),
    payload.count({ collection: 'products', overrideAccess: false, user, where: { estoque: { equals: 0 } } }),
  ])
  const comLoja = lojas.filter(({ usaLoja }) => usaLoja !== false).length
  const situacoes = lojas.map((loja) => ({ loja, situacao: situacaoDoFinanceiro(loja.financeiro as Financeiro | undefined) }))
  const liberados = situacoes.filter(({ situacao }) => situacao === 'ativo' || situacao === 'vencendo')
  const vencendo = situacoes.filter(({ situacao }) => situacao === 'vencendo' || situacao === 'expirado').length
  const receita = liberados.reduce((soma, { loja }) => soma + ((loja.financeiro as Financeiro | undefined)?.mensalidadeCentavos ?? 0), 0)

  const modulos = [
    {
      href: '/admin/estoque', titulo: 'Estoque', acao: 'Abrir estoque', Icone: IconeEstoque,
      texto: 'Lojas, produtos, saldos e vitrine de cada cliente.',
      numeros: [contar(comLoja, 'cliente', 'clientes'), contar(produtos, 'produto', 'produtos'), contar(esgotados, 'esgotado', 'esgotados')],
    },
    {
      href: '/admin/financeiro', titulo: 'Financeiro', acao: 'Abrir financeiro', Icone: IconeFinanceiro,
      texto: 'Contas a pagar e a receber, plano e mensalidade de cada cliente.',
      numeros: [contar(liberados.length, 'cliente ativo', 'clientes ativos'), `${formatarPreco(receita)} por mês`, contar(vencendo, 'prazo a renovar', 'prazos a renovar')],
    },
  ]

  return (
    <section className={styles.inicio} aria-labelledby="inicio-titulo">
      <LimparFiltroDeLoja />
      <header>
        <h1 id="inicio-titulo">Início</h1>
        <p>Escolha o módulo para ver os clientes e entrar no painel de cada um.</p>
      </header>
      <ul className={styles.modulos} role="list">
        {modulos.map(({ href, titulo, acao, texto, numeros, Icone }) => (
          <li key={href}>
            <Link className={styles.modulo} href={href}>
              <span className={styles.icone}><Icone /></span>
              <span className={styles.nome}>{titulo}</span>
              <span className={styles.texto}>{texto}</span>
              <span className={styles.numeros}>{numeros.map((n) => <span key={n}>{n}</span>)}</span>
              <span className={styles.acao}>{acao} <span aria-hidden="true">›</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
