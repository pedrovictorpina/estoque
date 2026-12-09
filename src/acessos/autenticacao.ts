import { AuthenticationError, Forbidden, type CollectionAfterReadHook, type CollectionBeforeLoginHook, type CollectionRefreshHook, type PayloadRequest } from 'payload'

import type { User } from '../payload-types'
import { situacaoDoAcesso } from './datas'

type Conta = Pick<User, 'role' | 'acessoLimitado' | 'acessoAte' | 'acessoSuspenso'>

export function contaLiberada(conta: Conta) {
  if (conta.role === 'dev') return true
  const situacao = situacaoDoAcesso(conta)
  return situacao !== 'expirado' && situacao !== 'suspenso'
}

export async function funcionarioComAcesso(req: PayloadRequest): Promise<boolean> {
  const usuario = req.user
  if (usuario?.collection !== 'users') return false
  if (usuario.role === 'dev') return true
  if (usuario.role !== 'admin') return false
  if (req.payloadAPI !== 'local') return contaLiberada(usuario)

  const conta = await req.payload.db.findOne<Conta & { id: number }>({
    collection: 'users', req,
    select: { role: true, acessoLimitado: true, acessoAte: true, acessoSuspenso: true },
    where: { id: { equals: usuario.id } },
  })
  return conta?.role === 'admin' && contaLiberada(conta)
}

export const verificarLogin: CollectionBeforeLoginHook = ({ req, user }) => {
  if (!contaLiberada(user)) throw new AuthenticationError(req.t)
}

export const verificarRenovacaoDaSessao: CollectionRefreshHook = ({ args, user }) => {
  if (!contaLiberada(user)) throw new Forbidden(args.req.t)
}

export const filtrarSessoesBloqueadas: CollectionAfterReadHook = ({ doc }) => {
  // O JWT nativo consulta este documento a cada pedido e exige uma sessão correspondente.
  return contaLiberada(doc) ? doc : { ...doc, sessions: [] }
}
