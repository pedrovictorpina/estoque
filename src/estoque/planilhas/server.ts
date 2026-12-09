import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { createLocalReq, type Payload, type PayloadRequest } from 'payload'

import { travarEstoque } from '@/estoque/movimentacoes'

import { ErroPlanilha, type LinhaDeImportacao, type PreviaDaPlanilha } from './contrato'
import { lerLinhas, montarCatalogo, respostaExcel } from './workbook'

export function idDaLoja(valor: unknown) {
  const id = typeof valor === 'string' && /^[1-9]\d*$/.test(valor) ? Number(valor) : NaN
  if (!Number.isSafeInteger(id)) throw new ErroPlanilha(400, 'Selecione a loja para a planilha.')
  return id
}

async function checarLoja(req: PayloadRequest, loja: number) {
  const unidade = await req.payload.findByID({ collection: 'tenants', id: loja, depth: 0, req,
    overrideAccess: false, disableErrors: true, select: { nome: true, usaLoja: true } })
  if (!unidade || unidade.usaLoja === false) throw new ErroPlanilha(404, 'A loja selecionada não está disponível para sua conta.')
}

async function produtosDaLoja(req: PayloadRequest, loja: number, skus?: string[]) {
  if (skus?.length === 0) return []
  const { docs } = await req.payload.find({ collection: 'products', depth: 0, req, overrideAccess: false,
    pagination: false, sort: ['nome', 'id'],
    select: { sku: true, nome: true, descricao: true, precoCentavos: true, estoque: true, publicado: true, updatedAt: true },
    where: { tenant: { equals: loja }, ...(skus ? { sku: { in: skus } } : {}) },
  })
  return docs
}

export async function baixarCatalogo(req: PayloadRequest, loja: number, modelo: boolean) {
  await checarLoja(req, loja)
  const produtos = modelo ? [] : await produtosDaLoja(req, loja)
  return respostaExcel(montarCatalogo(produtos), modelo ? 'modelo-de-produtos' : 'catalogo-da-loja')
}

type ProdutoAtual = Awaited<ReturnType<typeof produtosDaLoja>>[number]

function organizarItem(linha: LinhaDeImportacao, produto: ProdutoAtual | undefined, alterarEstoque: boolean) {
  const estoqueAnterior = produto?.estoque ?? null
  const estoqueNovo = (alterarEstoque ? linha.estoque : undefined) ?? estoqueAnterior ?? 0
  const publicado = linha.publicado ?? produto?.publicado ?? false
  const dados = { nome: linha.nome, descricao: linha.descricao, precoCentavos: linha.precoCentavos, publicado }
  const fichaMudou = produto && (produto.nome !== dados.nome || (produto.descricao ?? '') !== dados.descricao ||
    produto.precoCentavos !== dados.precoCentavos || Boolean(produto.publicado) !== publicado)
  const estoqueMudou = alterarEstoque && estoqueAnterior !== null && estoqueAnterior !== estoqueNovo
  const acao: PreviaDaPlanilha['itens'][number]['acao'] = !produto ? 'criar' : fichaMudou || estoqueMudou ? 'atualizar' : 'manter'
  const previa = { linha: linha.linha, sku: linha.sku, nome: linha.nome, acao, dadosMudam: Boolean(fichaMudou), estoqueAnterior, estoqueNovo }

  return { previa, produto, dados, estoqueMudou }
}

function assinar(req: PayloadRequest, planilha: Buffer, loja: number, alterarEstoque: boolean, produtos: ProdutoAtual[]) {
  const versoes = produtos.map(({ id, sku, nome, descricao, precoCentavos, publicado, estoque, updatedAt }) =>
    [id, sku, nome, descricao, precoCentavos, publicado, estoque, updatedAt])
  return createHmac('sha256', req.payload.secret).update(JSON.stringify([
    req.user?.id, loja, alterarEstoque, createHash('sha256').update(planilha).digest('hex'), versoes,
  ])).digest('hex')
}

async function preparar(req: PayloadRequest, loja: number, alterarEstoque: boolean, planilha: Buffer, linhas: LinhaDeImportacao[]) {
  await checarLoja(req, loja)
  const produtos = await produtosDaLoja(req, loja, [...new Set(linhas.map(({ sku }) => sku))])
  const porSku = new Map(produtos.map((produto) => [produto.sku, produto]))
  const itens = linhas.map((linha) => organizarItem(linha, porSku.get(linha.sku), alterarEstoque))
  return { itens, revisao: assinar(req, planilha, loja, alterarEstoque, produtos) }
}

export async function preverImportacao(req: PayloadRequest, loja: number, alterarEstoque: boolean, planilha: Buffer): Promise<PreviaDaPlanilha> {
  const { linhas, erros } = lerLinhas(planilha)
  const { itens, revisao } = await preparar(req, loja, alterarEstoque, planilha, linhas)
  return { erros, revisao: erros.length ? null : revisao, itens: itens.map(({ previa }) => previa) }
}

export async function aplicarImportacao(req: PayloadRequest, loja: number, alterarEstoque: boolean, planilha: Buffer, revisao: unknown) {
  if (typeof revisao !== 'string' || !/^[0-9a-f]{64}$/.test(revisao)) {
    throw new ErroPlanilha(400, 'Revise a prévia antes de aplicar a importação.')
  }
  const { linhas, erros } = lerLinhas(planilha)
  if (erros.length) throw new ErroPlanilha(400, 'Corrija as linhas indicadas na prévia antes de importar.')
  const { payload } = req
  const transacao = await payload.db.beginTransaction()
  if (transacao == null) throw new Error('A importação exige suporte a transações.')

  try {
    await travarEstoque(payload, transacao)
    const reqImportacao = await createLocalReq({
      user: req.user ?? undefined,
      context: { motivoEstoque: 'Importação de planilha' },
      req: { transactionID: transacao, headers: req.headers },
    }, payload)
    const preparado = await preparar(reqImportacao, loja, alterarEstoque, planilha, linhas)
    if (!timingSafeEqual(Buffer.from(revisao, 'hex'), Buffer.from(preparado.revisao, 'hex'))) {
      throw new ErroPlanilha(409, 'O arquivo ou o catálogo mudou. Gere uma nova prévia antes de importar.')
    }

    let criados = 0
    let atualizados = 0
    for (const { previa, produto, dados, estoqueMudou } of preparado.itens) {
      if (previa.acao === 'manter') continue
      if (!produto) {
        await payload.create({ collection: 'products', depth: 0, overrideAccess: false, req: reqImportacao,
          data: { ...dados, tenant: loja, sku: previa.sku, estoque: previa.estoqueNovo } })
        criados++
      } else {
        await payload.update({ collection: 'products', id: produto.id, depth: 0, overrideAccess: false, req: reqImportacao,
          data: { ...dados, ...(estoqueMudou ? { estoque: previa.estoqueNovo } : {}) } })
        atualizados++
      }
    }

    await payload.db.commitTransaction(transacao)
    return { criados, atualizados }
  } catch (erro) {
    await payload.db.rollbackTransaction(transacao)
    throw erro
  }
}

export function exigeConta(req: PayloadRequest, user: PayloadRequest['user']): asserts user is NonNullable<PayloadRequest['user']> {
  if (!user) throw new ErroPlanilha(401, 'Entre no painel para usar as planilhas.')
  if (user.collection !== 'users' || !['admin', 'dev'].includes(user.role)) {
    throw new ErroPlanilha(403, 'Sua conta não tem acesso às planilhas de estoque.')
  }
  req.user = user
}
