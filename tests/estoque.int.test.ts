import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import { ambiente, login, parametros, pedidoJson, prepararPayload, token } from './apoio'
import { demoEmails } from '../src/scripts/seed-demo'

prepararPayload()

type Depois = { after: (fn: () => Promise<void>) => void }

/** Loja temporária; produtos e movimentações dela são apagados no fim do teste. */
async function lojaTemporaria(t: Depois, dados: Record<string, unknown> = {}) {
  const { payload } = ambiente
  const id = randomUUID().slice(0, 8)
  const loja = await payload.create({ collection: 'tenants', data: { nome: `Estoque QA ${id}`, slug: `estoque-qa-${id}`, cor: '#155e53', tema: 'claro', ...dados } })
  t.after(async () => {
    await payload.delete({ collection: 'products', where: { tenant: { equals: loja.id } } })
    await payload.delete({ collection: 'movimentacoes-estoque', where: { tenant: { equals: loja.id } } })
    await payload.delete({ collection: 'fotos-produtos', where: { tenant: { equals: loja.id } } })
    await payload.delete({ collection: 'tenants', id: loja.id })
  })
  return loja
}

const movimentos = async (produtoId: number) => (await ambiente.payload.find({
  collection: 'movimentacoes-estoque', depth: 0, pagination: false, sort: 'id', where: { produtoId: { equals: produtoId } },
})).docs.map(({ tenant, tipo, saldoAnterior, saldoNovo, motivo }) => ({ tenant: typeof tenant === 'object' ? tenant.id : tenant, tipo, saldoAnterior, saldoNovo, motivo }))

test('mudar a loja do produto gera saída na antiga e entrada na nova; excluir com saldo gera saída até 0', async (t) => {
  const { payload } = ambiente
  const dev = await login(demoEmails.dev)
  const origem = await lojaTemporaria(t)
  const destino = await lojaTemporaria(t)
  const produto = await payload.create({ collection: 'products', overrideAccess: false, user: dev, data: { nome: 'Transferido QA', precoCentavos: 100, estoque: 5, tenant: origem.id } })
  t.after(async () => { await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: produto.id } } }) })

  await payload.update({ collection: 'products', id: produto.id, overrideAccess: false, user: dev, data: { tenant: destino.id } })
  assert.deepEqual((await movimentos(produto.id)).map(({ tenant, tipo, saldoAnterior, saldoNovo }) => [tenant, tipo, saldoAnterior, saldoNovo]), [
    [origem.id, 'inicial', 0, 5],
    [origem.id, 'saida', 5, 0],
    [destino.id, 'entrada', 0, 5],
  ])

  await payload.delete({ collection: 'products', id: produto.id, overrideAccess: false, user: dev })
  const depois = await movimentos(produto.id)
  assert.equal(depois.length, 4)
  assert.deepEqual(depois.at(-1), { tenant: destino.id, tipo: 'saida', saldoAnterior: 5, saldoNovo: 0, motivo: 'Exclusão do produto' })

  // Sem saldo, a exclusão não gera movimento além do inicial.
  const vazio = await payload.create({ collection: 'products', data: { nome: 'Sem saldo QA', precoCentavos: 100, estoque: 0, tenant: origem.id } })
  await payload.delete({ collection: 'products', id: vazio.id })
  assert.deepEqual((await movimentos(vazio.id)).map(({ tipo }) => tipo), ['inicial'])
})

