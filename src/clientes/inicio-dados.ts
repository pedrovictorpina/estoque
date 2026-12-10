import { createLocalReq, type Payload, type PayloadRequest } from 'payload'

import { dataCivilValida, estadoDoAcesso, hojeEmBrasilia, situacaoDoAcesso, somarDias } from '../acessos/datas'
import { resumirEstado } from '../acessos/ui/textos'
import { situacaoDoFinanceiro, type Financeiro } from '../financeiro/assinatura'
import { formatarPreco } from '../lojas/moeda'
import { usaLoja } from '../lojas/modulos'
import { etapasDaLoja, lojasComProdutoPublicado } from '../lojas/preparacao'
import { valorMensal, type Cobranca } from '../planos/cobranca'
import { planosPorId } from '../planos/servidor'
import { contasAguardando, lojasComContas } from './contas'

export type Gravidade = 'alta' | 'media' | 'baixa'
export type Pendencia = { chave: string; nome: string; motivo: string; href: string; gravidade: Gravidade; modulo: 'Estoque' | 'Financeiro' | 'Conta' }
export type Atividade = { chave: string; tipo: 'estoque' | 'financeiro' | 'acesso' | 'convite'; titulo: string; detalhe: string; quando: string; href?: string }
export type MesDeReceita = { mes: string; rotulo: string; centavos: number }
/** Mensalidade de um cliente em um módulo: datas civis de Brasília (AAAA-MM-DD) de início e fim, quando houver. */
export type Mensalidade = { centavos: number; desde?: string | null; ate?: string | null }
export type ItemDaBusca = { chave: string; titulo: string; detalhe: string; href: string; grupo: 'Clientes' | 'Atalhos' }

