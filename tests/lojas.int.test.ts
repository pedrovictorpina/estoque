import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'

import type { Payload } from 'payload'

import { renovarAte, situacaoDoAcesso } from '../src/acessos/datas'
import { buscaDoPainel, dadosDoInicio, haQuanto, receitaPorMes } from '../src/clientes/inicio-dados'
import { limitarRecorte } from '../src/lojas/marca-admin/recorte-logotipo'
import { centavosDoPrecoColado, centavosDosDigitos, formatarPreco } from '../src/lojas/moeda'
import { valorMensal } from '../src/planos/cobranca'
import { planosDoModulo, planosPorId } from '../src/planos/servidor'
import { demoEmails, ensureDemoData, loadDemoSettings } from '../src/scripts/seed-demo'

let payload: Payload
let password: string

before(async () => {
  password = loadDemoSettings().password
  const { getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config')
  payload = await getPayload({ config })
  await ensureDemoData(payload, password)
})

after(async () => {
  await payload?.destroy()
})

async function login(email: string) {
  const { user } = await payload.login({
    collection: 'users', data: { email, password }, depth: 0, overrideAccess: false,
  })
  assert.ok(user)
  return { ...user, collection: 'users' as const }
}

function accessDenied(error: unknown) {
  return typeof error === 'object' && error !== null && 'status' in error && (error.status === 403 || error.status === 404)
}

test('categorias pertencem à loja e produtos não aceitam categorias de outra loja', async (t) => {
  const { ValidationError } = await import('payload')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  const lojaNorte = typeof norte.tenants?.[0]?.tenant === 'object' ? norte.tenants[0].tenant.id : norte.tenants?.[0]?.tenant
  const lojaSul = typeof sul.tenants?.[0]?.tenant === 'object' ? sul.tenants[0].tenant.id : sul.tenants?.[0]?.tenant
  assert.ok(lojaNorte && lojaSul && lojaNorte !== lojaSul)

  const categorias: number[] = []
  let produtoId: number | undefined
  t.after(async () => {
    if (produtoId) {
      await payload.delete({ collection: 'products', id: produtoId })
      await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: produtoId } } })
    }
    for (const id of categorias) await payload.delete({ collection: 'categorias', id })
  })

  const primeira = await payload.create({ collection: 'categorias', data: { nome: 'Categoria de teste Norte', tenant: lojaNorte }, overrideAccess: false, user: norte })
  categorias.push(primeira.id)
  const segunda = await payload.create({ collection: 'categorias', data: { nome: 'Categoria de teste Sul', tenant: lojaSul }, overrideAccess: false, user: sul })
  categorias.push(segunda.id)
  const visiveis = await payload.find({ collection: 'categorias', overrideAccess: false, user: norte, pagination: false })
  assert.ok(visiveis.docs.some(({ id }) => id === primeira.id))
  assert.ok(!visiveis.docs.some(({ id }) => id === segunda.id))
  await assert.rejects(payload.findByID({ collection: 'categorias', id: segunda.id, overrideAccess: false, user: norte }), accessDenied)

  const produto = await payload.create({ collection: 'products', data: { nome: 'Produto de categoria QA', precoCentavos: 100, estoque: 0, tenant: lojaNorte, categoria: primeira.id }, overrideAccess: false, user: norte })
  produtoId = produto.id
  await assert.rejects(payload.delete({ collection: 'categorias', id: primeira.id, overrideAccess: false, user: norte }), ValidationError)
  await assert.rejects(payload.update({ collection: 'products', id: produto.id, data: { categoria: segunda.id }, overrideAccess: false, user: norte }), ValidationError)
  // Mesmo um usuário que acessa as duas lojas não pode vincular categoria da loja errada.
  await assert.rejects(payload.update({ collection: 'products', id: produto.id, data: { categoria: segunda.id }, overrideAccess: false, user: dev }), ValidationError)
  const loja = await payload.findByID({ collection: 'tenants', id: lojaNorte, depth: 1, overrideAccess: false, user: norte })
  assert.ok(loja.categorias?.docs?.some((categoria) => typeof categoria === 'object' && categoria.id === primeira.id))
  assert.ok(!loja.categorias?.docs?.some((categoria) => typeof categoria === 'object' && categoria.id === segunda.id))
})

test('o Dev lê produtos de ambas as lojas e cada Admin lê apenas os seus', async () => {
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)

  const [all, north, south] = await Promise.all(
    [dev, norte, sul].map((user) => payload.find({
      collection: 'products', overrideAccess: false, pagination: false, user,
    })),
  )
  const allNames = all.docs.map(({ nome }) => nome)
  const northNames = north.docs.map(({ nome }) => nome)
  const southNames = south.docs.map(({ nome }) => nome)

  assert.ok(allNames.includes('Xícara Aurora'))
  assert.ok(allNames.includes('Manta Horizonte'))
  assert.ok(northNames.includes('Xícara Aurora'))
  assert.ok(!northNames.includes('Manta Horizonte'))
  assert.ok(southNames.includes('Manta Horizonte'))
  assert.ok(!southNames.includes('Xícara Aurora'))
  await assert.rejects(payload.find({ collection: 'products', overrideAccess: false }), accessDenied)

  const { docs: lojas } = await payload.find({
    collection: 'tenants', depth: 1, overrideAccess: false, user: norte,
  })
  const atelie = lojas.find(({ slug }) => slug === 'atelie-norte')
  assert.ok(atelie)
  assert.ok(!lojas.some(({ slug }) => slug === 'casa-sul'))
  const produtosDaLoja = atelie.produtos?.docs?.map((produto) => typeof produto === 'object' && produto.nome)
  assert.ok(produtosDaLoja?.includes('Xícara Aurora'))
  assert.ok(!produtosDaLoja?.includes('Manta Horizonte'))
})

