import type { PayloadRequest, Where } from 'payload'

import { hojeEmBrasilia } from '../../acessos/datas'
import { inicioDoDiaBrasilia as inicioDoDia } from '../datas'

export type Lancamento = {
  id: number
  tipo: 'receber' | 'pagar'
  descricao: string
  valorCentavos: number
  vencimento: string
  pagoEm?: string | null
  observacao?: string | null
  /** Modo casal: vazio é "Nosso". */
  dono?: number | null
  pagoPor?: number | null
  lancadoPor?: number | null
}
export type Situacao = 'pago' | 'aberto' | 'atrasado'

export function mesValido(mes: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(mes)
}

export function somarMeses(mes: string, quantidade: number) {
  const [ano, numero] = mes.split('-').map(Number)
  const data = new Date(Date.UTC(ano, numero - 1 + quantidade, 1))
  return data.toISOString().slice(0, 7)
}

export function situacaoDoLancamento(lancamento: Pick<Lancamento, 'pagoEm' | 'vencimento'>, hoje = hojeEmBrasilia()): Situacao {
  if (lancamento.pagoEm) return 'pago'
  return lancamento.vencimento < inicioDoDia(hoje) ? 'atrasado' : 'aberto'
}

const camposDoLancamento = { tipo: true, descricao: true, valorCentavos: true, vencimento: true, pagoEm: true, observacao: true, dono: true, pagoPor: true, lancadoPor: true } as const

function somar(lancamentos: Lancamento[], filtro: (lancamento: Lancamento) => boolean) {
  return lancamentos.filter(filtro).reduce((soma, { valorCentavos }) => soma + valorCentavos, 0)
}

/** Tudo que o aplicativo mostra para uma loja; o access do usuário continua valendo. */
export async function dadosDoFinanceiro(req: PayloadRequest, loja: number, mes: string) {
  const hoje = hojeEmBrasilia()
  const buscar = async (where: Where, sort = 'vencimento') => (await req.payload.find({
    collection: 'lancamentos-financeiros', depth: 0, pagination: false, sort, overrideAccess: false, user: req.user, req,
    select: camposDoLancamento,
    where: { and: [{ tenant: { equals: loja } }, where] },
  })).docs as Lancamento[]

  const [doMes, atrasados] = await Promise.all([
    buscar({ vencimento: { greater_than_equal: inicioDoDia(`${mes}-01`), less_than: inicioDoDia(`${somarMeses(mes, 1)}-01`) } }),
    buscar({ pagoEm: { exists: false }, vencimento: { less_than: inicioDoDia(hoje) } }),
  ])

  const receber = (l: Lancamento) => l.tipo === 'receber'
  const pagar = (l: Lancamento) => l.tipo === 'pagar'
  return {
    hoje,
    lancamentos: doMes,
    atrasados,
    resumo: {
      entradas: somar(doMes, receber),
      recebido: somar(doMes, (l) => receber(l) && Boolean(l.pagoEm)),
      saidas: somar(doMes, pagar),
      pago: somar(doMes, (l) => pagar(l) && Boolean(l.pagoEm)),
      atrasadoReceber: somar(atrasados, receber),
      atrasadoPagar: somar(atrasados, pagar),
    },
  }
}

export type MesDoPeriodo = { mes: string; entradas: number; saidas: number; abertoReceber: number; abertoPagar: number; lancamentos: Lancamento[] }

/** Lançamentos de `quantidade` meses a partir de `inicio`, já separados por mês. */
export async function dadosDoPeriodo(req: PayloadRequest, loja: number, inicio: string, quantidade: number): Promise<MesDoPeriodo[]> {
  const fim = somarMeses(inicio, quantidade)
  const lancamentos = (await req.payload.find({
    collection: 'lancamentos-financeiros', depth: 0, pagination: false, sort: 'vencimento', overrideAccess: false, user: req.user, req,
    select: camposDoLancamento,
    where: { and: [{ tenant: { equals: loja } }, { vencimento: { greater_than_equal: inicioDoDia(`${inicio}-01`), less_than: inicioDoDia(`${fim}-01`) } }] },
  })).docs as Lancamento[]
  return Array.from({ length: quantidade }, (_, i) => somarMeses(inicio, i)).map((mes) => {
    const itens = lancamentos.filter(({ vencimento }) => vencimento >= inicioDoDia(`${mes}-01`) && vencimento < inicioDoDia(`${somarMeses(mes, 1)}-01`))
    return {
      mes,
      entradas: somar(itens, (l) => l.tipo === 'receber'),
      saidas: somar(itens, (l) => l.tipo === 'pagar'),
      abertoReceber: somar(itens, (l) => l.tipo === 'receber' && !l.pagoEm),
      abertoPagar: somar(itens, (l) => l.tipo === 'pagar' && !l.pagoEm),
      lancamentos: itens,
    }
  })
}

/** Saídas agrupadas pela descrição: as maiores e o resto somado em "Outros". */
export function gastosPorDescricao(lancamentos: Lancamento[], limite = 5) {
  const porNome = new Map<string, number>()
  for (const { tipo, descricao, valorCentavos } of lancamentos) {
    if (tipo !== 'pagar') continue
    const nome = descricao.trim()
    porNome.set(nome, (porNome.get(nome) ?? 0) + valorCentavos)
  }
  const ordenados = [...porNome].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
  const resto = ordenados.slice(limite).reduce((soma, { valor }) => soma + valor, 0)
  return resto ? [...ordenados.slice(0, limite), { nome: 'Outros', valor: resto }] : ordenados
}

export type Atividade = { id: string; pessoa: number; acao: 'lançou' | 'pagou' | 'recebeu'; descricao: string; quando: string; dono: number | null; tipo: 'pagar' | 'receber' }

/** O que o par fez por último: lançamentos que criou e baixas que deu (sem collection própria, pelos campos do lançamento). */
export async function atividadeDoCasal(req: PayloadRequest, loja: number, eu: number | null, limite = 3): Promise<Atividade[]> {
  const buscar = (campo: 'lancadoPor' | 'pagoPor', sort: string) => req.payload.find({
    collection: 'lancamentos-financeiros', depth: 0, limit: limite, pagination: false, sort, overrideAccess: false, user: req.user, req,
    select: { tipo: true, descricao: true, dono: true, lancadoPor: true, pagoPor: true, createdAt: true, updatedAt: true },
    where: { and: [{ tenant: { equals: loja } }, { [campo]: { exists: true } }, ...(eu === null ? [] : [{ [campo]: { not_equals: eu } }])] },
  })
  const [lancados, pagos] = await Promise.all([buscar('lancadoPor', '-createdAt'), buscar('pagoPor', '-updatedAt')])
  const comum = (l: (typeof lancados.docs)[number]) => ({ descricao: l.descricao, dono: (l.dono as number | null) ?? null, tipo: l.tipo })
  return [
    ...lancados.docs.map((l) => ({ ...comum(l), id: `l${l.id}`, pessoa: l.lancadoPor as number, acao: 'lançou' as const, quando: l.createdAt })),
    ...pagos.docs.map((l) => ({ ...comum(l), id: `p${l.id}`, pessoa: l.pagoPor as number, acao: l.tipo === 'receber' ? 'recebeu' as const : 'pagou' as const, quando: l.updatedAt })),
  ].sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, limite)
}
