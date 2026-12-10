import { Forbidden, type Access, type CollectionBeforeChangeHook, type Payload, type PayloadRequest } from 'payload'

import { funcionarioComAcesso } from '../acessos/autenticacao'
import { financeiroLiberado, type Financeiro } from '../financeiro/assinatura'
import { isDev } from '../acessos/papeis'

export type Modulo = 'loja' | 'financeiro'

type Usuario = PayloadRequest['user']

function idsDasLojas(user: Usuario): number[] {
  if (user?.collection !== 'users') return []
  return (user.tenants ?? []).flatMap(({ tenant }) => {
    const id = typeof tenant === 'object' ? tenant?.id : tenant
    return typeof id === 'number' ? [id] : []
  })
}

export const usaLoja = (loja: { usaLoja?: boolean | null }) => loja.usaLoja !== false

/** Lojas vinculadas ao usuário que têm o módulo contratado; o Dev usa todas. */
export async function lojasComModulo(payload: Payload, user: Usuario, modulo: Modulo, req?: PayloadRequest): Promise<number[] | 'todas'> {
  if (isDev(user)) return 'todas'
  if (user?.collection !== 'users') return []
  const ids = idsDasLojas(user)
  if (!ids.length) return []
  const { docs } = await payload.find({
    collection: 'tenants', depth: 0, limit: ids.length, pagination: false, overrideAccess: true, req,
    select: { usaLoja: true, financeiro: true },
    where: { id: { in: ids } },
  })
  return docs.filter((loja) => modulo === 'loja' ? usaLoja(loja) : financeiroLiberado(loja.financeiro as Financeiro)).map(({ id }) => id)
}

async function lojasLiberadas(req: PayloadRequest, modulo: Modulo) {
  if (!await funcionarioComAcesso(req)) return []
  return lojasComModulo(req.payload, req.user, modulo, req)
}

/** Access que limita a collection às lojas com o módulo. */
export const acessoDoModulo = (modulo: Modulo): Access => async ({ req }) => {
  const lojas = await lojasLiberadas(req, modulo)
  if (lojas === 'todas') return true
  return lojas.length ? { tenant: { in: lojas } } : false
}

/** Access de criação: create não aceita filtro, então a loja é conferida em exigirModulo. */
export const podeCriarNoModulo = (modulo: Modulo): Access => async ({ req }) => {
  const lojas = await lojasLiberadas(req, modulo)
  return lojas === 'todas' || lojas.length > 0
}

export const exigirModulo = (modulo: Modulo): CollectionBeforeChangeHook => async ({ data, originalDoc, req }) => {
  // Sem usuário só chegam operações internas do servidor; pedidos externos já são barrados pelo access.
  if (!req.user) return data
  const lojas = await lojasComModulo(req.payload, req.user, modulo, req)
  if (lojas === 'todas') return data
  const tenant = data.tenant ?? originalDoc?.tenant
  const id = typeof tenant === 'object' && tenant ? tenant.id : tenant
  if (!lojas.includes(id)) throw new Forbidden(req.t)
  return data
}