test('o Admin registra alterações de saldo apenas na própria loja', async (t) => {
  const { ValidationError } = await import('payload')
  const { registrarMovimentacao } = await import('../src/estoque/movimentacoes')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)

  const { docs } = await payload.find({
    collection: 'products',
    depth: 0,
    where: { nome: { in: ['Xícara Aurora', 'Manta Horizonte'] } },
    overrideAccess: false,
    user: dev,
  })
  const exemplo = docs.find(({ nome }) => nome === 'Xícara Aurora')
  const other = docs.find(({ nome }) => nome === 'Manta Horizonte')
  const loja = typeof exemplo?.tenant === 'object' ? exemplo.tenant?.id : exemplo?.tenant
  assert.ok(loja && other)
  const otherTenant = typeof other.tenant === 'object' ? other.tenant?.id : other.tenant
  assert.ok(otherTenant)
  const own = await payload.create({
    collection: 'products', data: { nome: 'Produto de QA', precoCentavos: 100, estoque: 5, tenant: loja },
    overrideAccess: false, user: dev,
  })
  t.after(async () => {
    await payload.delete({ collection: 'products', id: own.id })
    await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: own.id } } })
  })

  await assert.rejects(
    payload.findByID({ collection: 'products', id: other.id, overrideAccess: false, user: norte }),
    accessDenied,
  )
  await assert.rejects(
    payload.update({
      collection: 'products', id: other.id, data: { estoque: other.estoque }, overrideAccess: false, user: norte,
    }),
    accessDenied,
  )

  let insertedId: number | undefined
  try {
    await assert.rejects(async () => {
      const inserted = await payload.create({
        collection: 'products',
        data: { nome: 'Produto de integração', precoCentavos: 100, estoque: 1, publicado: false, tenant: otherTenant },
        overrideAccess: false,
        user: norte,
      })
      insertedId = inserted.id
    }, ValidationError)
  } finally {
    if (insertedId !== undefined) {
      await payload.delete({ collection: 'products', id: insertedId, overrideAccess: false, user: dev })
      await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: insertedId } } })
    }
  }

  const updated = await payload.update({
    collection: 'products', id: own.id, data: { estoque: 4 }, overrideAccess: false, user: norte,
  })
  assert.equal(updated.estoque, 4)
  await assert.rejects(payload.update({
    collection: 'products', id: own.id, data: { estoque: 0.5 }, overrideAccess: false, user: norte,
  }), ValidationError)
  await assert.rejects(registrarMovimentacao(payload, norte, { produtoId: other.id, tipo: 'entrada', quantidade: 1, motivo: 'Teste' }), { status: 404 })
  await Promise.all([2, 3].map((quantidade) => registrarMovimentacao(payload, norte, { produtoId: own.id, tipo: 'entrada', quantidade, motivo: 'Teste' })))
  await assert.rejects(registrarMovimentacao(payload, norte, { produtoId: own.id, tipo: 'saida', quantidade: 10, motivo: 'Teste' }), { status: 409 })
  const { docs: movimentos } = await payload.find({
    collection: 'movimentacoes-estoque', user: norte, overrideAccess: false,
    where: { produtoId: { equals: own.id } }, sort: 'id',
  })
  assert.deepEqual(movimentos.map(({ tipo }) => tipo), ['inicial', 'ajuste', 'entrada', 'entrada'])
  assert.equal(movimentos.at(-1)?.saldoNovo, 9)
})

test('o Admin mantém papel e vínculo originais ao tentar editar esses campos', async () => {
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  assert.ok(sul.tenants?.length)

  try {
    await payload.update({
      collection: 'users',
      id: norte.id,
      data: { role: 'dev', tenants: sul.tenants.map(({ tenant }) => ({ tenant })) },
      overrideAccess: false,
      user: norte,
    })
  } catch (error) {
    if (!accessDenied(error)) throw error
  }

  const persisted = await login(demoEmails.norte)
  try {
    assert.equal(persisted.role, 'admin')
    assert.deepEqual(persisted.tenants, norte.tenants)
  } catch (error) {
    await payload.update({
      collection: 'users',
      id: norte.id,
      data: { role: norte.role, tenants: norte.tenants },
      overrideAccess: false,
      user: dev,
    })
    throw error
  }
})

test('um cliente com duas lojas acessa apenas os vínculos atribuídos pelo Dev', async (t) => {
  const { ValidationError } = await import('payload')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  const id = randomUUID()
  const extra = await payload.create({
    collection: 'tenants', data: { nome: 'Loja de integração', slug: `teste-${id}`, cor: '#155e53', tema: 'claro' },
    overrideAccess: false, user: dev,
  })
  let clienteId: number | undefined
  const categoriasTemporarias: number[] = []
  t.after(async () => {
    for (const categoriaId of categoriasTemporarias) await payload.delete({ collection: 'categorias', id: categoriaId })
    if (clienteId !== undefined) await payload.delete({ collection: 'users', id: clienteId, overrideAccess: false, user: dev })
    await payload.delete({ collection: 'tenants', id: extra.id })
  })

  const { docs: lojas } = await payload.find({
    collection: 'tenants', where: { slug: { in: ['atelie-norte', 'casa-sul'] } }, overrideAccess: false, user: dev,
  })
  const atelie = lojas.find(({ slug }) => slug === 'atelie-norte')
  const casa = lojas.find(({ slug }) => slug === 'casa-sul')
  assert.ok(atelie && casa)

  const email = `teste-${id}@estoque.test`
  const cliente = await payload.create({
    collection: 'users', data: { email, password, role: 'admin', tenants: [{ tenant: atelie.id }, { tenant: extra.id }] },
    overrideAccess: false, user: dev,
  })
  clienteId = cliente.id

  const admin = await login(email)
  for (const tenant of [atelie.id, extra.id]) {
    const categoria = await payload.create({ collection: 'categorias', data: { nome: `Categoria de teste ${tenant}`, tenant }, overrideAccess: false, user: admin })
    categoriasTemporarias.push(categoria.id)
  }
  const categoriasDoCliente = await payload.find({ collection: 'categorias', overrideAccess: false, user: admin, pagination: false })
  assert.ok(categoriasTemporarias.every((id) => categoriasDoCliente.docs.some((categoria) => categoria.id === id)))
  await assert.rejects(payload.create({ collection: 'products', data: { nome: 'Produto cruzado QA', precoCentavos: 100, estoque: 0, tenant: atelie.id, categoria: categoriasTemporarias[1] }, overrideAccess: false, user: admin }), ValidationError)
  const visiveis = await payload.find({ collection: 'tenants', overrideAccess: false, user: admin })
  assert.deepEqual(new Set(visiveis.docs.map(({ id }) => id)), new Set([atelie.id, extra.id]))
  for (const [user, tenant] of [[admin, casa], [norte, extra], [sul, extra]] as const) {
    await assert.rejects(payload.findByID({ collection: 'tenants', id: tenant.id, overrideAccess: false, user }), accessDenied)
  }
})

test('a vitrine pública filtra por loja e publicação e expõe somente disponibilidade', async () => {
  const { buscarVitrine, buscarProdutoPublico } = await import('../src/lojas/vitrine')
  const norte = await buscarVitrine('atelie-norte')
  const sul = await buscarVitrine('casa-sul')
  assert.ok(norte && sul)

  assert.deepEqual(norte.produtos.map(({ nome }) => nome).sort(), ['Vaso Brisa', 'Xícara Aurora'])
  assert.deepEqual(sul.produtos.map(({ nome }) => nome).sort(), ['Cesto Trama', 'Manta Horizonte'])
  assert.equal(norte.produtos.find(({ nome }) => nome === 'Vaso Brisa')?.disponivel, false)
  assert.ok(norte.produtos.every((produto) => !('estoque' in produto)))
  assert.equal(await buscarVitrine('loja-inexistente'), null)
  const produto = norte.produtos[0]
  assert.equal((await buscarProdutoPublico('atelie-norte', String(produto.id)))?.produto.nome, produto.nome)
  assert.equal(await buscarProdutoPublico('casa-sul', String(produto.id)), null)
  assert.equal(await buscarProdutoPublico('atelie-norte', '1e3'), null)

  const dev = await login(demoEmails.dev)
  try {
    await payload.update({
      collection: 'tenants', id: sul.loja.id, data: { vitrineAtiva: false }, overrideAccess: false, user: dev,
    })
    assert.equal(await buscarVitrine('casa-sul'), null)
    assert.equal(await buscarProdutoPublico('casa-sul', String(sul.produtos[0].id)), null)
  } finally {
    await payload.update({
      collection: 'tenants', id: sul.loja.id, data: { vitrineAtiva: true }, overrideAccess: false, user: dev,
    })
  }
})

