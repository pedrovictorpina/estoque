import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import {
  getFieldsToSign, jwtSign, mergeHeaders,
  type AuthStrategy, type CollectionAfterLoginHook, type CollectionAfterLogoutHook, type CollectionBeforeChangeHook,
  type Payload, type PayloadRequest,
} from 'payload'
import { addSessionToUser, generateCookie, generatePayloadCookie, parseCookies } from 'payload/shared'

import type { User } from '../payload-types'
import { contaLiberada } from './autenticacao'
import { cookieDoAcessoLembrado, cookieDoPedido, diasDoAcessoLembrado } from './lembrar-acesso-cookies'

type AcessoLembrado = { hash: string; expiraEm: string }

const duracaoMs = diasDoAcessoLembrado * 24 * 60 * 60 * 1000
const formatoDoCookie = /^(\d+)\.([A-Za-z0-9_-]{43})$/

const resumo = (segredo: string) => createHash('sha256').update(segredo).digest()

function acessosValidos(lista: unknown): AcessoLembrado[] {
  const agora = Date.now()
  return (Array.isArray(lista) ? lista : []).flatMap((item) =>
    item && typeof item.hash === 'string' && new Date(item.expiraEm).getTime() > agora
      ? [{ hash: item.hash, expiraEm: new Date(item.expiraEm).toISOString() }] : [])
}

function lerCookie(headers: Headers) {
  const [, id, segredo] = parseCookies(headers).get(cookieDoAcessoLembrado)?.match(formatoDoCookie) ?? []
  const userId = Number(id)
  return segredo && Number.isSafeInteger(userId) ? { userId, segredo } : null
}

/** Mesma regra do Payload para aceitar o cookie de sessão: bloqueia pedidos de outros sites (CSRF). */
function origemConfiavel(headers: Headers, payload: Payload, metodo?: string) {
  const origem = headers.get('Origin')
  if (origem) return payload.config.csrf.length === 0 || payload.config.csrf.includes(origem)
  if (payload.config.csrf.length === 0) return true
  const site = headers.get('Sec-Fetch-Site')
  if (site === 'same-origin' || site === 'same-site' || site === 'none') return true
  return site === 'cross-site' && headers.get('Sec-Fetch-Mode') === 'navigate' &&
    headers.get('Sec-Fetch-Dest') === 'document' && (!metodo || ['GET', 'HEAD'].includes(metodo.toUpperCase()))
}

function cookieSeguro(payload: Payload) {
  return Boolean(payload.collections.users.config.auth.cookies.secure) || payload.config.serverURL?.startsWith('https://')
}

function montarCookie(payload: Payload, valor: string, expira: Date) {
  return generateCookie<false>({
    name: cookieDoAcessoLembrado, value: valor, expires: expira,
    httpOnly: true, path: '/', sameSite: 'Lax', secure: cookieSeguro(payload), returnCookieAsObject: false,
  })
}

async function salvarAcessos(payload: Payload, userId: number, acessos: AcessoLembrado[], req?: Partial<PayloadRequest>) {
  await payload.update({
    collection: 'users', id: userId, data: { acessosLembrados: acessos },
    overrideAccess: true, depth: 0, req, context: { acessoLembrado: true },
  })
}

/** Grava um novo acesso lembrado e devolve o valor do cookie (só o resumo fica no banco). */
export async function registrarAcessoLembrado(payload: Payload, user: Pick<User, 'id' | 'acessosLembrados'>, req?: Partial<PayloadRequest>) {
  const segredo = randomBytes(32).toString('base64url')
  const expira = new Date(Date.now() + duracaoMs)
  // shortcut: guarda até 5 navegadores por conta, o mais antigo sai primeiro; amplie se alguém usar mais aparelhos.
  const acessos = [...acessosValidos(user.acessosLembrados), { hash: resumo(segredo).toString('hex'), expiraEm: expira.toISOString() }].slice(-5)
  await salvarAcessos(payload, user.id, acessos, req)
  return { valor: `${user.id}.${segredo}`, expira }
}

