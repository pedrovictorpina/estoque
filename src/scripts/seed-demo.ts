import { pathToFileURL } from 'node:url'

import nextEnv from '@next/env'
import type { Payload } from 'payload'

import { criarPlanosSugeridos } from '../planos/servidor'

export const demoEmails = {
  dev: 'dev@dev.com',
  norte: 'admin.norte@estoque.test',
  sul: 'admin.sul@estoque.test',
}

const demoShops = [
  {
    shop: {
      nome: 'Ateliê Norte',
      slug: 'atelie-norte',
      descricao: 'Cerâmica de pequena escala para os rituais do dia a dia.',
      cor: '#9a452e',
      tema: 'claro',
      vitrineAtiva: true,
    },
    email: demoEmails.norte,
    products: [
      { nome: 'Xícara Aurora', descricao: 'Cerâmica esmaltada para o café da manhã.', precoCentavos: 5800, estoque: 12, publicado: true },
      { nome: 'Vaso Brisa', descricao: 'Peça torneada à mão para flores secas.', precoCentavos: 12300, estoque: 0, publicado: true },
      { nome: 'Rascunho Norte', precoCentavos: 3900, estoque: 0, publicado: false },
    ],
  },
  {
    shop: {
      nome: 'Casa Sul',
      slug: 'casa-sul',
      descricao: 'Peças têxteis e de fibras naturais para a casa.',
      cor: '#8cb398',
      tema: 'escuro',
      vitrineAtiva: true,
    },
    email: demoEmails.sul,
    products: [
      { nome: 'Manta Horizonte', descricao: 'Manta de algodão com franjas tecidas à mão.', precoCentavos: 18900, estoque: 9, publicado: true },
      { nome: 'Cesto Trama', descricao: 'Cesto de fibras naturais para organizar o dia a dia.', precoCentavos: 9700, estoque: 7, publicado: true },
    ],
  },
] as const

export function loadDemoSettings() {
  nextEnv.loadEnvConfig(process.cwd(), true)

  const database = URL.parse(process.env.DATABASE_URL ?? '')
  const localHosts = ['localhost', '127.0.0.1', '[::1]']

  if (
    process.env.NODE_ENV === 'production' ||
    process.env.ESTOQUE_DEMO_LOCAL !== '1' ||
    !database ||
    !['postgres:', 'postgresql:'].includes(database.protocol) ||
    !localHosts.includes(database.hostname) ||
    database.port !== '55487' ||
    database.pathname !== '/estoque_demo' ||
    database.search ||
    database.hash
  ) {
    throw new Error('Use ESTOQUE_DEMO_LOCAL=1 e o banco local estoque_demo na porta 55487, sem parâmetros na URL.')
  }

  const password = process.env.ESTOQUE_DEMO_PASSWORD
  if (!password || password.length < 8) {
    throw new Error('Defina ESTOQUE_DEMO_PASSWORD com pelo menos 8 caracteres.')
  }

  // O cliente de hot reload pode manter o processo CLI aberto quando o Next está rodando.
  process.env.DISABLE_PAYLOAD_HMR = 'true'
  return { password }
}

export async function ensureDemoData(payload: Payload, password: string) {
  await criarPlanosSugeridos(payload)
  const dev = await payload.find({ collection: 'users', where: { email: { equals: demoEmails.dev } }, limit: 1 })
  if (!dev.docs.length) {
    await payload.create({ collection: 'users', data: { email: demoEmails.dev, password, role: 'dev' } })
  }

  for (const { shop, email, products } of demoShops) {
    const existing = await payload.find({ collection: 'tenants', where: { slug: { equals: shop.slug } }, limit: 1 })
    const tenant = existing.docs[0] ?? await payload.create({ collection: 'tenants', data: shop })

    const admin = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1 })
    if (!admin.docs.length) {
      await payload.create({
        collection: 'users',
        data: { email, password, role: 'admin', tenants: [{ tenant: tenant.id }] },
      })
    }

    for (const product of products) {
      const existingProduct = await payload.find({
        collection: 'products',
        where: { tenant: { equals: tenant.id }, nome: { equals: product.nome } },
        limit: 1,
      })
      if (!existingProduct.docs.length) {
        await payload.create({ collection: 'products', data: { ...product, tenant: tenant.id } })
      }
    }
  }
}

async function seedDemo() {
  const { password } = loadDemoSettings()
  const { getPayload } = await import('payload')
  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })

  try {
    await ensureDemoData(payload, password)
    console.log('Lojas de demonstração prontas: Ateliê Norte e Casa Sul.')
  } finally {
    await payload.destroy()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // shortcut: o adaptador mantém uma conexão aberta após destroy(), remova quando ele encerrar o pool.
  seedDemo().then(
    () => process.exit(0),
    (error: unknown) => process.stderr.write(
      `${error instanceof Error ? error.message : 'Falha ao preparar as lojas de demonstração.'}\n`,
      () => process.exit(1),
    ),
  )
}
