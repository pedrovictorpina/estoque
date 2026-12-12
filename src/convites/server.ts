import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { createHash, randomBytes } from 'node:crypto'
import { ValidationError, type Payload, type PayloadRequest, type Where } from 'payload'

import { ErroHttp } from '../api/erros'
import { isDev } from '../acessos/papeis'
import type { Financeiro } from '../financeiro/assinatura'
import { LIMITE_DO_CASAL, pessoasDaLoja } from '../financeiro/casal'
import { lojasComModulo } from '../lojas/modulos'
import type { ConviteResumo, SituacaoConvite } from './gestao'

const inviteLifetime = 72 * 60 * 60 * 1000

export class InviteError extends ErroHttp {}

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

/** O cliente só convida para o financeiro de casal de que faz parte, e só enquanto há lugar. */
async function exigirLojaDoCasal(payload: Payload, user: PayloadRequest['user'], loja: number) {
  if (!user) throw new InviteError(401, 'Entre no financeiro para convidar alguém.')
  const liberadas = await lojasComModulo(payload, user, 'financeiro')
  if (liberadas !== 'todas' && !liberadas.includes(loja)) throw new InviteError(403, 'Você não faz parte deste financeiro.')
  const empresa = await payload.findByID({ collection: 'tenants', id: loja, depth: 0, overrideAccess: true, disableErrors: true, select: { financeiro: true } })
  if ((empresa?.financeiro as Financeiro | undefined)?.perfil !== 'casal') throw new InviteError(403, 'Convidar alguém é do financeiro do casal.')
  if ((await pessoasDaLoja(payload, loja)).length >= LIMITE_DO_CASAL) throw new InviteError(409, 'Vocês já são dois neste financeiro.')
}

/** Convite do Dev (sem loja: cria só a conta) ou do cliente do casal (com loja: a conta já entra no financeiro). */
export async function issueInvite(payload: Payload, user: PayloadRequest['user'], loja: number | null = null) {
  if (loja === null) requireDev(user)
  else {
    await exigirLojaDoCasal(payload, user, loja)
    // Um convite aberto por casal: gerar outro cancela o anterior.
    await (payload.db as Pick<PostgresAdapter, 'drizzle'>).drizzle.execute(sql`
      UPDATE convites SET revoked_at = clock_timestamp(), updated_at = clock_timestamp()
      WHERE loja_id = ${loja} AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > clock_timestamp()
    `)
  }

  const link = new URL('/cadastro', configuredOrigin(payload))
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + inviteLifetime).toISOString()
  const convite = await payload.create({
    collection: 'convites',
    overrideAccess: true,
    data: { tokenHash: hashToken(token), expiresAt, loja },
  })
  // O cadastro usa o texto do casal (a conta já entra no financeiro, sem esperar liberação).
  if (loja !== null) link.searchParams.set('casal', '1')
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

/** Convite pendente do financeiro do casal, para Ajustes mostrar que já há um aberto. */
export async function conviteAbertoDaLoja(payload: Payload, loja: number) {
  const { docs: [convite] } = await payload.find({
    collection: 'convites', depth: 0, limit: 1, pagination: false, overrideAccess: true, sort: '-createdAt',
    select: { expiresAt: true },
    where: { and: [{ loja: { equals: loja } }, { redeemedAt: { exists: false } }, { revokedAt: { exists: false } }, { expiresAt: { greater_than: new Date().toISOString() } }] },
  })
  return convite ? { id: convite.id, expiresAt: convite.expiresAt } : null
}

export async function revokeInvite(payload: Payload, user: PayloadRequest['user'], id: number) {
  if (!isDev(user)) {
    // O cliente cancela só o convite do próprio financeiro.
    const convite = await payload.findByID({ collection: 'convites', id, depth: 0, overrideAccess: true, disableErrors: true, select: { loja: true } })
    const loja = typeof convite?.loja === 'object' ? convite.loja?.id : convite?.loja
    if (!user || typeof loja !== 'number') requireDev(user)
    const liberadas = await lojasComModulo(payload, user, 'financeiro')
    if (liberadas !== 'todas' && !liberadas.includes(loja as number)) throw new InviteError(403, 'Este convite não é do seu financeiro.')
  }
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
  const { token, email, password, passwordConfirmation } = input as Record<string, unknown>
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new InviteError(400, 'Este link de convite é inválido.')
  }
  const address = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    throw new InviteError(400, 'Informe um e-mail válido.')
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new InviteError(400, 'Use uma senha com 8 a 128 caracteres.')
  }
  if (password !== passwordConfirmation) throw new InviteError(400, 'As senhas precisam ser iguais.')
  return { token, address, password }
}

/**
 * Convite do Dev: cria só a conta, sem loja nem módulo; o Dev libera o acesso depois, em Novo cliente (ver contasAguardando).
 * Convite do casal: a conta já entra na loja de quem convidou e devolve a loja.
 */
export async function redeemInvite(payload: Payload, input: unknown): Promise<{ loja: number | null }> {
  const { token, address, password } = parseRegistration(input)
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
      RETURNING loja_id
    `)
    if (claim.rowCount !== 1) throw new InviteError(410, 'Este convite já foi usado, expirou, foi revogado ou é inválido.')

    const req = { transactionID }
    const { docs: existing } = await payload.find({
      collection: 'users', depth: 0, limit: 1, overrideAccess: true, req,
      select: { email: true }, where: { email: { equals: address } },
    })
    if (existing.length) throw new InviteError(409, 'Já existe uma conta com este e-mail.')

    const loja = (claim.rows[0] as { loja_id?: number | null } | undefined)?.loja_id ?? null
    if (loja !== null && (await pessoasDaLoja(payload, loja, req)).length >= LIMITE_DO_CASAL) {
      throw new InviteError(409, 'Este financeiro já tem duas pessoas. Peça um convite novo a quem chamou você.')
    }
    await payload.create({
      collection: 'users', depth: 0, overrideAccess: true, req,
      data: { email: address, password, role: 'admin', tenants: loja === null ? [] : [{ tenant: loja }] },
    })
    await payload.db.commitTransaction(transactionID)
    return { loja }
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    if (error instanceof ValidationError) {
      if (error.data?.errors.some(({ path }) => path === 'email')) {
        throw new InviteError(409, 'Não foi possível cadastrar este e-mail. Confira o endereço informado.')
      }
      throw new InviteError(400, 'Confira os dados informados e tente novamente.')
    }
    throw error
  }
}
