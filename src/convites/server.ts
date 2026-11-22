import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { createHash, randomBytes } from 'node:crypto'
import { ValidationError, type Payload, type PayloadRequest, type Where } from 'payload'

import { isDev } from '../lojas/collections'
import type { ConviteResumo, SituacaoConvite } from './gestao'

const inviteLifetime = 72 * 60 * 60 * 1000

export class InviteError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function inviteOrigins(serverURL: string | undefined) {
  const url = URL.parse(serverURL ?? '')
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
    url.pathname !== '/' || url.search || url.hash) return []

  const origins = [url.origin]
  if (process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.hostname = url.hostname === 'localhost' ? '127.0.0.1' : 'localhost'
    origins.push(url.origin)
  }
  return origins
}

function configuredOrigin(payload: Payload) {
  const [origin] = inviteOrigins(payload.config.serverURL)
  if (!origin) {
    throw new InviteError(503, 'O endereço público do cadastro ainda precisa ser configurado.')
  }
  return origin
}

function requireDev(user: PayloadRequest['user']) {
  if (!user) throw new InviteError(401, 'Entre no painel para gerenciar convites.')
  if (!isDev(user)) throw new InviteError(403, 'Somente o Dev pode gerenciar convites.')
}

export async function issueInvite(payload: Payload, user: PayloadRequest['user']) {
  requireDev(user)

  const link = new URL('/cadastro', configuredOrigin(payload))
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + inviteLifetime).toISOString()
  const convite = await payload.create({
    collection: 'convites',
    overrideAccess: true,
    data: { tokenHash: hashToken(token), expiresAt },
  })
  link.hash = new URLSearchParams({ token }).toString()
  return { id: convite.id, url: link.href, expiresAt }
}

export async function listInvites(
  payload: Payload, user: PayloadRequest['user'], situacao: SituacaoConvite | null, page: number,
) {
  requireDev(user)
  const agora = new Date()
  const situacoes: Record<SituacaoConvite, Where> = {
    pendente: { and: [{ redeemedAt: { exists: false } }, { revokedAt: { exists: false } }, { expiresAt: { greater_than: agora.toISOString() } }] },
    expirado: { and: [{ redeemedAt: { exists: false } }, { revokedAt: { exists: false } }, { expiresAt: { less_than_equal: agora.toISOString() } }] },
    revogado: { revokedAt: { exists: true } },
    usado: { redeemedAt: { exists: true } },
  }
  const { docs, hasNextPage } = await payload.find({
    collection: 'convites',
    depth: 0,
    overrideAccess: true,
    select: { createdAt: true, expiresAt: true, redeemedAt: true, revokedAt: true },
    sort: ['-createdAt', '-id'],
    where: situacao ? situacoes[situacao] : undefined,
    page,
    limit: 10,
  })
  return {
    convites: docs.map(({ id, createdAt, expiresAt, redeemedAt, revokedAt }): ConviteResumo => ({
      id,
      createdAt,
      expiresAt,
      situacao: revokedAt ? 'revogado' : redeemedAt ? 'usado' : Date.parse(expiresAt) <= agora.getTime() ? 'expirado' : 'pendente',
    })),
    hasNextPage,
  }
}

export async function revokeInvite(payload: Payload, user: PayloadRequest['user'], id: number) {
  requireDev(user)
  if (payload.db.name !== 'postgres') throw new Error('A gestão de convites exige PostgreSQL.')
  const db = payload.db as Pick<PostgresAdapter, 'drizzle'>
  const result = await db.drizzle.execute(sql`
    UPDATE convites
    SET revoked_at = clock_timestamp(), updated_at = clock_timestamp()
    WHERE id = ${id}
      AND redeemed_at IS NULL
      AND revoked_at IS NULL
      AND expires_at > clock_timestamp()
  `)
  if (result.rowCount !== 1) throw new InviteError(409, 'Este convite não está mais pendente.')
}

function parseRegistration(input: unknown) {
  if (!input || typeof input !== 'object') throw new InviteError(400, 'Preencha os dados do cadastro.')
  const { token, email, password, passwordConfirmation, storeName } = input as Record<string, unknown>
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new InviteError(400, 'Este link de convite é inválido.')
  }
  const address = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    throw new InviteError(400, 'Informe um e-mail válido.')
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new InviteError(400, 'Use uma senha com 12 a 128 caracteres.')
  }
  if (password !== passwordConfirmation) throw new InviteError(400, 'As senhas precisam ser iguais.')
  const name = typeof storeName === 'string' ? storeName.trim() : ''
  if (!name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new InviteError(400, 'Informe o nome da loja com até 100 caracteres.')
  }
  return { token, address, password, name }
}

function storefrontSlug(name: string) {
  const prefix = name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 67).replace(/-$/g, '')
  return `${prefix || 'loja'}-${randomBytes(6).toString('hex')}`
}

export async function redeemInvite(payload: Payload, input: unknown): Promise<void> {
  const { token, address, password, name } = parseRegistration(input)
  if (payload.db.name !== 'postgres') throw new Error('O cadastro por convite exige PostgreSQL.')
  const transactionID = await payload.db.beginTransaction()
  if (transactionID == null) throw new Error('O cadastro por convite exige transações.')

  try {
    const session = (payload.db as Pick<PostgresAdapter, 'sessions'>).sessions[transactionID]
    if (!session) throw new Error('Transação de cadastro indisponível.')

    // O UPDATE condicional garante que dois resgates não consumam o mesmo convite.
    const claim = await session.db.execute(sql`
      UPDATE convites
      SET redeemed_at = clock_timestamp(), updated_at = clock_timestamp()
      WHERE token_hash = ${hashToken(token)}
        AND redeemed_at IS NULL
        AND revoked_at IS NULL
        AND expires_at > clock_timestamp()
    `)
    if (claim.rowCount !== 1) throw new InviteError(410, 'Este convite já foi usado, expirou, foi revogado ou é inválido.')

    const req = { transactionID }
    const { docs: existing } = await payload.find({
      collection: 'users', depth: 0, limit: 1, overrideAccess: true, req,
      select: { email: true }, where: { email: { equals: address } },
    })
    if (existing.length) throw new InviteError(409, 'Já existe uma conta com este e-mail.')

    const tenant = await payload.create({
      collection: 'tenants', depth: 0, overrideAccess: true, req,
      data: { nome: name, slug: storefrontSlug(name), cor: '#155e53', tema: 'automatico', vitrineAtiva: false },
    })
    await payload.create({
      collection: 'users', depth: 0, overrideAccess: true, req,
      data: { email: address, password, role: 'admin', tenants: [{ tenant: tenant.id }] },
    })
    await payload.db.commitTransaction(transactionID)
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    if (error instanceof ValidationError) {
      if (error.data?.errors.some(({ path }) => path === 'email')) {
        throw new InviteError(409, 'Não foi possível cadastrar este e-mail. Confira o endereço informado.')
      }
      if (error.data?.errors.some(({ path }) => path === 'slug')) {
        throw new InviteError(409, 'Não foi possível reservar o endereço da loja. Tente novamente.')
      }
      throw new InviteError(400, 'Confira os dados informados e tente novamente.')
    }
    throw error
  }
}

export function inviteResponse(data: object, status: number) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function inviteFailure(error: unknown) {
  if (error instanceof InviteError) return inviteResponse({ message: error.message }, error.status)
  return inviteResponse({ message: 'Não foi possível concluir a operação. Tente novamente.' }, 500)
}
