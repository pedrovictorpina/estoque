import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import { ambiente, login, parametros, pedidoJson, prepararPayload, token } from './apoio'
import { demoEmails } from '../src/scripts/seed-demo'

prepararPayload()

const SENHA = 'senha-de-teste-1'

/** Conta de cliente temporária, apagada no fim do teste. */
async function contaTemporaria(t: { after: (fn: () => Promise<void>) => void }, dados: Record<string, unknown> = {}) {
  const email = `conta-${randomUUID().slice(0, 8)}@estoque.test`
  const dev = await login(demoEmails.dev)
  const conta = await ambiente.payload.create({ collection: 'users', overrideAccess: false, user: dev, data: { email, password: SENHA, role: 'admin', tenants: [], ...dados } })
  t.after(async () => { await ambiente.payload.delete({ collection: 'users', where: { id: { equals: conta.id } } }) })
  return conta
}

const entra = (email: string, password: string) => ambiente.payload.login({ collection: 'users', data: { email, password } }).then(() => true, () => false)

test('REST de usuários: o cliente não troca o próprio e-mail nem a senha; o Dev troca', async (t) => {
  const { PATCH, POST } = await import('../src/app/(payload)/api/[...slug]/route')
  const conta = await contaTemporaria(t)
  const jwtCliente = await token(conta.email, SENHA)
  const jwtDev = await token(demoEmails.dev)
  const rest = (jwt: string, corpo: object) => PATCH(pedidoJson(`/api/users/${conta.id}`, corpo, { jwt, method: 'PATCH' }), parametros({ slug: ['users', String(conta.id)] }))

  const novoEmail = `trocado-${randomUUID().slice(0, 8)}@estoque.test`
  assert.equal((await rest(jwtCliente, { email: novoEmail })).status, 403)
  assert.equal((await rest(jwtCliente, { password: 'senha-trocada-2' })).status, 403)
  const salva = await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })
  assert.equal(salva.email, conta.email)
  assert.ok(await entra(conta.email, SENHA), 'a senha continua a mesma')
  assert.ok(!await entra(conta.email, 'senha-trocada-2'))

  // Nem pela API local com o usuário do cliente o e-mail muda.
  await assert.rejects(
    ambiente.payload.update({ collection: 'users', id: conta.id, data: { email: novoEmail }, overrideAccess: false, user: { ...salva, collection: 'users' } }),
    { name: 'Forbidden' },
  )

  const resposta = await rest(jwtDev, { email: novoEmail, password: 'senha-do-dev-3' })
  assert.equal(resposta.status, 200, JSON.stringify(await resposta.clone().json()))
  assert.equal((await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })).email, novoEmail)
  assert.ok(await entra(novoEmail, 'senha-do-dev-3'))

  // Scripts do servidor (API local sem usuário) ainda trocam o e-mail.
  const doScript = await ambiente.payload.update({ collection: 'users', id: conta.id, data: { email: conta.email } })
  assert.equal(doScript.email, conta.email)

  // "Esqueci a senha" público fica fechado; pela API local gera o token.
  const esqueci = await POST(pedidoJson('/api/users/forgot-password', { email: conta.email }), parametros({ slug: ['users', 'forgot-password'] }))
  assert.equal(esqueci.status, 403)
  const { createLocalReq } = await import('payload')
  await assert.rejects(
    ambiente.payload.forgotPassword({ collection: 'users', data: { email: conta.email }, disableEmail: true, req: await createLocalReq({ req: { payloadAPI: 'REST' } }, ambiente.payload) }),
    { name: 'Forbidden' },
  )
  const tokenDeRedefinicao = await ambiente.payload.forgotPassword({ collection: 'users', data: { email: conta.email }, disableEmail: true })
  assert.equal(typeof tokenDeRedefinicao, 'string')
  assert.ok(tokenDeRedefinicao.length > 10)
})

