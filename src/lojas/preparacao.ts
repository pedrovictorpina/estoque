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
  // shortcut: uma consulta de um produto por loja (as telas listam poucas lojas), trocar por SELECT DISTINCT com o mesmo filtro de acesso se passar de centenas
  const comProduto = await Promise.all(ids.map(async (id) => {
    const { docs } = await payload.find({
      collection: 'products', depth: 0, limit: 1, pagination: false, overrideAccess: false, user,
      select: {}, where: { tenant: { equals: id }, publicado: { equals: true } },
    })
    return docs.length ? [id] : []
  }))
  return new Set(comProduto.flat())
}