test('api/estoque/movimentacoes: valida a entrada e ajuste para o mesmo saldo não gera movimento', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/estoque/movimentacoes/route')
  const { payload } = ambiente
  const norte = await login(demoEmails.norte)
  const jwt = await token(demoEmails.norte)
  const loja = norte.tenants?.[0]?.tenant
  const produto = await payload.create({ collection: 'products', data: { nome: 'Movimento QA', precoCentavos: 100, estoque: 3, tenant: typeof loja === 'object' ? loja.id : loja as number } })
  t.after(async () => {
    await payload.delete({ collection: 'products', id: produto.id })
    await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: produto.id } } })
  })
  const enviar = (corpo: object, opcoes: Parameters<typeof pedidoJson>[2] = { jwt }) => POST(pedidoJson('/api/estoque/movimentacoes', corpo, opcoes))
  const valido = { produtoId: produto.id, tipo: 'entrada', quantidade: 2, motivo: 'Compra' }

  for (const [nome, corpo] of [
    ['quantidade 0', { ...valido, quantidade: 0 }],
    ['quantidade negativa', { ...valido, quantidade: -1 }],
    ['quantidade fracionada', { ...valido, quantidade: 1.5 }],
    ['motivo de 251 caracteres', { ...valido, motivo: 'x'.repeat(251) }],
    ['motivo só com espaços', { ...valido, motivo: '   ' }],
    ['tipo desconhecido', { ...valido, tipo: 'inicial' }],
    ['produto em texto', { ...valido, produtoId: String(produto.id) }],
  ] as const) {
    assert.equal((await enviar(corpo)).status, 400, nome)
  }
  assert.equal((await enviar(valido, {})).status, 401, 'sem login')
  assert.equal((await enviar(valido, { jwt, headers: { Origin: 'https://site-malicioso.example' } })).status, 403)
  assert.equal((await enviar({ ...valido, tipo: 'saida', quantidade: 99 })).status, 409)
  assert.deepEqual((await movimentos(produto.id)).map(({ tipo }) => tipo), ['inicial'], 'nada gravado pelos pedidos recusados')

  const motivo250 = { ...valido, motivo: 'm'.repeat(250) }
  const entrada = await enviar(motivo250)
  assert.equal(entrada.status, 200)
  assert.deepEqual(await entrada.json(), { produtoId: produto.id, saldo: 5 })

  const mesmo = await enviar({ ...valido, tipo: 'ajuste', quantidade: 5 })
  assert.equal(mesmo.status, 200)
  assert.deepEqual(await mesmo.json(), { produtoId: produto.id, saldo: 5 })
  assert.deepEqual((await movimentos(produto.id)).map(({ tipo, saldoNovo }) => [tipo, saldoNovo]), [['inicial', 3], ['entrada', 5]])

  assert.equal((await enviar({ ...valido, tipo: 'ajuste', quantidade: 0 })).status, 200, 'ajuste aceita zerar')
  assert.equal((await payload.findByID({ collection: 'products', id: produto.id })).estoque, 0)
})

test('relatório do estoque: saldo de abertura vem das movimentações anteriores ao início, no dia de Brasília', async (t) => {
  const { obterRelatorio } = await import('../src/estoque/painel/dados')
  const { payload } = ambiente
  const dev = await login(demoEmails.dev)
  const loja = await lojaTemporaria(t)
  let ultimo = 0
  const mover = (produtoId: number, tipo: 'inicial' | 'entrada' | 'saida' | 'ajuste', saldoNovo: number, ocorridoEm: string) => {
    const saldoAnterior = tipo === 'inicial' ? 0 : ultimo
    ultimo = saldoNovo
    return payload.create({ collection: 'movimentacoes-estoque', overrideAccess: true, data: {
      tenant: loja.id, produtoId, produtoNome: `Produto ${produtoId}`, tipo, saldoAnterior, saldoNovo, quantidade: saldoNovo - saldoAnterior,
      ocorridoEm, operador: 'qa@estoque.test', motivo: 'Relatório QA',
    } })
  }
  // Produto A: abre com 10, chega a 15 às 23h de 09/03 em Brasília (02h UTC de 10/03) e fecha o período em 25.
  await mover(1, 'inicial', 10, '2026-03-01T12:00:00.000Z')
  await mover(1, 'entrada', 15, '2026-03-10T02:00:00.000Z')
  await mover(1, 'entrada', 20, '2026-03-10T03:00:00.000Z')
  await mover(1, 'saida', 18, '2026-03-12T12:00:00.000Z')
  await mover(1, 'ajuste', 25, '2026-03-13T02:30:00.000Z')
  await mover(1, 'entrada', 30, '2026-03-13T03:00:00.000Z')
  // Produto B: só existe antes do período e entra no saldo inicial e no final.
  await mover(2, 'inicial', 4, '2026-02-15T12:00:00.000Z')
  // Produto C: nasce depois do período e fica fora.
  await mover(3, 'inicial', 100, '2026-04-01T12:00:00.000Z')

  const relatorio = await obterRelatorio(payload, dev, { loja: String(loja.id), inicio: '2026-03-10', fim: '2026-03-12' })
  assert.deepEqual(relatorio.movimentos.map(({ tipo, saldoNovo }) => [tipo, saldoNovo]), [['entrada', 20], ['saida', 18], ['ajuste', 25]])
  assert.deepEqual(relatorio.resumo, { saldoInicial: 19, saldoCadastrado: 0, entradas: 5, saidas: 2, ajustes: 7, saldoFinal: 29 })
  assert.equal(relatorio.coberturaDesde, '2026-02-15')

  const antes = await obterRelatorio(payload, dev, { loja: String(loja.id), inicio: '2026-03-01', fim: '2026-03-01' })
  assert.deepEqual(antes.resumo, { saldoInicial: 4, saldoCadastrado: 10, entradas: 0, saidas: 0, ajustes: 0, saldoFinal: 14 })

  const norte = await login(demoEmails.norte)
  await assert.rejects(obterRelatorio(payload, norte, { loja: String(loja.id), inicio: '2026-03-10', fim: '2026-03-12' }), { status: 403 })
  await assert.rejects(obterRelatorio(payload, dev, { loja: String(loja.id), inicio: '2026-03-12', fim: '2026-03-10' }), { status: 400 })
})

