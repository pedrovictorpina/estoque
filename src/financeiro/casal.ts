import { APIError, type CollectionAfterReadHook, type CollectionBeforeChangeHook, type CollectionBeforeDeleteHook, type Payload, type PayloadRequest } from 'payload'

import { isDev } from '../acessos/papeis'
import { idDe, nomeDaConta, type Pessoa, type Privacidade } from './casal-comum'

/** Um financeiro de casal tem no máximo duas contas de cliente. */
export const LIMITE_DO_CASAL = 2

/** Contas de cliente vinculadas à loja, na ordem em que entraram. */
export async function pessoasDaLoja(payload: Payload, loja: number, req?: Partial<PayloadRequest>): Promise<Pessoa[]> {
  const { docs } = await payload.find({
    collection: 'users', depth: 0, pagination: false, limit: 20, sort: 'createdAt', overrideAccess: true, req,
    select: { email: true, nome: true, privacidadeFinanceiro: true },
    where: { and: [{ 'tenants.tenant': { equals: loja } }, { role: { equals: 'admin' } }] },
  })
  return docs.map((conta) => ({ id: conta.id, nome: nomeDaConta(conta), privacidade: conta.privacidadeFinanceiro === 'valor' ? 'valor' : 'tudo' }))
}

type Dono = { nome: string; privacidade: Privacidade }

/** Privacidade e nome do dono, guardados no pedido para não consultar a conta a cada lançamento lido. */
async function donoDe(req: PayloadRequest, id: number): Promise<Dono> {
  const cache = (req.context.donosDoFinanceiro ??= new Map<number, Promise<Dono>>()) as Map<number, Promise<Dono>>
  if (!cache.has(id)) {
    cache.set(id, req.payload.findByID({
      collection: 'users', id, depth: 0, overrideAccess: true, req, disableErrors: true,
      select: { email: true, nome: true, privacidadeFinanceiro: true },
    }).then((conta) => ({ nome: conta ? nomeDaConta(conta) : 'outra conta', privacidade: conta?.privacidadeFinanceiro === 'valor' ? 'valor' : 'tudo' })))
  }
  return cache.get(id) as Promise<Dono>
}

/** Dono do lançamento que escolheu "só o valor", visto por outra conta que não é o Dev. */
async function pessoalDeOutro(req: PayloadRequest, dono: unknown) {
  const id = idDe(dono)
  if (!req.user || isDev(req.user) || id === null || id === req.user.id) return null
  const pessoa = await donoDe(req, id)
  return pessoa.privacidade === 'valor' ? pessoa : null
}

/** Quem lançou fica gravado pelo servidor; quem pagou vem do pedido ou de quem deu a baixa; dono e pagador são do casal. */
export const autoriaDoLancamento: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  const loja = idDe(data.tenant ?? originalDoc?.tenant)
  const pessoas = loja === null ? [] : (await pessoasDaLoja(req.payload, loja, req)).map(({ id }) => id)
  for (const campo of ['dono', 'pagoPor'] as const) {
    const id = idDe(data[campo])
    if (id !== null && !pessoas.includes(id)) throw new APIError('Escolha uma das pessoas deste financeiro.', 400, null, true)
  }
  const usuario = req.user?.collection === 'users' && pessoas.includes(req.user.id) ? req.user.id : null
  const pagoAntes = Boolean(originalDoc?.pagoEm)
  const pagoAgora = 'pagoEm' in data ? Boolean(data.pagoEm) : pagoAntes
  const pedido = 'pagoPor' in data ? idDe(data.pagoPor) : idDe(originalDoc?.pagoPor)
  const pagoPor = !pagoAgora ? null : pedido ?? (pagoAntes ? null : usuario)
  const lancadoPor = operation === 'create' ? usuario : idDe(originalDoc?.lancadoPor)
  return { ...data, pagoPor, lancadoPor }
}

const recusar = () => new APIError('Este lançamento é pessoal do seu par. Só quem é dono pode alterar ou excluir.', 403, null, true)

// Quem vê só o valor não pode editar: o formulário gravaria a descrição trocada no lugar da verdadeira.
export const protegerPessoal: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  if (operation === 'update' && await pessoalDeOutro(req, originalDoc?.dono)) throw recusar()
  return data
}

export const protegerPessoalAoExcluir: CollectionBeforeDeleteHook = async ({ id, req }) => {
  if (!req.user || isDev(req.user)) return
  const doc = await req.payload.findByID({ collection: 'lancamentos-financeiros', id, depth: 0, overrideAccess: true, req, disableErrors: true, select: { dono: true } })
  if (doc && await pessoalDeOutro(req, doc.dono)) throw recusar()
}

/** "Só o valor": a descrição e a observação do lançamento pessoal não saem do servidor para o par. */
export const esconderPessoal: CollectionAfterReadHook = async ({ doc, req }) => {
  const dono = await pessoalDeOutro(req, doc.dono)
  if (!dono) return doc
  return { ...doc, descricao: `${doc.tipo === 'receber' ? 'Entrada' : 'Gasto'} pessoal de ${dono.nome}`, observacao: null }
}