test('fonte da loja mantém padrão clássico, persiste e aparece na vitrine', async (t) => {
  const { ValidationError } = await import('payload')
  const { buscarVitrine } = await import('../src/lojas/vitrine')
  const { obterFontes } = await import('../src/lojas/fontes')
  assert.deepEqual(obterFontes(null), obterFontes('classica'))
  const sufixo = crypto.randomUUID()
  const loja = await payload.create({
    collection: 'tenants', data: { nome: 'Fontes QA', slug: `fontes-${sufixo}`, cor: '#155e53', tema: 'automatico', vitrineAtiva: true },
  })
  t.after(async () => { await payload.delete({ collection: 'tenants', id: loja.id }) })
  assert.equal(loja.fonteDaLoja, 'classica')
  assert.equal((await buscarVitrine(loja.slug))?.loja.fonteDaLoja, 'classica')
  await payload.update({ collection: 'tenants', id: loja.id, data: { fonteDaLoja: 'editorial' } })
  assert.equal((await payload.findByID({ collection: 'tenants', id: loja.id })).fonteDaLoja, 'editorial')
  assert.equal((await buscarVitrine(loja.slug))?.loja.fonteDaLoja, 'editorial')
  await assert.rejects(payload.update({ collection: 'tenants', id: loja.id, data: { fonteDaLoja: 'invalida' as never } }), ValidationError)
  assert.equal((await buscarVitrine(loja.slug))?.loja.fonteDaLoja, 'editorial')
})

test('a vitrine pagina produtos publicados sem misturar lojas', async (t) => {
  const { buscarVitrine, buscarProdutoPublico } = await import('../src/lojas/vitrine')
  const sufixo = randomUUID()
  const criarLoja = (nome: string) => payload.create({
    collection: 'tenants', data: { nome, slug: `${nome.toLowerCase()}-${sufixo}`, cor: '#155e53', tema: 'claro', vitrineAtiva: true },
  })
  const loja = await criarLoja('Paginacao')
  const outra = await criarLoja('Outra')
  const categoria = await payload.create({ collection: 'categorias', data: { nome: 'Planetas', tenant: loja.id } })
  const categoriaOutra = await payload.create({ collection: 'categorias', data: { nome: 'Segredo', tenant: outra.id } })
  const ids: number[] = []
  t.after(async () => {
    for (const id of ids) {
      await payload.delete({ collection: 'products', id })
      await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: id } } })
    }
    await payload.delete({ collection: 'categorias', id: categoria.id })
    await payload.delete({ collection: 'categorias', id: categoriaOutra.id })
    await payload.delete({ collection: 'tenants', id: loja.id })
    await payload.delete({ collection: 'tenants', id: outra.id })
  })
  for (let i = 1; i <= 22; i++) {
    const produto = await payload.create({ collection: 'products', data: {
      nome: `Produto ${String(i).padStart(2, '0')}`, precoCentavos: i * 100, estoque: 1, publicado: true, tenant: loja.id,
      ...(i <= 12 ? { categoria: categoria.id } : {}),
    } })
    ids.push(produto.id)
  }
  for (const dados of [{ nome: 'Rascunho', publicado: false, tenant: loja.id }, { nome: 'Outra loja', publicado: true, tenant: outra.id }]) {
    const produto = await payload.create({ collection: 'products', data: { ...dados, precoCentavos: 100, estoque: 1 } })
    ids.push(produto.id)
  }
  assert.equal(await buscarProdutoPublico(loja.slug, String(ids[22])), null)
  assert.equal(await buscarProdutoPublico(loja.slug, String(ids[23])), null)
  const primeira = await buscarVitrine(loja.slug)
  const segunda = await buscarVitrine(loja.slug, 2, 10)
  assert.equal(primeira?.produtos.length, 10)
  assert.equal(primeira?.paginacao.totalProdutos, 22)
  assert.equal(segunda?.produtos.length, 10)
  assert.ok(segunda?.produtos.every(({ id }) => primeira?.produtos.every((item) => item.id !== id)))
  for (const itens of [25, 50, 100]) {
    assert.equal((await buscarVitrine(loja.slug, 1, itens))?.produtos.length, 22)
  }
  assert.equal((await buscarVitrine(loja.slug, -3, 17))?.paginacao.itensPorPagina, 10)
  assert.equal((await buscarVitrine(loja.slug, Number.MAX_SAFE_INTEGER, 10))?.paginacao.pagina, 3)
  assert.equal((await buscarVitrine(loja.slug, 3, 10))?.produtos.length, 2)
  assert.deepEqual(primeira?.categorias.map(({ nome }) => nome), ['Planetas'])
  assert.equal((await buscarVitrine(loja.slug, 1, 10, { busca: 'produto 02' }))?.produtos[0]?.nome, 'Produto 02')
  assert.equal((await buscarVitrine(loja.slug, 1, 10, { categoria: String(categoria.id) }))?.paginacao.totalProdutos, 12)
  assert.equal((await buscarVitrine(loja.slug, 1, 10, { categoria: String(categoriaOutra.id) }))?.paginacao.totalProdutos, 0)
  assert.equal((await buscarVitrine(loja.slug, 1, 10, { ordem: 'menor-preco' }))?.produtos[0]?.precoCentavos, 100)
  assert.equal((await buscarVitrine(loja.slug, 1, 10, { ordem: 'maior-preco' }))?.produtos[0]?.precoCentavos, 2200)
  assert.equal((await buscarVitrine(loja.slug, 2, 10, { categoria: String(categoria.id) }))?.produtos.length, 2)
})