/** Remove do banco o acesso lembrado correspondente ao cookie. */
export async function esquecerAcessoLembrado(payload: Payload, headers: Headers, req?: Partial<PayloadRequest>) {
  const cookie = lerCookie(headers)
  if (!cookie) return
  const user = await payload.findByID({ collection: 'users', id: cookie.userId, depth: 0, overrideAccess: true, disableErrors: true, req })
  if (!user) return
  const alvo = resumo(cookie.segredo).toString('hex')
  const acessos = acessosValidos(user.acessosLembrados)
  const restantes = acessos.filter(({ hash }) => hash !== alvo)
  if (restantes.length !== acessos.length) await salvarAcessos(payload, user.id, restantes, req)
}

function adicionarCookie(req: PayloadRequest, cookie: string) {
  req.responseHeaders = mergeHeaders(new Headers({ 'Set-Cookie': cookie }), req.responseHeaders ?? new Headers())
}

export const lembrarAoEntrar: CollectionAfterLoginHook = async ({ req, user }) => {
  if (parseCookies(req.headers).get(cookieDoPedido) !== '1') return user
  const { valor, expira } = await registrarAcessoLembrado(req.payload, user as User, req)
  adicionarCookie(req, montarCookie(req.payload, valor, expira))
  return user
}

export const esquecerAoSair: CollectionAfterLogoutHook = async ({ req }) => {
  await esquecerAcessoLembrado(req.payload, req.headers, req)
  adicionarCookie(req, montarCookie(req.payload, '', new Date(0)))
}

/** Trocar a senha encerra todos os acessos lembrados da conta. */
export const esquecerAoTrocarSenha: CollectionBeforeChangeHook = ({ data, context }) =>
  data?.password && !context.acessoLembrado ? { ...data, acessosLembrados: [] } : data

/** Quando o próprio cliente troca a senha, a senha inicial do Dev deixa de existir e ele não precisa mais criar uma. */
export const senhaPropriaCriada: CollectionBeforeChangeHook = ({ data, originalDoc, req }) =>
  data?.password && originalDoc && req.user?.id === originalDoc.id ? { ...data, trocarSenha: false } : data

/**
 * Quando o token do Payload já expirou mas o navegador tem um acesso lembrado válido,
 * abre uma sessão nova e devolve o cookie do Payload, como se fosse um login.
 */
export const estrategiaAcessoLembrado: AuthStrategy = {
  name: 'acesso-lembrado',
  authenticate: async ({ headers, payload, canSetHeaders, isGraphQL, req }) => {
    const semUsuario = { user: null }
    if (parseCookies(headers).get(`${payload.config.cookiePrefix}-token`)) return semUsuario
    const cookie = lerCookie(headers)
    if (!cookie || !origemConfiavel(headers, payload, req?.method)) return semUsuario

    const colecao = payload.collections.users.config
    const conta = await payload.db.findOne<User & Record<string, unknown>>({ collection: 'users', where: { id: { equals: cookie.userId } } })
    if (!conta || !contaLiberada(conta)) return semUsuario
    const recebido = resumo(cookie.segredo)
    const valido = acessosValidos(conta.acessosLembrados).some(({ hash }) => {
      const salvo = Buffer.from(hash, 'hex')
      return salvo.length === recebido.length && timingSafeEqual(salvo, recebido)
    })
    if (!valido) return semUsuario

    const user = await payload.findByID({
      collection: 'users', id: conta.id, depth: isGraphQL ? 0 : colecao.auth.depth, overrideAccess: true, disableErrors: true,
    })
    if (!user) return semUsuario
    // Páginas do painel não podem gravar cookies; a próxima chamada à API abre a sessão.
    if (!canSetHeaders) return { user: { ...user, collection: 'users', _strategy: 'local-jwt' } }

    const { sid } = await addSessionToUser({ collectionConfig: colecao, payload, req: { payload } as PayloadRequest, user: conta })
    const { token } = await jwtSign({
      fieldsToSign: getFieldsToSign({ collectionConfig: colecao, email: user.email, sid, user: { ...user, collection: 'users' } }),
      secret: payload.secret,
      tokenExpiration: colecao.auth.tokenExpiration,
    })
    const cookieDoPayload = generatePayloadCookie({ collectionAuthConfig: colecao.auth, cookiePrefix: payload.config.cookiePrefix, token })
    return {
      user: { ...user, collection: 'users', _sid: sid, _strategy: 'local-jwt' },
      responseHeaders: new Headers({ 'Set-Cookie': cookieDoPayload }),
    }
  },
}
