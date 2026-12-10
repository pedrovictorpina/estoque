import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import { accessDenied, ambiente, login, lojaDe, parametros, pedidoJson, prepararPayload, token } from './apoio'
import { demoEmails } from '../src/scripts/seed-demo'

prepararPayload()

test('o cliente não liga o próprio financeiro numa loja sem o módulo', async (t) => {
  const { payload } = ambiente
  const id = randomUUID().slice(0, 8)
  const loja = await payload.create({ collection: 'tenants', data: { nome: `Sem financeiro ${id}`, slug: `sem-financeiro-${id}`, cor: '#155e53', tema: 'claro' } })
  const email = `sem-financeiro-${id}@estoque.test`
  const conta = await payload.create({ collection: 'users', data: { email, password: ambiente.password, role: 'admin', tenants: [{ tenant: loja.id }] } })
  t.after(async () => {
    await payload.delete({ collection: 'lancamentos-financeiros', where: { tenant: { equals: loja.id } } })
    await payload.delete({ collection: 'users', id: conta.id })
    await payload.delete({ collection: 'tenants', id: loja.id })
  })
  const cliente = await login(email)
  const lancamento = { tipo: 'receber' as const, descricao: 'Venda QA', valorCentavos: 1500, vencimento: '2026-12-10', tenant: loja.id }

  // O grupo `financeiro` é só do Dev: o update do cliente não falha, mas ignora o campo.
  await payload.update({ collection: 'tenants', id: loja.id, overrideAccess: false, user: cliente, data: { financeiro: { ativo: true, ate: '2099-01-01', tipoDeValor: 'cortesia' } } })
  const salva = await payload.findByID({ collection: 'tenants', id: loja.id, depth: 0 })
  assert.notEqual(salva.financeiro?.ativo, true)
  assert.equal(salva.financeiro?.ativadoEm ?? null, null)
  await assert.rejects(payload.create({ collection: 'lancamentos-financeiros', data: lancamento, overrideAccess: false, user: cliente }), accessDenied)
  await assert.rejects(payload.find({ collection: 'lancamentos-financeiros', overrideAccess: false, user: cliente }), accessDenied)

  // Pela REST, o mesmo.
  const { PATCH } = await import('../src/app/(payload)/api/[...slug]/route')
  const jwt = await token(email)
  await PATCH(pedidoJson(`/api/tenants/${loja.id}`, { financeiro: { ativo: true } }, { jwt, method: 'PATCH' }), parametros({ slug: ['tenants', String(loja.id)] }))
  assert.notEqual((await payload.findByID({ collection: 'tenants', id: loja.id, depth: 0 })).financeiro?.ativo, true)
})

test('assistente: loja alheia é recusada antes da chave, sem chave dá 503', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/financeiro/assistente/[loja]/route')
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  const lojaNorte = lojaDe(norte)
  const lojaSul = lojaDe(sul)
  const jwtNorte = await token(demoEmails.norte)
  const jwtDev = await token(demoEmails.dev)
  const chaves = { ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN: process.env.ANTHROPIC_AUTH_TOKEN }
  t.after(() => {
    for (const [nome, valor] of Object.entries(chaves)) {
      if (valor === undefined) delete process.env[nome]
      else process.env[nome] = valor
    }
  })
  delete process.env.ANTHROPIC_API_KEY
  delete process.env.ANTHROPIC_AUTH_TOKEN
  const perguntar = (loja: number | string, jwt?: string, corpo: unknown = { mensagem: 'Oi' }) =>
    POST(pedidoJson(`/api/financeiro/assistente/${loja}`, corpo, { jwt }), parametros({ loja: String(loja) }))

  assert.equal((await perguntar(lojaSul, jwtNorte)).status, 403, 'loja de outro cliente')
  assert.equal((await perguntar(lojaNorte, jwtNorte)).status, 403, 'loja do cliente sem o financeiro liberado')
  assert.equal((await perguntar(lojaNorte)).status, 401)
  assert.equal((await perguntar('1e3', jwtDev)).status, 400)
  const semChave = await perguntar(lojaNorte, jwtDev)
  assert.equal(semChave.status, 503)
  assert.match((await semChave.json()).error, /não foi ativado/)

  // Com uma chave qualquer, o corpo é recusado antes de qualquer chamada à API.
  process.env.ANTHROPIC_API_KEY = 'chave-de-teste-nao-usada'
  assert.equal((await perguntar(2147483646, jwtDev)).status, 404)
  assert.equal((await perguntar(lojaNorte, jwtDev, {})).status, 400, 'sem mensagem nem anexo')
})

test('assistente: corpo acima do teto responde 413 sem ler o resto', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/financeiro/assistente/[loja]/route')
  const lojaNorte = lojaDe(await login(demoEmails.norte))
  const jwtDev = await token(demoEmails.dev)
  const chave = process.env.ANTHROPIC_API_KEY
  t.after(() => { if (chave === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = chave })
  process.env.ANTHROPIC_API_KEY = 'chave-de-teste-nao-usada'

  const MiB = new Uint8Array(1024 * 1024).fill(0x20)
  let enviados = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controle) {
      if (enviados++ < 40) controle.enqueue(MiB)
      else controle.close()
    },
  }, { highWaterMark: 0 })
  const pedido = new Request(`http://localhost:3018/api/financeiro/assistente/${lojaNorte}`, {
    method: 'POST', body, duplex: 'half', headers: { 'Content-Type': 'application/json', Authorization: `JWT ${jwtDev}` },
  } as RequestInit)
  const resposta = await POST(pedido, parametros({ loja: String(lojaNorte) }))
  assert.equal(resposta.status, 413)
  assert.ok(enviados <= 36, 'para de ler logo depois do teto de 34 MiB')
})