test('convite do Dev cria uma conta sem loja nem permissão uma única vez', async (t) => {
  const { InviteError, issueInvite, redeemInvite } = await import('../src/convites/server')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const id = randomUUID()
  const email = `convite-${id}@estoque.test`
  const tokens: string[] = []

  t.after(async () => {
    const { docs: clientes } = await payload.find({ collection: 'users', where: { email: { equals: email } } })
    for (const cliente of clientes) await payload.delete({ collection: 'users', id: cliente.id })
    const tokenHashes = tokens.map((token) => createHash('sha256').update(token).digest('hex'))
    if (tokenHashes.length) await payload.delete({ collection: 'convites', where: { tokenHash: { in: tokenHashes } } })
  })

  await assert.rejects(issueInvite(payload, norte), InviteError)
  const { url, expiresAt } = await issueInvite(payload, dev)
  assert.ok(Date.parse(expiresAt) > Date.now())
  const link = new URL(url)
  assert.equal(link.pathname, '/cadastro')
  const token = new URLSearchParams(link.hash.slice(1)).get('token')
  assert.ok(token)
  tokens.push(token)

  const cadastro = { token, email, password, passwordConfirmation: password }
  await assert.rejects(redeemInvite(payload, { ...cadastro, passwordConfirmation: 'senha diferente' }), InviteError)
  await assert.rejects(redeemInvite(payload, { ...cadastro, email: demoEmails.norte }), { status: 409 })
  const resgates = await Promise.allSettled([redeemInvite(payload, cadastro), redeemInvite(payload, cadastro)])
  assert.equal(resgates.filter(({ status }) => status === 'fulfilled').length, 1)
  const rejeitado = resgates.find((resultado) => resultado.status === 'rejected')
  assert.ok(rejeitado?.reason instanceof InviteError)
  assert.equal(rejeitado.reason.status, 410)

  const admin = await login(email)
  assert.equal(admin.role, 'admin')
  assert.deepEqual(admin.tenants ?? [], [])
  await assert.rejects(payload.count({ collection: 'tenants', overrideAccess: false, user: admin }), { name: 'Forbidden' })
  await assert.rejects(payload.count({ collection: 'products', overrideAccess: false, user: admin }), { name: 'Forbidden' })
})

test('prazo inclui o último dia em Brasília e renovação mantém o dia possível', () => {
  const estado = { acessoLimitado: true, acessoAte: '2026-11-30', acessoSuspenso: false }
  assert.equal(situacaoDoAcesso(estado, new Date('2026-12-01T02:59:59Z')), 'vencendo')
  assert.equal(situacaoDoAcesso(estado, new Date('2026-12-01T03:00:00Z')), 'expirado')
  assert.equal(situacaoDoAcesso(estado, new Date('2026-11-21T15:00:00Z')), 'ativo')
  assert.equal(renovarAte({ ...estado, acessoAte: '2027-01-31' }, new Date('2027-01-22T15:00:00Z')), '2027-02-28')
  assert.equal(renovarAte(estado, new Date('2026-12-03T15:00:00Z')), '2027-01-03')
})

test('vencimento bloqueia sessão aberta e renovação registra o histórico', async (t) => {
  const { alterarAcesso, listarHistorico } = await import('../src/acessos/server')
  const { createLocalReq } = await import('payload')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const email = `acesso-${randomUUID()}@estoque.test`
  const cliente = await payload.create({
    collection: 'users', data: { email, password, role: 'admin', tenants: norte.tenants?.map(({ tenant }) => ({ tenant })) },
  })
  t.after(async () => {
    await payload.delete({ collection: 'historico-acessos', where: { usuarioId: { equals: cliente.id } } })
    await payload.delete({ collection: 'users', id: cliente.id })
  })

  const entrar = () => payload.login({ collection: 'users', data: { email, password }, overrideAccess: false })
  const { token, user } = await entrar()
  assert.ok(token && user)
  const headers = new Headers({ Authorization: `JWT ${token}`, DisableAutologin: 'true' })
  const sessao = async () => payload.auth({ headers, req: await createLocalReq({ req: { headers } }, payload) })
  assert.equal((await sessao()).user?.id, cliente.id)
  await assert.rejects(alterarAcesso(payload, norte, cliente.id, { acao: 'renovar' }), { status: 403 })

  await alterarAcesso(payload, dev, cliente.id, {
    acao: 'salvar', acessoLimitado: true, acessoAte: '2000-01-31', acessoSuspenso: false, motivo: 'Prazo de teste',
  })
  assert.equal((await sessao()).user, null)
  await assert.rejects(entrar(), { status: 401 })
  await assert.rejects(payload.find({ collection: 'products', overrideAccess: false, user: { ...user, collection: 'users' } }), accessDenied)
  const { buscarVitrine } = await import('../src/lojas/vitrine')
  assert.ok(await buscarVitrine('atelie-norte'))

  await alterarAcesso(payload, dev, cliente.id, { acao: 'renovar', motivo: 'Renovação de teste' })
  assert.ok((await entrar()).token)
  const historico = await listarHistorico(payload, dev, cliente.id)
  assert.deepEqual(historico.map(({ motivo }) => motivo), ['Renovação de teste', 'Prazo de teste'])
  assert.ok(historico.every(({ operador }) => operador === dev.email))
})

test('só o Dev pode acompanhar e revogar um convite pendente', async (t) => {
  const { issueInvite, listInvites, redeemInvite, revokeInvite } = await import('../src/convites/server')
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const { id, url } = await issueInvite(payload, dev)
  t.after(async () => { await payload.delete({ collection: 'convites', id }) })
  const token = new URLSearchParams(new URL(url).hash.slice(1)).get('token')
  assert.ok(token)
  await assert.rejects(listInvites(payload, norte, null, 1), { status: 403 })
  await assert.rejects(revokeInvite(payload, norte, id), { status: 403 })
  await revokeInvite(payload, dev, id)
  const { convites } = await listInvites(payload, dev, 'revogado', 1)
  const revogado = convites.find((convite) => convite.id === id)
  assert.ok(revogado)
  assert.ok(!('token' in revogado) && !('tokenHash' in revogado))
  await assert.rejects(redeemInvite(payload, { token, email: 'revogado@estoque.test', password, passwordConfirmation: password }), { status: 410 })
})

test('a máscara em reais preserva o valor inteiro em centavos', () => {
  assert.equal(centavosDosDigitos('123456'), 123456)
  assert.equal(centavosDoPrecoColado('R$ 1.234,56'), 123456)
  assert.equal(centavosDoPrecoColado('25'), 2500)
  assert.equal(centavosDoPrecoColado('-5'), null)
  assert.equal(formatarPreco(123456).replace(/\s/g, ' '), 'R$ 1.234,56')
})

test('cliente personaliza o endereço apenas de uma loja vinculada', async (t) => {
  const { ValidationError } = await import('payload')
  const dev = await login(demoEmails.dev)
  const id = randomUUID()
  const loja = await payload.create({ collection: 'tenants', data: { nome: 'Loja de teste', slug: `loja-${id}`, cor: '#155e53', tema: 'claro' } })
  const cliente = await payload.create({ collection: 'users', data: { email: `link-${id}@estoque.test`, password, role: 'admin', tenants: [{ tenant: loja.id }] } })
  t.after(async () => {
    await payload.delete({ collection: 'users', id: cliente.id })
    await payload.delete({ collection: 'tenants', id: loja.id })
  })
  const conta = await login(cliente.email)
  const { docs: [outra] } = await payload.find({ collection: 'tenants', user: dev, overrideAccess: false, where: { slug: { equals: 'atelie-norte' } } })
  assert.ok(outra)
  const novo = `minha-loja-${id}`
  const atualizado = await payload.update({ collection: 'tenants', id: loja.id, data: { slug: novo }, user: conta, overrideAccess: false })
  assert.equal(atualizado.slug, novo)
  assert.equal((await payload.update({ collection: 'tenants', id: loja.id, data: { vitrineAtiva: true }, user: conta, overrideAccess: false })).vitrineAtiva, true)
  assert.equal((await payload.update({ collection: 'tenants', id: loja.id, data: { vitrineAtiva: false }, user: conta, overrideAccess: false })).vitrineAtiva, false)
  await assert.rejects(payload.update({ collection: 'tenants', id: loja.id, data: { slug: 'Endereço inválido' }, user: conta, overrideAccess: false }), ValidationError)
  await assert.rejects(payload.update({ collection: 'tenants', id: outra.id, data: { slug: novo }, user: conta, overrideAccess: false }), accessDenied)
  await assert.rejects(payload.update({ collection: 'tenants', id: outra.id, data: { vitrineAtiva: false }, user: conta, overrideAccess: false }), accessDenied)
})

