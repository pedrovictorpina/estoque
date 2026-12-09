import type { Payload, PayloadRequest, Where } from 'payload'

import { dataCivilValida, hojeEmBrasilia } from '../../acessos/datas'

type Usuario = PayloadRequest['user']
export type FiltrosRelatorio = { loja: string; inicio: string; fim: string }

export class ErroPainelEstoque extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export const rotulosMovimento = {
  inicial: 'Saldo inicial', entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste',
} as const

export async function lojasDoPainel(payload: Payload, user: Usuario) {
  if (user?.collection !== 'users' || !['dev', 'admin'].includes(user.role)) {
    throw new ErroPainelEstoque(401, 'Entre no painel para consultar o estoque.')
  }

  const { docs } = await payload.find({
    collection: 'tenants', user, overrideAccess: false, pagination: false, depth: 0, disableErrors: true,
    select: { nome: true }, sort: 'nome', where: { usaLoja: { not_equals: false } },
  })
  return docs
}

function selecionarLojas(lojas: Awaited<ReturnType<typeof lojasDoPainel>>, loja: string) {
  if (loja === 'todas') return lojas
  if (!/^\d+$/.test(loja)) throw new ErroPainelEstoque(400, 'Selecione uma loja válida.')

  const selecionadas = lojas.filter(({ id }) => id === Number(loja))
  if (!selecionadas.length) throw new ErroPainelEstoque(403, 'Você não tem acesso a esta loja.')
  return selecionadas
}

const idLoja = (valor: number | { id: number }) => typeof valor === 'number' ? valor : valor.id

export async function obterPainel(payload: Payload, user: Usuario, loja: string) {
  const lojas = await lojasDoPainel(payload, user)
  const selecionadas = selecionarLojas(lojas, loja)
  if (!selecionadas.length) return { lojas, selecionadas, produtos: [], recentes: [] }

  const nomes = new Map(selecionadas.map(({ id, nome }) => [id, nome]))
  const where: Where = { tenant: { in: [...nomes.keys()] } }
  const [produtos, recentes] = await Promise.all([
    payload.find({
      collection: 'products', user, overrideAccess: false, pagination: false, depth: 0, where,
      select: { nome: true, tenant: true, estoque: true, sku: true }, sort: 'nome',
    }),
    payload.find({
      collection: 'movimentacoes-estoque', user, overrideAccess: false, limit: 8, depth: 0, where,
      select: { tenant: true, ocorridoEm: true, produtoNome: true, tipo: true, quantidade: true, saldoNovo: true },
      sort: ['-ocorridoEm', '-id'],
    }),
  ])

  return {
    lojas,
    selecionadas,
    produtos: produtos.docs.map((produto) => ({ ...produto, loja: produto.tenant ? nomes.get(idLoja(produto.tenant)) ?? '' : '' })),
    recentes: recentes.docs.map((movimento) => ({ ...movimento, loja: nomes.get(idLoja(movimento.tenant)) ?? '' })),
  }
}

export async function obterRelatorio(payload: Payload, user: Usuario, { loja, inicio, fim }: FiltrosRelatorio) {
  if (!dataCivilValida(inicio) || !dataCivilValida(fim) || inicio > fim) {
    throw new ErroPainelEstoque(400, 'Informe um período válido com início e fim.')
  }

  const lojas = selecionarLojas(await lojasDoPainel(payload, user), loja)
  const resumo = { saldoInicial: 0, saldoCadastrado: 0, entradas: 0, saidas: 0, ajustes: 0, saldoFinal: 0 }
  const base = { lojas, inicio, fim, resumo }
  const nomes = new Map(lojas.map(({ id, nome }) => [id, nome]))
  const where: Where = { tenant: { in: [...nomes.keys()] } }
  const limiteUtc = new Date(`${fim}T00:00:00Z`)
  limiteUtc.setUTCHours(36)
  const fimAmplo = limiteUtc.toISOString()
  const limite: Where = fimAmplo.startsWith('+') ? {} : { ocorridoEm: { less_than: fimAmplo } }

  // shortcut: agrega o histórico em memória para manter um único recorte coerente, migre para agregações SQL se o volume exigir.
  const [historico, primeiro] = lojas.length ? await Promise.all([
    payload.find({
      collection: 'movimentacoes-estoque', user, overrideAccess: false, pagination: false, depth: 0,
      where: { ...where, ...limite },
      sort: ['ocorridoEm', 'id'],
    }),
    payload.find({
      collection: 'movimentacoes-estoque', user, overrideAccess: false, limit: 1, depth: 0, where,
      sort: ['ocorridoEm', 'id'], select: { ocorridoEm: true },
    }),
  ]) : [{ docs: [] }, { docs: [] }]

  const saldosIniciais = new Map<string, number>()
  const saldosFinais = new Map<string, number>()
  const movimentos = []
  for (const { id, tenant, produtoId, produtoNome, sku, tipo, quantidade, saldoAnterior, saldoNovo, ocorridoEm, operador, motivo } of historico.docs) {
    const dia = hojeEmBrasilia(new Date(ocorridoEm))
    if (dia > fim) continue
    const tenantId = idLoja(tenant)
    const chave = `${tenantId}:${produtoId}`
    saldosFinais.set(chave, saldoNovo)

    if (dia < inicio) {
      saldosIniciais.set(chave, saldoNovo)
      continue
    }

    switch (tipo) {
      case 'inicial': resumo.saldoCadastrado += quantidade; break
      case 'entrada': resumo.entradas += quantidade; break
      case 'saida': resumo.saidas -= quantidade; break
      case 'ajuste': resumo.ajustes += quantidade; break
    }

    movimentos.push({ id, loja: nomes.get(tenantId) ?? '', produtoNome, sku, tipo, quantidade, saldoAnterior, saldoNovo, ocorridoEm, operador, motivo })
  }

  resumo.saldoInicial = [...saldosIniciais.values()].reduce((total, saldo) => total + saldo, 0)
  resumo.saldoFinal = [...saldosFinais.values()].reduce((total, saldo) => total + saldo, 0)
  const coberturaDesde = primeiro.docs[0]?.ocorridoEm ? hojeEmBrasilia(new Date(primeiro.docs[0].ocorridoEm)) : null
  return { ...base, coberturaDesde, movimentos }
}
