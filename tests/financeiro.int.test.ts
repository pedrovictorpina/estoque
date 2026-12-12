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

/** Loja de casal com o financeiro liberado e as contas pedidas, já vinculadas; tudo some no fim do teste. */
async function prepararCasal(t: { after: (fn: () => Promise<void>) => void }, nomes: string[], privacidade: Record<string, 'tudo' | 'valor'> = {}) {
  const { payload } = ambiente
  const id = randomUUID().slice(0, 8)
  const loja = await payload.create({
    collection: 'tenants',
    data: { nome: `Casa ${id}`, slug: `casa-${id}`, cor: '#155e53', tema: 'claro', usaLoja: false, financeiro: { ativo: true, tipoDeValor: 'cortesia', perfil: 'casal' } },
  })
  const contas = []
  for (const nome of nomes) {
    contas.push(await payload.create({
      collection: 'users',
      data: { email: `${nome}-${id}@estoque.test`, password: ambiente.password, role: 'admin', nome, privacidadeFinanceiro: privacidade[nome] ?? 'tudo', tenants: [{ tenant: loja.id }] },
    }))
  }
  t.after(async () => {
    await payload.delete({ collection: 'lancamentos-financeiros', where: { tenant: { equals: loja.id } } })
    await payload.delete({ collection: 'convites', where: { loja: { equals: loja.id } } })
    await payload.delete({ collection: 'users', where: { 'tenants.tenant': { equals: loja.id } } })
    await payload.delete({ collection: 'tenants', id: loja.id })
  })
  return { loja: loja.id, id, emails: contas.map(({ email }) => email) }
}

test('casal: dono, quem lançou e quem pagou, e "só o valor" vale no servidor', async (t) => {
  const { payload } = ambiente
  const { loja, emails: [emailPedro, emailJuliane] } = await prepararCasal(t, ['Pedro', 'Juliane'], { Juliane: 'valor' })
  const pedro = await login(emailPedro)
  const juliane = await login(emailJuliane)
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const base = { tipo: 'pagar' as const, valorCentavos: 45000, vencimento: '2026-12-20T15:00:00.000Z', tenant: loja }

  const presente = await payload.create({ collection: 'lancamentos-financeiros', depth: 0, overrideAccess: false, user: juliane,
    data: { ...base, descricao: 'Presente de Natal', observacao: 'Relógio', dono: juliane.id } })
  assert.equal(presente.lancadoPor, juliane.id)

  // O Pedro vê o valor, sem nome nem observação, mesmo pedindo só a descrição.
  const visto = await payload.findByID({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: pedro })
  assert.equal(visto.descricao, 'Gasto pessoal de Juliane')
  assert.equal(visto.observacao, null)
  assert.equal(visto.valorCentavos, 45000)
  const { docs: [soDescricao] } = await payload.find({ collection: 'lancamentos-financeiros', depth: 0, overrideAccess: false, user: pedro, select: { descricao: true }, where: { id: { equals: presente.id } } })
  assert.equal(soDescricao.descricao, 'Gasto pessoal de Juliane')
  assert.equal((await payload.findByID({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: juliane })).descricao, 'Presente de Natal')
  assert.equal((await payload.findByID({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: dev })).descricao, 'Presente de Natal')

  // Pela REST, o mesmo.
  const { GET } = await import('../src/app/(payload)/api/[...slug]/route')
  const jwt = await token(emailPedro)
  const pedido = new Request(`${pedidoJson('/', undefined).url.replace(/\/$/, '')}/api/lancamentos-financeiros/${presente.id}`, { headers: { Authorization: `JWT ${jwt}` } })
  const rest = await (await GET(pedido, parametros({ slug: ['lancamentos-financeiros', String(presente.id)] }))).json() as { descricao: string; observacao: string | null }
  assert.equal(rest.descricao, 'Gasto pessoal de Juliane')
  assert.equal(rest.observacao ?? null, null)

  // O Pedro não altera nem exclui o pessoal da Juliane (gravaria a descrição trocada).
  await assert.rejects(payload.update({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: pedro, data: { pagoEm: '2026-12-11T15:00:00.000Z' } }), { status: 403 })
  await assert.rejects(payload.delete({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: pedro }), { status: 403 })

  // Conta nossa paga pelo Pedro: o servidor grava quem lançou e quem pagou; reabrir limpa o pagador.
  const mercado = await payload.create({ collection: 'lancamentos-financeiros', depth: 0, overrideAccess: false, user: pedro,
    data: { ...base, descricao: 'Mercado', pagoEm: '2026-12-08T15:00:00.000Z', lancadoPor: juliane.id } })
  assert.equal(mercado.dono ?? null, null)
  assert.equal(mercado.lancadoPor, pedro.id)
  assert.equal(mercado.pagoPor, pedro.id)
  const pagaPelaJuliane = await payload.update({ collection: 'lancamentos-financeiros', id: mercado.id, depth: 0, overrideAccess: false, user: juliane, data: { pagoPor: juliane.id } })
  assert.equal(pagaPelaJuliane.pagoPor, juliane.id)
  assert.equal(pagaPelaJuliane.lancadoPor, pedro.id)
  assert.equal((await payload.update({ collection: 'lancamentos-financeiros', id: mercado.id, depth: 0, overrideAccess: false, user: pedro, data: { pagoEm: null } })).pagoPor ?? null, null)

  // Dono e pagador só podem ser pessoas deste financeiro.
  await assert.rejects(payload.create({ collection: 'lancamentos-financeiros', depth: 0, overrideAccess: false, user: pedro, data: { ...base, descricao: 'De fora', dono: norte.id } }), { status: 400 })

  // Com "Tudo", o Pedro volta a ver o nome.
  await payload.update({ collection: 'users', id: juliane.id, data: { privacidadeFinanceiro: 'tudo' } })
  assert.equal((await payload.findByID({ collection: 'lancamentos-financeiros', id: presente.id, depth: 0, overrideAccess: false, user: pedro })).descricao, 'Presente de Natal')
})