test('o recorte do logotipo mantém o quadrado dentro da imagem', () => {
  assert.deepEqual(limitarRecorte(240, 120, { x: 190, y: -5, lado: 150 }), { x: 120, y: 0, lado: 120 })
  assert.deepEqual(limitarRecorte(100, 250, { x: 60.4, y: 210.7, lado: 75.2 }), { x: 25, y: 175, lado: 75 })
})

test('fotos de produtos e logotipos respeitam o vínculo da loja', async (t) => {
  const { default: sharp } = await import('sharp')
  const { ValidationError } = await import('payload')
  const dev = await login(demoEmails.dev)
  const id = randomUUID()
  const { docs: [atelie] } = await payload.find({ collection: 'tenants', where: { slug: { equals: 'atelie-norte' } } })
  assert.ok(atelie)
  const loja = await payload.create({ collection: 'tenants', data: { nome: `Marca ${id}`, slug: `marca-${id}`, cor: '#155e53', tema: 'automatico', vitrineAtiva: true } })
  let produtoId: number | undefined
  t.after(async () => {
    await payload.delete({ collection: 'products', where: { tenant: { equals: loja.id } } })
    if (produtoId) await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: produtoId } } })
    await payload.update({ collection: 'tenants', id: loja.id, data: { logo: null, imagemDeFundo: null } })
    await payload.delete({ collection: 'fotos-produtos', where: { alt: { equals: id } } })
    await payload.delete({ collection: 'tenants', id: loja.id })
  })
  async function enviarImagem(tenant: number, tamanho: [number, number]) {
    const data = await sharp({ create: { width: tamanho[0], height: tamanho[1], channels: 3, background: '#c2994c' } }).png().toBuffer()
    return payload.create({
      collection: 'fotos-produtos', data: { alt: id, tenant }, overrideAccess: false, user: dev,
      file: { data, name: `${randomUUID()}.png`, mimetype: 'image/png', size: data.length },
    })
  }
  const foto = await enviarImagem(loja.id, [24, 24])
  const retangular = await enviarImagem(loja.id, [24, 36])
  const alheia = await enviarImagem(atelie.id, [24, 24])
  const dados = { nome: 'Produto de teste', precoCentavos: 1990, estoque: 1, publicado: true, tenant: loja.id }
  await assert.rejects(payload.create({ collection: 'products', data: { ...dados, fotos: [alheia.id] }, overrideAccess: false, user: dev }), ValidationError)
  produtoId = (await payload.create({ collection: 'products', data: { ...dados, fotos: [foto.id] }, overrideAccess: false, user: dev })).id
  for (const imagem of [retangular, alheia]) {
    await assert.rejects(payload.update({ collection: 'tenants', id: loja.id, data: { logo: imagem.id }, overrideAccess: false, user: dev }), ValidationError)
  }
  // A imagem de fundo aceita qualquer proporção, mas também precisa ser da própria loja.
  await assert.rejects(payload.update({ collection: 'tenants', id: loja.id, data: { imagemDeFundo: alheia.id }, overrideAccess: false, user: dev }), ValidationError)
  await payload.update({ collection: 'tenants', id: loja.id, data: { logo: foto.id, imagemDeFundo: retangular.id, corSecundaria: '#c2994c' }, overrideAccess: false, user: dev })
  const { buscarVitrine } = await import('../src/lojas/vitrine')
  const vitrine = await buscarVitrine(loja.slug)
  assert.equal(vitrine?.loja.logoDaLoja, `/loja/${loja.slug}/logo`)
  assert.equal(vitrine?.loja.fundoDaLoja, `/loja/${loja.slug}/fundo`)
  const { responderImagemDaLoja } = await import('../src/lojas/imagem-da-loja')
  const resposta = await responderImagemDaLoja(loja.slug, 'imagemDeFundo')
  assert.equal(resposta.status, 200)
  assert.equal(resposta.headers.get('Content-Type'), 'image/webp')
  assert.equal((await responderImagemDaLoja('loja-que-nao-existe', 'imagemDeFundo')).status, 404)
  assert.equal(vitrine?.produtos[0]?.fotos[0]?.src, `/loja/${loja.slug}/fotos/${foto.id}`)
})

test('prévia do Excel vincula o SKU, confirma alterações e alimenta o relatório', async (t) => {
  const XLSX = await import('xlsx')
  const { createLocalReq } = await import('payload')
  const { montarCatalogo, montarRelatorio } = await import('../src/estoque/planilhas/workbook')
  const { preverImportacao, aplicarImportacao } = await import('../src/estoque/planilhas/server')
  const { obterRelatorio } = await import('../src/estoque/painel/dados')
  const { hojeEmBrasilia } = await import('../src/acessos/datas')
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  const vinculo = norte.tenants?.[0]?.tenant
  const loja = typeof vinculo === 'number' ? vinculo : vinculo?.id
  assert.ok(loja)
  const req = await createLocalReq({ user: norte }, payload)
  const reqAlheia = await createLocalReq({ user: sul }, payload)
  const sku = `001-${randomUUID().toUpperCase()}`
  const dados = { sku, nome: 'Produto via Excel', estoque: 5, precoCentavos: 2590, publicado: false }
  const bytes = (estoque: number): Buffer => XLSX.write(montarCatalogo([{ ...dados, estoque }]), { bookType: 'xlsx', type: 'buffer', compression: true })
  t.after(async () => {
    const { docs } = await payload.find({ collection: 'products', where: { tenant: { equals: loja }, sku: { equals: sku } } })
    for (const { id } of docs) {
      await payload.delete({ collection: 'products', id })
      await payload.delete({ collection: 'movimentacoes-estoque', where: { produtoId: { equals: id } } })
    }
  })

  const arquivo = bytes(5)
  await assert.rejects(preverImportacao(reqAlheia, loja, true, arquivo), { status: 404 })
  const previa = await preverImportacao(req, loja, true, arquivo)
  assert.equal(previa.itens[0]?.acao, 'criar')
  assert.ok(previa.revisao)
  assert.deepEqual(await aplicarImportacao(req, loja, true, arquivo, previa.revisao), { criados: 1, atualizados: 0 })
  await assert.rejects(aplicarImportacao(req, loja, true, arquivo, previa.revisao), { status: 409 })

  const ajuste = bytes(8)
  const previaAjuste = await preverImportacao(req, loja, true, ajuste)
  assert.equal(previaAjuste.itens[0]?.estoqueAnterior, 5)
  assert.equal(previaAjuste.itens[0]?.estoqueNovo, 8)
  assert.deepEqual(await aplicarImportacao(req, loja, true, ajuste, previaAjuste.revisao), { criados: 0, atualizados: 1 })
  const hoje = hojeEmBrasilia()
  const relatorio = await obterRelatorio(payload, norte, { loja: String(loja), inicio: hoje, fim: hoje })
  assert.deepEqual(relatorio.movimentos.filter((item) => item.sku === sku).map(({ tipo, quantidade, saldoNovo }) => ({ tipo, quantidade, saldoNovo })), [
    { tipo: 'inicial', quantidade: 5, saldoNovo: 5 }, { tipo: 'ajuste', quantidade: 3, saldoNovo: 8 },
  ])
  assert.deepEqual(montarRelatorio(relatorio).SheetNames, ['Resumo', 'Movimentações'])
})