const ordemDaGravidade: Record<Gravidade, number> = { alta: 0, media: 1, baixa: 2 }
const verboDoMovimento = { inicial: 'Saldo inicial', entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste' } as const

/** Opções do cliente no módulo que ele usa: estoque quando tem loja, senão financeiro. */
const opcoesDoCliente = (loja: { id: number; usaLoja?: boolean | null }) =>
  `/admin/${usaLoja(loja) ? 'estoque' : 'financeiro'}/clientes/${loja.id}`

const idDaLoja = (tenant: unknown) => (typeof tenant === 'object' && tenant ? (tenant as { id: number }).id : tenant as number | null | undefined)

/** Tudo o que o Início do Dev mostra, em uma ida ao banco por coleção. Lê sem filtro de acesso: só chame depois de isDev(user). */
export async function dadosDoInicio(payload: Payload, user: PayloadRequest['user'], agora = new Date()) {
  const req = await createLocalReq({ user: user ?? undefined }, payload)
  const [clientes, planos, aguardando] = await Promise.all([lojasComContas(req), planosPorId(payload, req), contasAguardando(req)])
  const ids = clientes.map(({ loja }) => loja.id)
  const recentes = { depth: 0, limit: 8, sort: '-createdAt', overrideAccess: true, req, pagination: false } as const

  const [comProduto, { totalDocs: produtos }, { totalDocs: esgotados }, movimentos, lancamentos, historico, convites] = await Promise.all([
    lojasComProdutoPublicado(payload, user, ids),
    payload.count({ collection: 'products', overrideAccess: true, req }),
    payload.count({ collection: 'products', overrideAccess: true, req, where: { estoque: { equals: 0 } } }),
    payload.find({ collection: 'movimentacoes-estoque', ...recentes, select: { tenant: true, produtoNome: true, tipo: true, quantidade: true, saldoNovo: true, createdAt: true } }),
    payload.find({ collection: 'lancamentos-financeiros', ...recentes, select: { tenant: true, tipo: true, descricao: true, valorCentavos: true, createdAt: true } }),
    payload.find({ collection: 'historico-acessos', ...recentes, select: { usuarioId: true, novo: true, motivo: true, createdAt: true } }),
    payload.find({ collection: 'convites', ...recentes, select: { redeemedAt: true, revokedAt: true, createdAt: true } }),
  ])

  const hoje = hojeEmBrasilia(agora)
  const em30 = somarDias(hoje, 30)
  const comFinanceiro = clientes.map((cliente) => {
    const financeiro = cliente.loja.financeiro as Financeiro | undefined
    const estoque = usaLoja(cliente.loja) ? valorMensal(cliente.loja.cobrancaEstoque as Cobranca | undefined, planos) ?? 0 : 0
    return { ...cliente, financeiro, estoque, mensalFinanceiro: valorMensal(financeiro, planos) ?? 0, situacao: situacaoDoFinanceiro(financeiro, agora) }
  })
  const emDia = ({ situacao }: { situacao: string }) => situacao === 'ativo' || situacao === 'vencendo'
  const mensalDe = (cliente: (typeof comFinanceiro)[number]) => cliente.estoque + (emDia(cliente) ? cliente.mensalFinanceiro : 0)
  const pagantes = comFinanceiro.filter((cliente) => mensalDe(cliente) > 0)
  const renovar = comFinanceiro.filter(({ situacao, financeiro }) =>
    situacao === 'expirado' || (situacao !== 'inativo' && dataCivilValida(financeiro?.ate) && financeiro.ate <= em30))

  const resumo = {
    clientes: clientes.length,
    comEstoque: clientes.filter(({ loja }) => usaLoja(loja)).length,
    comFinanceiro: comFinanceiro.filter(({ situacao }) => situacao !== 'inativo').length,
    receita: pagantes.reduce((soma, cliente) => soma + mensalDe(cliente), 0),
    pagantes: pagantes.length,
    renovacoes: renovar.length,
    valorARenovar: renovar.reduce((soma, { mensalFinanceiro }) => soma + mensalFinanceiro, 0),
    encerrados: comFinanceiro.filter(({ situacao }) => situacao === 'expirado').length,
    produtos,
    esgotados,
  }

  const contasNovas: Pendencia[] = aguardando.map(({ id, email }) => ({
    chave: `conta-${id}`, nome: email, motivo: 'Conta do convite aguardando liberação', href: `/admin/clientes/novo?conta=${id}`, gravidade: 'media', modulo: 'Conta',
  }))
  const pendencias: Pendencia[] = [...contasNovas, ...comFinanceiro.flatMap(({ loja, conta, situacao }) => {
    const nome = loja.nome
    const href = opcoesDoCliente(loja)
    const acesso = conta ? situacaoDoAcesso(estadoDoAcesso(conta), agora) : undefined
    const faltando = usaLoja(loja) ? etapasDaLoja(loja, comProduto).filter(({ pronto }) => !pronto).map(({ rotulo }) => rotulo.toLocaleLowerCase('pt-BR')) : []
    const itens: Omit<Pendencia, 'chave' | 'nome'>[] = [
      situacao === 'expirado' && { motivo: 'Prazo do financeiro encerrado', href: `/admin/financeiro/clientes/${loja.id}`, gravidade: 'alta', modulo: 'Financeiro' },
      situacao === 'vencendo' && { motivo: 'Financeiro vence em até 7 dias', href: `/admin/financeiro/clientes/${loja.id}`, gravidade: 'media', modulo: 'Financeiro' },
      !conta && { motivo: 'Sem conta para entrar no painel', href, gravidade: 'alta', modulo: 'Conta' },
      acesso === 'suspenso' && { motivo: 'Acesso ao painel suspenso', href, gravidade: 'media', modulo: 'Conta' },
      acesso === 'expirado' && { motivo: 'Prazo de acesso encerrado', href, gravidade: 'alta', modulo: 'Conta' },
      acesso === 'vencendo' && { motivo: 'Acesso vence em até 7 dias', href, gravidade: 'media', modulo: 'Conta' },
      faltando.length > 0 && { motivo: `Vitrine sem ${faltando.join(', ')}`, href: `/admin/estoque/clientes/${loja.id}`, gravidade: 'baixa', modulo: 'Estoque' },
    ].filter((item): item is Omit<Pendencia, 'chave' | 'nome'> => Boolean(item))
    return itens.map((item) => ({ ...item, nome, chave: `${loja.id}-${item.motivo}` }))
  })].sort((a, b) => ordemDaGravidade[a.gravidade] - ordemDaGravidade[b.gravidade] || a.nome.localeCompare(b.nome, 'pt-BR'))

  const nomeDaLoja = new Map(clientes.map(({ loja }) => [loja.id, loja]))
  const lojaDaConta = new Map(clientes.flatMap(({ loja, conta }) => conta ? [[conta.id, loja] as const] : []))
  const atividade: Atividade[] = [
    ...movimentos.docs.map((m) => {
      const loja = nomeDaLoja.get(idDaLoja(m.tenant) ?? -1)
      return {
        chave: `m${m.id}`, tipo: 'estoque' as const, quando: m.createdAt, href: loja && `/admin/estoque/clientes/${loja.id}`,
        titulo: `${verboDoMovimento[m.tipo]} de ${Math.abs(m.quantidade)} · ${m.produtoNome}`,
        detalhe: [loja?.nome, `saldo ${m.saldoNovo}`].filter(Boolean).join(' · '),
      }
    }),
    ...lancamentos.docs.map((l) => {
      const loja = nomeDaLoja.get(idDaLoja(l.tenant) ?? -1)
      return {
        chave: `l${l.id}`, tipo: 'financeiro' as const, quando: l.createdAt, href: loja && `/admin/financeiro/clientes/${loja.id}`,
        titulo: `${l.tipo === 'pagar' ? 'Conta a pagar' : 'Conta a receber'} · ${l.descricao}`,
        detalhe: [loja?.nome, formatarPreco(l.valorCentavos)].filter(Boolean).join(' · '),
      }
    }),
    ...historico.docs.map((h) => {
      const loja = lojaDaConta.get(h.usuarioId)
      const novo = typeof h.novo === 'object' && h.novo && !Array.isArray(h.novo) ? estadoDoAcesso(h.novo) : undefined
      return {
        chave: `h${h.id}`, tipo: 'acesso' as const, quando: h.createdAt, href: loja && opcoesDoCliente(loja),
        titulo: novo ? `Acesso alterado · ${resumirEstado(novo)}` : 'Acesso alterado',
        detalhe: [loja?.nome, h.motivo].filter(Boolean).join(' · '),
      }
    }),
    ...convites.docs.map((c) => ({
      chave: `c${c.id}`, tipo: 'convite' as const, quando: c.redeemedAt ?? c.createdAt,
      titulo: c.redeemedAt ? 'Convite usado: conta aguardando liberação' : c.revokedAt ? 'Convite cancelado' : 'Convite gerado',
      detalhe: 'Link de cadastro de uso único',
    })),
  ].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 8)

  const receita = receitaPorMes(comFinanceiro.flatMap(({ loja, financeiro, estoque, mensalFinanceiro }) => [
    { centavos: estoque, desde: hojeEmBrasilia(new Date(loja.createdAt)) },
    ...(financeiro?.ativo ? [{ centavos: mensalFinanceiro, desde: financeiro.ativadoEm ? hojeEmBrasilia(new Date(financeiro.ativadoEm)) : null, ate: financeiro.ate }] : []),
  ]), hoje)

  return { resumo, pendencias, atividade, receita, aguardando }
}

