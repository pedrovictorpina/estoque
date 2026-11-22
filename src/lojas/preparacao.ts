import type { Payload, PayloadRequest } from 'payload'
import type { Tenant } from '@/payload-types'

export function etapasDaLoja(loja: Pick<Tenant, 'id' | 'logo' | 'logoUrl' | 'cor' | 'corSecundaria'>, comProduto: Set<number>) {
  return [
    { rotulo: 'Logotipo', pronto: Boolean(loja.logo || loja.logoUrl) },
    { rotulo: 'Cores da marca', pronto: Boolean(loja.corSecundaria || loja.cor !== '#155e53') },
    { rotulo: 'Primeiro produto publicado', pronto: comProduto.has(loja.id) },
  ]
}

export async function lojasComProdutoPublicado(payload: Payload, user: PayloadRequest['user'], ids: number[]) {
  if (!ids.length) return new Set<number>()
  const { docs } = await payload.find({
    collection: 'products', depth: 0, pagination: false, overrideAccess: false, user,
    select: { tenant: true }, where: { tenant: { in: ids }, publicado: { equals: true } },
  })
  return new Set(docs.flatMap(({ tenant }) => {
    const id = typeof tenant === 'object' ? tenant?.id : tenant
    return id == null ? [] : [id]
  }))
}