test('manter conectado renova a sessão e deixa de valer ao sair ou trocar a senha', async () => {
  const { esquecerAcessoLembrado, registrarAcessoLembrado } = await import('../src/acessos/lembrar-acesso')
  const { cookieDoAcessoLembrado } = await import('../src/acessos/lembrar-acesso-cookies')
  const { docs: [conta] } = await payload.find({ collection: 'users', where: { email: { equals: demoEmails.norte } }, limit: 1, overrideAccess: true })
  assert.ok(conta)
  const origem = new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3018').origin
  const comCookie = (valor: string, Origin = origem) => new Headers({ cookie: `${cookieDoAcessoLembrado}=${valor}`, Origin })

  const { valor } = await registrarAcessoLembrado(payload, conta)
  const renovado = await payload.auth({ headers: comCookie(valor), canSetHeaders: true })
  assert.equal(renovado.user?.email, demoEmails.norte)
  assert.match(renovado.responseHeaders?.get('Set-Cookie') ?? '', /payload-token=/)
  // A API nunca expõe os resumos guardados.
  const lido = await payload.findByID({ collection: 'users', id: conta.id, overrideAccess: false, user: { ...renovado.user!, collection: 'users' } })
  assert.ok(!lido.acessosLembrados?.length)

  // Pedidos vindos de outro site não usam o cookie lembrado (CSRF).
  assert.equal((await payload.auth({ headers: comCookie(valor, 'https://site-malicioso.example'), canSetHeaders: true })).user, null)

  const adulterado = valor.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))
  assert.equal((await payload.auth({ headers: comCookie(adulterado), canSetHeaders: true })).user, null)

  await esquecerAcessoLembrado(payload, comCookie(valor))
  assert.equal((await payload.auth({ headers: comCookie(valor), canSetHeaders: true })).user, null)

  const segundo = await registrarAcessoLembrado(payload, conta)
  await payload.update({ collection: 'users', id: conta.id, data: { password }, overrideAccess: true })
  assert.equal((await payload.auth({ headers: comCookie(segundo.valor), canSetHeaders: true })).user, null)
})

test('financeiro só funciona nas lojas liberadas pelo Dev e não mistura lojas', async (t) => {
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const sul = await login(demoEmails.sul)
  const lojaDe = (u: typeof norte) => typeof u.tenants?.[0]?.tenant === 'object' ? u.tenants[0].tenant.id : u.tenants?.[0]?.tenant as number
  const lojaNorte = lojaDe(norte)
  const lojaSul = lojaDe(sul)
  const lancamento = (tenant: number) => ({ tipo: 'receber' as const, descricao: 'Venda de teste', valorCentavos: 1500, vencimento: '2026-12-10', tenant })

  t.after(async () => {
    await payload.delete({ collection: 'lancamentos-financeiros', where: { tenant: { in: [lojaNorte, lojaSul] } } })
    for (const id of [lojaNorte, lojaSul]) await payload.update({ collection: 'tenants', id, data: { financeiro: { ativo: false, ate: null, plano: null, mensalidadeCentavos: null } } })
  })

  await assert.rejects(payload.create({ collection: 'lancamentos-financeiros', data: lancamento(lojaNorte), overrideAccess: false, user: norte }), accessDenied)

  const liberada = await payload.update({
    collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev,
    data: { financeiro: { ativo: true, plano: 'essencial', mensalidadeCentavos: 4990 } },
  })
  assert.ok(liberada.financeiro?.ativadoEm)

  const criado = await payload.create({ collection: 'lancamentos-financeiros', data: lancamento(lojaNorte), overrideAccess: false, user: norte })
  assert.equal(criado.valorCentavos, 1500)
  await assert.rejects(payload.create({ collection: 'lancamentos-financeiros', data: lancamento(lojaSul), overrideAccess: false, user: norte }))
  await assert.rejects(payload.find({ collection: 'lancamentos-financeiros', overrideAccess: false, user: sul }), accessDenied)

  const loja = await payload.findByID({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: norte })
  assert.equal(loja.financeiro, undefined)
  await payload.update({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: norte, data: { financeiro: { ativo: false } } })
  const aindaLiberada = await payload.findByID({ collection: 'tenants', id: lojaNorte })
  assert.equal(aindaLiberada.financeiro?.ativo, true)

  await payload.update({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev, data: { financeiro: { ativo: true, ate: '2020-01-01' } } })
  await assert.rejects(payload.find({ collection: 'lancamentos-financeiros', overrideAccess: false, user: norte }), accessDenied)
})