type Clientes = Awaited<ReturnType<typeof lojasComContas>>

/** Clientes e atalhos da busca rápida do menu. Lê sem filtro de acesso: só chame depois de isDev(user). */
export async function buscaDoPainel(payload: Payload, user: PayloadRequest['user']) {
  const req = await createLocalReq({ user: user ?? undefined }, payload)
  return itensDaBusca(await lojasComContas(req))
}

function itensDaBusca(clientes: Clientes): ItemDaBusca[] {
  return [
    ...clientes.map(({ loja, conta }) => ({
      chave: `cliente-${loja.id}`, grupo: 'Clientes' as const, titulo: loja.nome, href: opcoesDoCliente(loja),
      detalhe: [conta?.email, usaLoja(loja) ? 'Estoque' : null, (loja.financeiro as Financeiro | undefined)?.ativo ? 'Financeiro' : null].filter(Boolean).join(' · '),
    })),
    { chave: 'estoque', grupo: 'Atalhos', titulo: 'Estoque', detalhe: 'Visão geral e clientes do estoque', href: '/admin/estoque' },
    { chave: 'financeiro', grupo: 'Atalhos', titulo: 'Financeiro', detalhe: 'Visão geral, planos e mensalidades', href: '/admin/financeiro' },
    { chave: 'novo', grupo: 'Atalhos', titulo: 'Novo cliente', detalhe: 'Empresa, módulos, planos e primeiro acesso', href: '/admin/clientes/novo' },
    { chave: 'lojas', grupo: 'Atalhos', titulo: 'Todas as lojas', detalhe: 'Cadastro, marca e plano de cada loja', href: '/admin/collections/tenants' },
    { chave: 'contas', grupo: 'Atalhos', titulo: 'Contas de acesso', detalhe: 'Usuários do painel', href: '/admin/collections/users' },
  ]
}

const nomeDoMes = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })

/**
 * Receita estimada dos últimos meses (o atual por último): soma cada mensalidade que já tinha começado
 * no fim do mês e cujo prazo não acabou antes do começo dele (estoque desde o cadastro da loja; financeiro desde a ativação).
 * shortcut: não há histórico de pagamentos, então usa o plano de hoje; troque por pagamentos reais quando existirem.
 */
export function receitaPorMes(mensalidades: Mensalidade[], hoje: string, meses = 6): MesDeReceita[] {
  const [ano, mes] = hoje.split('-').map(Number)
  return Array.from({ length: meses }, (_, i) => {
    const inicio = new Date(Date.UTC(ano, mes - 1 - (meses - 1 - i), 1))
    const primeiro = inicio.toISOString().slice(0, 10)
    const ultimo = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
    const centavos = mensalidades.reduce((soma, { centavos: valor, desde, ate }) => {
      const comecou = !desde || desde <= ultimo
      const naoAcabou = !dataCivilValida(ate) || ate >= primeiro
      return valor > 0 && comecou && naoAcabou ? soma + valor : soma
    }, 0)
    return { mes: primeiro.slice(0, 7), rotulo: nomeDoMes.format(inicio).replace('.', ''), centavos }
  })
}

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
const unidades: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31536e3], ['month', 2592e3], ['day', 864e2], ['hour', 3600], ['minute', 60]]

/** "há 5 minutos", "ontem", "agora". */
export function haQuanto(iso: string, agora = new Date()) {
  const segundos = (Date.parse(iso) - agora.getTime()) / 1000
  const [unidade, tamanho] = unidades.find(([, s]) => Math.abs(segundos) >= s) ?? ['second', 1]
  return unidade === 'second' ? 'agora' : relativo.format(Math.round(segundos / tamanho), unidade)
}