test('casal: o cliente convida o par, que entra já na loja; no máximo dois', async (t) => {
  const { payload } = ambiente
  const { InviteError, issueInvite, redeemInvite, revokeInvite } = await import('../src/convites/server')
  const { loja, id, emails: [emailPedro] } = await prepararCasal(t, ['Pedro'])
  const pedro = await login(emailPedro)
  const norte = await login(demoEmails.norte)
  const tokenDe = (url: string) => new URLSearchParams(new URL(url).hash.slice(1)).get('token') ?? ''

  await assert.rejects(issueInvite(payload, norte, loja), { status: 403 })
  const primeiro = await issueInvite(payload, pedro, loja)
  assert.equal(new URL(primeiro.url).searchParams.get('casal'), '1')
  // Gerar outro cancela o anterior.
  const segundo = await issueInvite(payload, pedro, loja)
  const cadastro = (token: string) => ({ token, email: `juliane-${id}@estoque.test`, password: ambiente.password, passwordConfirmation: ambiente.password })
  await assert.rejects(redeemInvite(payload, cadastro(tokenDe(primeiro.url))), { status: 410 })
  await assert.rejects(revokeInvite(payload, norte, segundo.id), { status: 403 })

  assert.deepEqual(await redeemInvite(payload, cadastro(tokenDe(segundo.url))), { loja })
  const juliane = await login(`juliane-${id}@estoque.test`)
  assert.equal(lojaDe(juliane), loja)
  assert.equal((await payload.find({ collection: 'lancamentos-financeiros', depth: 0, overrideAccess: false, user: juliane, where: { tenant: { equals: loja } } })).totalDocs, 0)

  const lotado = await issueInvite(payload, pedro, loja).catch((erro: unknown) => erro)
  assert.ok(lotado instanceof InviteError)
  assert.equal(lotado.status, 409)
})