test('api/minha-conta: confere a senha atual, o primeiro acesso, o login e a origem', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/minha-conta/route')
  const conta = await contaTemporaria(t)
  const jwt = await token(conta.email, SENHA)
  const enviar = (corpo: object, opcoes: Parameters<typeof pedidoJson>[2] = { jwt }) => POST(pedidoJson('/api/minha-conta', corpo, opcoes))

  const errada = await enviar({ acao: 'senha', atual: 'nao-e-esta', nova: 'senha-nova-123' })
  assert.equal(errada.status, 400)
  assert.match((await errada.json()).error, /não confere/)
  assert.ok(await entra(conta.email, SENHA), 'senha mantida')
  assert.ok(!await entra(conta.email, 'senha-nova-123'))

  assert.equal((await enviar({ acao: 'primeira-senha', nova: 'senha-nova-123' })).status, 400, 'sem trocarSenha não há primeiro acesso')
  assert.equal((await enviar({ acao: 'senha', atual: SENHA, nova: 'curta' })).status, 400)
  assert.equal((await enviar({ acao: 'pedir-email', email: 'invalido' })).status, 400)
  assert.equal((await enviar({ acao: 'qualquer' })).status, 400)
  assert.equal((await enviar({ acao: 'pedir-email', email: 'x@estoque.test' }, {})).status, 401, 'sem login')
  assert.equal((await enviar({ acao: 'pedir-email', email: 'x@estoque.test' }, { jwt, headers: { Origin: 'https://site-malicioso.example' } })).status, 403)

  const pedido = `pedido-${randomUUID().slice(0, 8)}@estoque.test`
  const resposta = await enviar({ acao: 'pedir-email', email: `  ${pedido.toUpperCase()} ` })
  assert.equal(resposta.status, 200)
  assert.deepEqual(await resposta.json(), { emailSolicitado: pedido })
  const salva = await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })
  assert.equal(salva.emailSolicitado, pedido)
  assert.equal(salva.email, conta.email, 'o e-mail só muda quando o Dev confirmar')

  const trocada = await enviar({ acao: 'senha', atual: SENHA, nova: 'senha-nova-123' })
  assert.equal(trocada.status, 200)
  assert.ok(await entra(conta.email, 'senha-nova-123'))
})

test('api/minha-conta: primeiro acesso cria a senha, desmarca a flag e devolve o cookie', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/minha-conta/route')
  const conta = await contaTemporaria(t, { trocarSenha: true })
  const jwt = await token(conta.email, SENHA)
  const resposta = await POST(pedidoJson('/api/minha-conta', { acao: 'primeira-senha', nova: 'minha-senha-1' }, { jwt }))
  assert.equal(resposta.status, 200, JSON.stringify(await resposta.clone().json()))
  assert.match(resposta.headers.get('Set-Cookie') ?? '', /payload-token=/)
  assert.equal((await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })).trocarSenha, false)
  assert.ok(await entra(conta.email, 'minha-senha-1'))
  assert.ok(!await entra(conta.email, SENHA))
})

test('api/contas/[id]: só o Dev, só contas de cliente, e-mail único e id numérico', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/contas/[id]/route')
  const conta = await contaTemporaria(t)
  const jwtDev = await token(demoEmails.dev)
  const jwtNorte = await token(demoEmails.norte)
  const dev = await login(demoEmails.dev)
  const enviar = (id: string, corpo: object, jwt = jwtDev) => POST(pedidoJson(`/api/contas/${id}`, corpo, { jwt }), parametros({ id }))

  assert.equal((await enviar(String(conta.id), { acao: 'senha', valor: 'senha-alheia-1' }, jwtNorte)).status, 403, 'admin não gerencia contas')
  assert.equal((await enviar(String(dev.id), { acao: 'senha', valor: 'senha-alheia-1' })).status, 403, 'conta Dev fica fora')
  for (const id of ['1e3', '0', '-1', 'abc', '99999999999999999999']) {
    assert.equal((await enviar(id, { acao: 'senha', valor: 'senha-alheia-1' })).status, 400, id)
  }
  assert.equal((await enviar('2147483646', { acao: 'senha', valor: 'senha-alheia-1' })).status, 404)
  assert.equal((await enviar(String(conta.id), { acao: 'email', valor: demoEmails.norte })).status, 400, 'e-mail repetido')
  assert.equal((await enviar(String(conta.id), { acao: 'email', valor: demoEmails.norte.toUpperCase() })).status, 400, 'repetido em maiúsculas')
  assert.equal((await enviar(String(conta.id), { acao: 'senha', valor: 'curta' })).status, 400)
  assert.equal((await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })).email, conta.email)
  assert.ok(await entra(conta.email, SENHA), 'nada mudou com os pedidos recusados')
  assert.ok(await entra(demoEmails.dev, ambiente.password), 'a senha do Dev não mudou')

  const novo = `novo-${randomUUID().slice(0, 8)}@estoque.test`
  await ambiente.payload.update({ collection: 'users', id: conta.id, data: { emailSolicitado: novo }, overrideAccess: true })
  const trocado = await enviar(String(conta.id), { acao: 'email', valor: novo })
  assert.equal(trocado.status, 200)
  const salva = await ambiente.payload.findByID({ collection: 'users', id: conta.id, depth: 0 })
  assert.equal(salva.email, novo)
  assert.equal(salva.emailSolicitado ?? null, null, 'confirmar limpa o pedido do cliente')
})