test('Início do Dev soma a receita e aponta o financeiro encerrado como urgente', async (t) => {
  const dev = await login(demoEmails.dev)
  const lojaDe = (u: Awaited<ReturnType<typeof login>>) => typeof u.tenants?.[0]?.tenant === 'object' ? u.tenants[0].tenant.id : u.tenants?.[0]?.tenant as number
  const lojaNorte = lojaDe(await login(demoEmails.norte))
  const lojaSul = lojaDe(await login(demoEmails.sul))
  t.after(async () => {
    for (const id of [lojaNorte, lojaSul]) await payload.update({ collection: 'tenants', id, data: { financeiro: { ativo: false, ate: null, plano: null, mensalidadeCentavos: null } } })
  })

  const antes = await dadosDoInicio(payload, dev)
  await payload.update({ collection: 'tenants', id: lojaSul, data: { financeiro: { ativo: true, mensalidadeCentavos: 4990 } } })
  await payload.update({ collection: 'tenants', id: lojaNorte, data: { financeiro: { ativo: true, ate: '2020-01-01', mensalidadeCentavos: 1000 } } })
  const { resumo, pendencias } = await dadosDoInicio(payload, dev)
  const busca = await buscaDoPainel(payload, dev)

  assert.equal(resumo.receita - antes.resumo.receita, 4990, 'só o cliente em dia entra na receita')
  assert.equal(resumo.encerrados - antes.resumo.encerrados, 1)
  const encerrado = pendencias.find(({ motivo, href }) => motivo === 'Prazo do financeiro encerrado' && href.endsWith(`/${lojaNorte}`))
  assert.equal(encerrado?.gravidade, 'alta')
  assert.equal(pendencias[0].gravidade, 'alta', 'urgentes vêm primeiro')
  assert.ok(busca.some(({ href }) => href.endsWith(`/clientes/${lojaSul}`)))
  assert.equal(haQuanto('2026-12-09T11:55:00Z', new Date('2026-12-09T12:00:00Z')), 'há 5 minutos')
  assert.equal(haQuanto('2026-12-09T12:00:00Z', new Date('2026-12-09T12:00:10Z')), 'agora')

  const meses = receitaPorMes([
    { centavos: 1000, desde: '2026-10-15' },
    { centavos: 500, desde: '2026-01-01', ate: '2026-08-31' },
    { centavos: 0 },
  ], '2026-12-09')
  assert.deepEqual(meses.map(({ mes, centavos }) => [mes, centavos]), [
    ['2026-07', 500], ['2026-08', 500], ['2026-09', 0], ['2026-10', 1000], ['2026-11', 1000], ['2026-12', 1000],
  ], 'conta do mês do início até o fim do prazo e ignora quem não paga')
})

test('planos por módulo: o Dev define plano e valor de cada cliente e só ele vê preços', async (t) => {
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const lojaNorte = typeof norte.tenants?.[0]?.tenant === 'object' ? norte.tenants[0].tenant.id : norte.tenants?.[0]?.tenant as number
  const vazio = { planoContratado: null, tipoDeValor: null, descontoPercentual: null, mensalidadeCentavos: null }
  t.after(async () => {
    await payload.update({ collection: 'tenants', id: lojaNorte, data: { cobrancaEstoque: vazio, financeiro: { ...vazio, ativo: false, ate: null, plano: null } } })
  })

  const planos = await planosPorId(payload)
  const [basico, intermediario] = planosDoModulo(planos, 'estoque')
  const [essencial] = planosDoModulo(planos, 'financeiro')
  assert.ok(basico && intermediario && essencial, 'cria os planos sugeridos na primeira leitura')
  assert.equal(planosDoModulo(await planosPorId(payload), 'estoque').length, planosDoModulo(planos, 'estoque').length, 'não duplica')

  // O editor grava só os campos de cobrança: liberação e prazo do financeiro continuam como estavam.
  await payload.update({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev, data: { financeiro: { ativo: true, ate: '2099-01-01' } } })
  await payload.update({
    collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev,
    data: { financeiro: { planoContratado: essencial.id, tipoDeValor: 'desconto', descontoPercentual: 10, mensalidadeCentavos: null } },
  })
  await payload.update({
    collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev,
    data: { cobrancaEstoque: { planoContratado: intermediario.id, tipoDeValor: 'personalizado', mensalidadeCentavos: 7500 } },
  })
  const loja = await payload.findByID({ collection: 'tenants', id: lojaNorte, depth: 0 })
  assert.equal(loja.financeiro?.ativo, true)
  assert.equal(loja.financeiro?.ate, '2099-01-01')
  assert.equal(valorMensal(loja.financeiro, planos), Math.round(essencial.precoCentavos * 0.9))
  assert.equal(valorMensal(loja.cobrancaEstoque, planos), 7500)

  assert.equal(valorMensal({ planoContratado: basico.id, tipoDeValor: 'plano' }, planos), basico.precoCentavos)
  assert.equal(valorMensal({ planoContratado: basico.id, tipoDeValor: 'cortesia' }, planos), 0)
  assert.equal(valorMensal({ tipoDeValor: 'plano' }, planos), null, 'sem plano não há preço')
  assert.equal(valorMensal({ mensalidadeCentavos: 4990 }, planos), 4990, 'cadastros antigos mantêm o valor digitado')
  await assert.rejects(payload.update({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: dev, data: { cobrancaEstoque: { tipoDeValor: 'desconto', descontoPercentual: 150 } } }))

  // O cliente não vê planos nem a própria cobrança, e não consegue mudá-la.
  await assert.rejects(payload.find({ collection: 'planos', overrideAccess: false, user: norte }), accessDenied)
  const vista = await payload.findByID({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: norte })
  assert.equal(vista.cobrancaEstoque, undefined)
  await payload.update({ collection: 'tenants', id: lojaNorte, overrideAccess: false, user: norte, data: { cobrancaEstoque: { tipoDeValor: 'cortesia' } } })
  assert.equal((await payload.findByID({ collection: 'tenants', id: lojaNorte, depth: 0 })).cobrancaEstoque?.tipoDeValor, 'personalizado')
})

test('novo cliente: o Dev cadastra empresa, módulos e login de uma vez; erro no login desfaz tudo', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/clientes/route')
  const dev = await login(demoEmails.dev)
  const { token } = await payload.login({ collection: 'users', data: { email: demoEmails.dev, password } })
  const planos = await payload.find({ collection: 'planos', depth: 0, limit: 10, sort: 'ordem', overrideAccess: true })
  const plano = (modulo: string) => planos.docs.find((p) => p.modulo === modulo)!.id
  const nome = `Cliente Novo ${randomUUID().slice(0, 6)}`
  const email = `novo-${randomUUID().slice(0, 8)}@estoque.test`
  const enviar = (corpo: object, chave = token) => POST(new Request('http://127.0.0.1/api/clientes', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `JWT ${chave}` }, body: JSON.stringify(corpo),
  }))

  const norte = await payload.login({ collection: 'users', data: { email: demoEmails.norte, password } })
  assert.equal((await enviar({ nome, financeiro: {} }, norte.token)).status, 403, 'só o Dev cadastra')
  assert.equal((await enviar({ nome })).status, 400, 'precisa de um módulo')

  const resposta = await enviar({
    nome, email,
    estoque: { cobranca: { planoContratado: plano('estoque'), tipoDeValor: 'desconto', descontoPercentual: 10 } },
    financeiro: { ate: '2099-12-31', cobranca: { tipoDeValor: 'cortesia' } },
  })
  const dados = await resposta.json()
  assert.equal(resposta.status, 201, dados.message)
  t.after(async () => {
    await payload.delete({ collection: 'users', where: { email: { equals: email } } })
    await payload.delete({ collection: 'tenants', id: dados.loja })
  })
  assert.equal(dados.email, email)
  assert.ok(dados.senha.length >= 12)
  const loja = await payload.findByID({ collection: 'tenants', id: dados.loja, depth: 0, overrideAccess: false, user: dev })
  assert.equal(loja.usaLoja, true)
  assert.equal(loja.vitrineAtiva, false)
  assert.equal(loja.cobrancaEstoque?.tipoDeValor, 'desconto')
  assert.equal(loja.cobrancaEstoque?.descontoPercentual, 10)
  assert.equal(loja.financeiro?.ativo, true)
  assert.equal(loja.financeiro?.ate, '2099-12-31')
  assert.equal(loja.financeiro?.tipoDeValor, 'cortesia')
  const conta = (await payload.find({ collection: 'users', depth: 0, where: { email: { equals: email } } })).docs[0]
  assert.equal(conta.trocarSenha, true)
  assert.deepEqual(conta.tenants?.map(({ tenant }) => tenant), [dados.loja])

  // E-mail já usado: nada é criado, nem a empresa.
  const repetido = `Repetido ${randomUUID().slice(0, 6)}`
  assert.equal((await enviar({ nome: repetido, email, financeiro: {} })).status, 400)
  // Plano de outro módulo é recusado pelos campos da loja e a transação desfaz a empresa.
  assert.equal((await enviar({ nome: repetido, estoque: { cobranca: { planoContratado: plano('financeiro') } } })).status, 400)
  assert.equal((await payload.count({ collection: 'tenants', where: { nome: { equals: repetido } } })).totalDocs, 0)
})

