import config from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import { obterFontes } from '@/lojas/fontes'
import type { Product, Tenant } from '@/payload-types'

const camposLoja = {
  nome: true,
  slug: true,
  descricao: true,
  logoUrl: true,
  logo: true,
  imagemDeFundo: true,
  cor: true,
  corSecundaria: true,
  tema: true,
  fonteDaLoja: true,
} as const

function lojaPublica({ logo, imagemDeFundo, ...loja }: Pick<Tenant, 'id' | keyof typeof camposLoja>) {
  return {
    ...loja,
    fontes: obterFontes(loja.fonteDaLoja),
    logoDaLoja: logo ? `/loja/${encodeURIComponent(loja.slug)}/logo` : undefined,
    fundoDaLoja: imagemDeFundo ? `/loja/${encodeURIComponent(loja.slug)}/fundo` : undefined,
  }
}

function produtoPublico({ id, nome, descricao, precoCentavos, estoque, fotos }: Pick<Product, 'id' | 'nome' | 'descricao' | 'precoCentavos' | 'estoque' | 'fotos'>, loja: { id: number; slug: string }) {
  const caminhoDaLoja = `/loja/${encodeURIComponent(loja.slug)}`
  return {
    id, nome, descricao, precoCentavos, disponivel: estoque > 0,
    fotos: (fotos ?? []).flatMap((foto) => {
      if (!foto || typeof foto !== 'object') return []
      const lojaDaFoto = typeof foto.tenant === 'object' ? foto.tenant?.id : foto.tenant
      if (lojaDaFoto !== loja.id) return []
      const src = `${caminhoDaLoja}/fotos/${foto.id}`
      const larguraDoCartao = foto.sizes?.card?.width
      return [{ id: foto.id, alt: foto.alt, src,
        width: foto.width ?? undefined, height: foto.height ?? undefined,
        // Só fotos com o tamanho cartão gerado entram no srcset; as antigas seguem só com o original.
        srcSet: larguraDoCartao && foto.width ? `${src}?tamanho=card ${larguraDoCartao}w, ${src} ${foto.width}w` : undefined }]
    }),
  }
}

export async function buscarProdutoPublico(slug: string, produtoId: string) {
  if (!/^[1-9]\d*$/.test(produtoId) || !Number.isSafeInteger(Number(produtoId))) return null
  const loja = await buscarLojaDaVitrine(slug)
  if (!loja) return null
  const payload = await getPayload({ config })
  const { docs: [produto] } = await payload.find({
    collection: 'products', depth: 1, limit: 1, overrideAccess: true,
    select: { nome: true, descricao: true, precoCentavos: true, estoque: true, fotos: true },
    populate: { 'fotos-produtos': { alt: true, width: true, height: true, tenant: true, sizes: { card: { width: true } } } },
    where: { and: [{ id: { equals: Number(produtoId) } }, { tenant: { equals: loja.id } }, { publicado: { equals: true } }] },
  })
  return produto ? { loja: lojaPublica(loja), produto: produtoPublico(produto, loja) } : null
}

export async function listarLojasPublicadas() {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'tenants',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    select: camposLoja,
    sort: 'nome',
    where: { vitrineAtiva: { equals: true }, usaLoja: { not_equals: false } },
  })

  return docs.map(lojaPublica)
}

export type FiltrosVitrine = { busca?: string; categoria?: string; ordem?: string }

/** Loja publicada pelo slug; em `cache()` para o metadata e a página da vitrine lerem uma vez só por pedido. */
export const buscarLojaDaVitrine = cache(async (slug: string) => {
  const payload = await getPayload({ config })
  const { docs: [loja] } = await payload.find({
    collection: 'tenants',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    select: camposLoja,
    where: { slug: { equals: slug }, vitrineAtiva: { equals: true }, usaLoja: { not_equals: false } },
  })
  return loja ?? null
})

export async function buscarVitrine(slug: string, paginaSolicitada = 1, itensSolicitados = 10, filtros: FiltrosVitrine = {}) {
  const loja = await buscarLojaDaVitrine(slug)
  if (!loja) return null
  const payload = await getPayload({ config })

  const itensPorPagina = [10, 25, 50, 100].includes(itensSolicitados) ? itensSolicitados : 10
  const pagina = Number.isSafeInteger(paginaSolicitada) && paginaSolicitada > 0 ? paginaSolicitada : 1
  const busca = (filtros.busca ?? '').trim().slice(0, 120)
  const categoria = /^\d+$/.test(filtros.categoria ?? '') ? filtros.categoria : undefined
  const ordem = filtros.ordem === 'menor-preco' || filtros.ordem === 'maior-preco' ? filtros.ordem : 'nome'
  const condicoes: Where[] = [{ tenant: { equals: loja.id } }, { publicado: { equals: true } }]
  if (busca) condicoes.push({ or: [{ nome: { like: busca } }, { descricao: { like: busca } }] })
  if (categoria) condicoes.push({ categoria: { equals: categoria } })
  const filtro: Where = { and: condicoes }
  const [categorias, { totalDocs }] = await Promise.all([
    payload.find({
      collection: 'categorias', depth: 0, overrideAccess: true, pagination: false,
      select: { nome: true }, sort: 'nome', where: { tenant: { equals: loja.id } },
    }),
    payload.count({ collection: 'products', overrideAccess: true, where: filtro }),
  ])
  const paginaValida = Math.min(pagina, Math.max(1, Math.ceil(totalDocs / itensPorPagina)))
  const consulta = {
    collection: 'products' as const,
    depth: 1 as const,
    overrideAccess: true as const,
    limit: itensPorPagina,
    select: { nome: true, descricao: true, precoCentavos: true, estoque: true, fotos: true } as const,
    populate: { 'fotos-produtos': { alt: true, width: true, height: true, tenant: true, sizes: { card: { width: true } } } } as const,
    sort: ordem === 'menor-preco' ? ['precoCentavos', 'nome', 'id'] : ordem === 'maior-preco' ? ['-precoCentavos', 'nome', 'id'] : ['nome', 'id'],
    where: filtro,
  }
  const resultado = await payload.find({ ...consulta, page: paginaValida })

  return {
    loja: lojaPublica(loja),
    categorias: categorias.docs,
    filtros: { busca, categoria: categoria ?? '', ordem },
    paginacao: { pagina: resultado.page ?? 1, totalPaginas: resultado.totalPages, totalProdutos: resultado.totalDocs, itensPorPagina },
    produtos: resultado.docs.map((produto) => produtoPublico(produto, loja)),
  }
}
