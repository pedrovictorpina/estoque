import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'

import { isDev } from '../lojas/collections'
import { dataCivilValida, estadoDoAcesso, renovarAte, type EstadoAcesso } from './datas'

export class AcessoError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

function exigirDev(usuario: PayloadRequest['user']) {
  if (!usuario) throw new AcessoError(401, 'Entre no painel para gerenciar acessos.')
  if (!isDev(usuario)) throw new AcessoError(403, 'Somente o Dev pode gerenciar acessos.')
  return usuario
}

async function buscarCliente(payload: Payload, id: number, req?: Partial<PayloadRequest>) {
  const cliente = await payload.findByID({
    collection: 'users', id, depth: 0, disableErrors: true, overrideAccess: true, req,
    select: { role: true, acessoLimitado: true, acessoAte: true, acessoSuspenso: true },
  })
  if (!cliente) throw new AcessoError(404, 'Cliente não encontrado.')
  if (cliente.role !== 'admin') throw new AcessoError(403, 'O controle de acesso se aplica apenas às contas dos clientes.')
  return estadoDoAcesso(cliente)
}

function lerAlteracao(valor: unknown) {
  if (!valor || typeof valor !== 'object') throw new AcessoError(400, 'Informe a alteração de acesso.')
  const { acao, acessoLimitado, acessoAte, acessoSuspenso, motivo } = valor as Record<string, unknown>
  if (motivo != null && (typeof motivo !== 'string' || motivo.trim().length > 500)) {
    throw new AcessoError(400, 'Informe um motivo com até 500 caracteres.')
  }
  const observacao = typeof motivo === 'string' ? motivo.trim() || null : null
  if (acao === 'renovar') return { motivo: observacao }
  if (acao !== 'salvar' || typeof acessoLimitado !== 'boolean' || typeof acessoSuspenso !== 'boolean') {
    throw new AcessoError(400, 'Informe as opções de acesso.')
  }
  if (acessoLimitado && !dataCivilValida(acessoAte)) {
    throw new AcessoError(400, 'Informe uma data de acesso válida.')
  }
  return { motivo: observacao, estado: estadoDoAcesso({ acessoLimitado, acessoAte: acessoLimitado && dataCivilValida(acessoAte) ? acessoAte : null, acessoSuspenso }) }
}

async function buscarEventos(payload: Payload, id: number) {
  const { docs } = await payload.find({
    collection: 'historico-acessos', depth: 0, overrideAccess: true, pagination: false,
    where: { usuarioId: { equals: id } }, sort: ['-createdAt', '-id'],
    select: { createdAt: true, operador: true, anterior: true, novo: true, motivo: true },
  })
  return docs
}

export async function listarHistorico(payload: Payload, usuario: PayloadRequest['user'], id: number) {
  exigirDev(usuario)
  await buscarCliente(payload, id)
  return buscarEventos(payload, id)
}

export async function consultarAcesso(payload: Payload, usuario: PayloadRequest['user'], id: number) {
  exigirDev(usuario)
  const estado = await buscarCliente(payload, id)
  return { ...estado, historico: await buscarEventos(payload, id) }
}

export async function alterarAcesso(payload: Payload, usuario: PayloadRequest['user'], id: number, valor: unknown): Promise<EstadoAcesso> {
  const dev = exigirDev(usuario)
  const alteracao = lerAlteracao(valor)
  if (payload.db.name !== 'postgres') throw new Error('O controle de acesso exige PostgreSQL.')
  const transactionID = await payload.db.beginTransaction()
  if (transactionID == null) throw new Error('O histórico de acesso exige transações.')

  try {
    const session = (payload.db as Pick<PostgresAdapter, 'sessions'>).sessions[transactionID]
    if (!session) throw new Error('Transação de acesso indisponível.')
    await session.db.execute(sql`SELECT id FROM users WHERE id = ${id} FOR UPDATE`)

    const req = { transactionID }
    const anterior = await buscarCliente(payload, id, req)
    const novo = alteracao.estado ?? { ...anterior, acessoLimitado: true, acessoAte: renovarAte(anterior) }
    if (novo.acessoLimitado !== anterior.acessoLimitado || novo.acessoAte !== anterior.acessoAte || novo.acessoSuspenso !== anterior.acessoSuspenso) {
      await payload.update({ collection: 'users', id, req, data: novo, overrideAccess: true, depth: 0 })
      await payload.create({
        collection: 'historico-acessos', req, overrideAccess: true,
        data: { usuarioId: id, operador: dev.email, anterior, novo, motivo: alteracao.motivo },
      })
    }
    await payload.db.commitTransaction(transactionID)
    return novo
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    throw error
  }
}