test('conta do convite: o Dev a vê em Precisam de atenção e libera em Novo cliente, sem trocar a senha', async (t) => {
  const { POST } = await import('../src/app/(payload)/api/clientes/route')
  const { dadosDoInicio } = await import('../src/clientes/inicio-dados')
  const dev = await login(demoEmails.dev)
  const { token } = await payload.login({ collection: 'users', data: { email: demoEmails.dev, password } })
  const email = `aguardando-${randomUUID().slice(0, 8)}@estoque.test`
  const nome = `Liberado ${randomUUID().slice(0, 6)}`
  const conta = await payload.create({ collection: 'users', overrideAccess: true, data: { email, password, role: 'admin', tenants: [] } })
  t.after(async () => {
    await payload.delete({ collection: 'users', id: conta.id })
    await payload.delete({ collection: 'tenants', where: { nome: { equals: nome } } })
  })

  const { pendencias } = await dadosDoInicio(payload, dev)
  assert.ok(pendencias.some(({ nome: quem, href }) => quem === email && href === `/admin/clientes/novo?conta=${conta.id}`))

  const enviar = (corpo: object) => POST(new Request('http://127.0.0.1/api/clientes', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `JWT ${token}` }, body: JSON.stringify(corpo),
  }))
  const resposta = await enviar({ nome, conta: conta.id, financeiro: { cobranca: { tipoDeValor: 'cortesia' } } })
  const dados = await resposta.json()
  assert.equal(resposta.status, 201, dados.message)
  assert.equal(dados.liberada, email)
  assert.equal(dados.senha, undefined)
  const liberada = await login(email)
  assert.deepEqual(liberada.tenants?.map(({ tenant }) => typeof tenant === 'object' ? tenant.id : tenant), [dados.loja])
  assert.equal(liberada.trocarSenha, false)
  // Já liberada, a mesma conta não serve para outra empresa.
  assert.equal((await enviar({ nome: `${nome} 2`, conta: conta.id, financeiro: {} })).status, 400)
})

test('primeiro acesso: só o Dev marca a senha inicial e o cliente só sai dela criando a própria', async (t) => {
  const dev = await login(demoEmails.dev)
  const norte = await login(demoEmails.norte)
  const lojaNorte = typeof norte.tenants?.[0]?.tenant === 'object' ? norte.tenants[0].tenant.id : norte.tenants?.[0]?.tenant as number
  const email = `primeiro-${randomUUID().slice(0, 8)}@estoque.test`
  const cliente = await payload.create({
    collection: 'users', overrideAccess: false, user: dev,
    data: { email, password: 'senha-inicial-1', role: 'admin', trocarSenha: true, tenants: [{ tenant: lojaNorte }] },
  })
  t.after(async () => { await payload.delete({ collection: 'users', id: cliente.id }) })
  assert.equal(cliente.trocarSenha, true)

  const proprio = { ...cliente, collection: 'users' as const }
  // Desmarcar sem senha nova não vale; o cliente também não marca a conta de ninguém.
  await payload.update({ collection: 'users', id: cliente.id, overrideAccess: false, user: proprio, data: { trocarSenha: false } })
  assert.equal((await payload.findByID({ collection: 'users', id: cliente.id })).trocarSenha, true)
  await assert.rejects(payload.update({ collection: 'users', id: norte.id, overrideAccess: false, user: proprio, data: { trocarSenha: true } }))

  await payload.update({ collection: 'users', id: cliente.id, overrideAccess: false, user: proprio, data: { password: 'senha-do-cliente-2' } })
  assert.equal((await payload.findByID({ collection: 'users', id: cliente.id })).trocarSenha, false, 'senha própria encerra o primeiro acesso')
  await payload.login({ collection: 'users', data: { email, password: 'senha-do-cliente-2' } })
  await assert.rejects(payload.login({ collection: 'users', data: { email, password: 'senha-inicial-1' } }), 'a senha inicial deixa de valer')

  // O Dev pode gerar uma senha inicial nova, que volta a exigir a troca.
  await payload.update({ collection: 'users', id: cliente.id, overrideAccess: false, user: dev, data: { password: 'senha-inicial-3', trocarSenha: true } })
  assert.equal((await payload.findByID({ collection: 'users', id: cliente.id })).trocarSenha, true)
})

test('cliente sem o módulo de loja não acessa produtos, estoque nem vitrine', async (t) => {
  const sul = await login(demoEmails.sul)
  const lojaSul = typeof sul.tenants?.[0]?.tenant === 'object' ? sul.tenants[0].tenant.id : sul.tenants?.[0]?.tenant as number
  const { buscarVitrine } = await import('../src/lojas/vitrine')
  t.after(async () => { await payload.update({ collection: 'tenants', id: lojaSul, data: { usaLoja: true } }) })

  const antes = await payload.find({ collection: 'products', overrideAccess: false, user: sul })
  assert.ok(antes.totalDocs > 0)

  await payload.update({ collection: 'tenants', id: lojaSul, overrideAccess: false, user: sul, data: { usaLoja: false } })
  assert.notEqual((await payload.findByID({ collection: 'tenants', id: lojaSul })).usaLoja, false)

  await payload.update({ collection: 'tenants', id: lojaSul, data: { usaLoja: false } })
  await assert.rejects(payload.find({ collection: 'products', overrideAccess: false, user: sul }), accessDenied)
  await assert.rejects(payload.find({ collection: 'movimentacoes-estoque', overrideAccess: false, user: sul }), accessDenied)
  await assert.rejects(payload.create({ collection: 'categorias', data: { nome: 'Sem loja', tenant: lojaSul }, overrideAccess: false, user: sul }), accessDenied)
  assert.equal(await buscarVitrine('casa-sul'), null)
})