test('rota de foto da vitrine: só fotos de produtos publicados da própria loja com vitrine e loja ativas', async (t) => {
  const { GET } = await import('../src/app/(vitrine)/loja/[slug]/fotos/[id]/route')
  const { default: sharp } = await import('sharp')
  const { payload } = ambiente
  const loja = await lojaTemporaria(t, { vitrineAtiva: true })
  const outra = await lojaTemporaria(t, { vitrineAtiva: true })
  async function foto(tenant: number) {
    const data = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#c2994c' } }).webp().toBuffer()
    return payload.create({ collection: 'fotos-produtos', data: { alt: 'QA', tenant }, file: { data, name: `${randomUUID()}.webp`, mimetype: 'image/webp', size: data.length } })
  }
  const publicada = await foto(loja.id)
  const rascunho = await foto(loja.id)
  const alheia = await foto(outra.id)
  const produto = (tenant: number, fotos: number[], publicado: boolean) => payload.create({ collection: 'products', data: { nome: 'Foto QA', precoCentavos: 100, estoque: 1, publicado, tenant, fotos } })
  await produto(loja.id, [publicada.id], true)
  await produto(loja.id, [rascunho.id], false)
  await produto(outra.id, [alheia.id], true)

  const pedir = (slug: string, id: string | number, busca = '') => GET(new Request(`http://localhost:3018/loja/${slug}/fotos/${id}${busca}`), parametros({ slug, id: String(id) }))

  const ok = await pedir(loja.slug, publicada.id)
  assert.equal(ok.status, 200)
  assert.equal(ok.headers.get('Content-Type'), 'image/webp')
  assert.match(ok.headers.get('Cache-Control') ?? '', /^public, max-age=\d+/)
  assert.equal(ok.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.ok((await ok.arrayBuffer()).byteLength > 0)
  assert.equal((await pedir(loja.slug, publicada.id, '?tamanho=card')).status, 200)
  assert.equal((await pedir(outra.slug, alheia.id)).status, 200)

  const naoEncontradas: [string, Response][] = [
    ['produto não publicado', await pedir(loja.slug, rascunho.id)],
    ['foto de outra loja', await pedir(loja.slug, alheia.id)],
    ['loja inexistente', await pedir('loja-que-nao-existe', publicada.id)],
  ]
  for (const id of ['abc', '0', '-1', '1e3', '99999999999999999999']) naoEncontradas.push([`id ${id}`, await pedir(loja.slug, id)])
  for (const [caso, resposta] of naoEncontradas) {
    assert.equal(resposta.status, 404, caso)
    assert.equal(resposta.headers.get('Cache-Control'), 'no-store', caso)
  }

  await payload.update({ collection: 'tenants', id: loja.id, data: { vitrineAtiva: false } })
  assert.equal((await pedir(loja.slug, publicada.id)).status, 404, 'vitrine desligada')
  await payload.update({ collection: 'tenants', id: loja.id, data: { vitrineAtiva: true, usaLoja: false } })
  assert.equal((await pedir(loja.slug, publicada.id)).status, 404, 'loja sem o módulo de loja')
  await payload.update({ collection: 'tenants', id: loja.id, data: { usaLoja: true } })
  assert.equal((await pedir(loja.slug, publicada.id)).status, 200)
})
