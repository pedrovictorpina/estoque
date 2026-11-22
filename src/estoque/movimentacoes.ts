import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { randomBytes } from 'node:crypto'
import {
  APIError, type CollectionAfterChangeHook, type CollectionBeforeDeleteHook,
  type CollectionBeforeOperationHook, type CollectionBeforeValidateHook, type Payload, type PayloadRequest,
} from 'payload'

import type { Product } from '../payload-types'

type Tipo = 'inicial' | 'entrada' | 'saida' | 'ajuste'
type Produto = Pick<Product, 'id' | 'nome' | 'tenant' | 'estoque'> & { sku?: string | null }
type Transacao = NonNullable<Awaited<PayloadRequest['transactionID']>>

export function normalizarSku(valor: unknown) {
  return typeof valor === 'string' ? valor.trim().toUpperCase() : ''
}

export function skuValido(valor: string) {
  return /^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(valor)
}

export const definirSkuDoProduto: CollectionBeforeValidateHook<Product> = ({ data, originalDoc }) => {
  if (!data) return data
  if (data.sku != null && typeof data.sku !== 'string') return data
  data.sku = normalizarSku(data.sku) || originalDoc?.sku || `EST-${randomBytes(8).toString('hex').toUpperCase()}`
  return data
}

export async function travarEstoque(payload: Payload, transactionID: Transacao | undefined) {
  if (!transactionID || payload.db.name !== 'postgres') throw new Error('Movimentações exigem uma transação PostgreSQL.')
  const sessao = (payload.db as Pick<PostgresAdapter, 'sessions'>).sessions[transactionID]
  if (!sessao) throw new Error('A transação do estoque está indisponível.')
  // shortcut: serializa gravações do catálogo, se o volume exigir particione por loja e ordene operações em lote.
  await sessao.db.execute(sql`SELECT pg_advisory_xact_lock(715968, 1)`)
}

export const travarOperacaoDoProduto: CollectionBeforeOperationHook = async ({ operation, overrideAccess, req }) => {
  if (!overrideAccess && !req.user) return
  if (operation === 'create' || operation === 'update' || operation === 'delete') {
    await travarEstoque(req.payload, await req.transactionID)
  }
}

function lojaDoProduto(produto?: Produto | null) {
  const tenant = produto?.tenant
  return typeof tenant === 'object' ? tenant?.id : tenant
}

async function escreverMovimento(req: Partial<PayloadRequest> & { payload: Payload }, produto: Produto, tipo: Tipo, saldoAnterior: number, saldoNovo: number, ocorridoEm: string, motivo: string) {
  const tenant = lojaDoProduto(produto)
  if (!tenant) return
  await req.payload.create({
    collection: 'movimentacoes-estoque', overrideAccess: true, req, depth: 0,
    data: {
      tenant, produtoId: produto.id, produtoNome: produto.nome, sku: produto.sku,
      tipo, saldoAnterior, saldoNovo, quantidade: saldoNovo - saldoAnterior, ocorridoEm,
      operador: req.user?.email || 'sistema@estoque.invalid', motivo,
    },
  })
}

async function assegurarSaldoInicial(req: Partial<PayloadRequest> & { payload: Payload }, produto: Produto, ocorridoEm: string) {
  const tenant = lojaDoProduto(produto)
  if (!tenant) return false
  const { totalDocs } = await req.payload.count({
    collection: 'movimentacoes-estoque', overrideAccess: true, req,
    where: { tenant: { equals: tenant }, produtoId: { equals: produto.id } },
  })
  if (totalDocs) return false
  await escreverMovimento(req, produto, 'inicial', 0, produto.estoque, ocorridoEm, 'Registro do saldo inicial')
  return true
}

export const auditarAlteracaoDeProduto: CollectionAfterChangeHook<Product> = async ({ operation, doc, previousDoc, req }) => {
  const atual = await req.payload.findByID({ collection: 'products', id: doc.id, depth: 0, overrideAccess: true, req })
  const ocorridoEm = new Date().toISOString()
  if (operation === 'create' || !lojaDoProduto(previousDoc)) {
    await assegurarSaldoInicial(req, atual, ocorridoEm)
    return doc
  }

  if (lojaDoProduto(previousDoc) !== lojaDoProduto(atual)) {
    await assegurarSaldoInicial(req, previousDoc, ocorridoEm)
    await escreverMovimento(req, previousDoc, 'saida', previousDoc.estoque, 0, ocorridoEm, 'Transferência de loja')
    await escreverMovimento(req, atual, 'entrada', 0, atual.estoque, ocorridoEm, 'Transferência de loja')
  } else if (previousDoc.estoque !== atual.estoque) {
    await assegurarSaldoInicial(req, previousDoc, ocorridoEm)
    const tipo = req.context.tipoEstoque
    const motivo = req.context.motivoEstoque
    await escreverMovimento(req, atual, tipo === 'entrada' || tipo === 'saida' ? tipo : 'ajuste',
      previousDoc.estoque, atual.estoque, ocorridoEm, typeof motivo === 'string' ? motivo : 'Alteração no cadastro do produto')
  }
  return doc
}

export const auditarExclusaoDeProduto: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const produto = await req.payload.findByID({ collection: 'products', id, depth: 0, overrideAccess: true, req })
  const ocorridoEm = new Date().toISOString()
  await assegurarSaldoInicial(req, produto, ocorridoEm)
  if (produto.estoque > 0) await escreverMovimento(req, produto, 'saida', produto.estoque, 0, ocorridoEm, 'Exclusão do produto')
}

export async function inicializarEstoque(payload: Payload) {
  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('Não foi possível iniciar a implantação do estoque.')
  try {
    await travarEstoque(payload, transactionID)
    const req = { payload, transactionID }
    const { docs } = await payload.find({ collection: 'products', overrideAccess: true, req, depth: 0, pagination: false, sort: 'id' })
    let aberturas = 0
    const ocorridoEm = new Date().toISOString()
    for (let produto of docs) {
      if (!produto.sku) {
        produto = await payload.update({ collection: 'products', id: produto.id, data: { sku: `EST-${randomBytes(8).toString('hex').toUpperCase()}` }, depth: 0, overrideAccess: true, req })
      }
      if (await assegurarSaldoInicial(req, produto, ocorridoEm)) aberturas++
    }
    await payload.db.commitTransaction(transactionID)
    return { aberturas }
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    throw error
  }
}

export async function registrarMovimentacao(payload: Payload, user: PayloadRequest['user'], input: unknown) {
  if (!user) throw new APIError('Entre no painel para movimentar o estoque.', 401)
  if (!input || typeof input !== 'object') throw new APIError('Informe os dados da movimentação.', 400)
  const { produtoId, tipo, quantidade, motivo: motivoBruto } = input as Record<string, unknown>
  const motivo = typeof motivoBruto === 'string' ? motivoBruto.trim() : ''
  if (typeof produtoId !== 'number' || !Number.isSafeInteger(produtoId) || produtoId < 1 ||
      (tipo !== 'entrada' && tipo !== 'saida' && tipo !== 'ajuste') ||
      typeof quantidade !== 'number' || !Number.isSafeInteger(quantidade) || quantidade < (tipo === 'ajuste' ? 0 : 1) ||
      !motivo.length || motivo.length > 250) {
    throw new APIError('Informe um produto, uma quantidade válida e um motivo com até 250 caracteres.', 400)
  }

  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('Não foi possível iniciar a movimentação.')
  try {
    await travarEstoque(payload, transactionID)
    const req = { transactionID, context: { tipoEstoque: tipo, motivoEstoque: motivo } }
    const produto = await payload.findByID({ collection: 'products', id: produtoId, req, user, overrideAccess: false, depth: 0, disableErrors: true })
    if (!produto) throw new APIError('Produto indisponível para esta conta.', 404)
    const saldo = tipo === 'ajuste' ? quantidade : produto.estoque + (tipo === 'entrada' ? quantidade : -quantidade)
    if (!Number.isSafeInteger(saldo) || saldo < 0) throw new APIError('Essa movimentação resultaria em um saldo inválido.', 409)
    if (saldo !== produto.estoque) await payload.update({ collection: 'products', id: produto.id, data: { estoque: saldo }, req, user, overrideAccess: false, depth: 0 })
    await payload.db.commitTransaction(transactionID)
    return { produtoId, saldo }
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    throw error
  }
}
