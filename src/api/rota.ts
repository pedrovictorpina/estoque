import config from '@payload-config'
import { createLocalReq, getPayload, type Payload, type PayloadRequest } from 'payload'

import { isDev } from '../acessos/papeis'
import { ErroHttp } from './erros'

type Opcoes = {
  /** Mensagem do 403 para pedidos de outra origem (fora do `csrf`); sem ela, a origem não é conferida. */
  origem?: string
  /** Mensagem do 401 sem login. */
  exigeLogin?: string
  /** Mensagem do 403 para quem não é Dev; use junto com `exigeLogin`. */
  exigeDev?: string
}
type Usuario = PayloadRequest['user']
type Contexto<U extends Usuario> = { payload: Payload; req: PayloadRequest; user: U }

/** O que toda rota própria repete: Payload, origem, usuário da sessão (sem o autologin do dev) e `req` local com ele. */
export async function contextoDaRota(request: Request, opcoes: Opcoes & { exigeLogin: string }): Promise<Contexto<NonNullable<Usuario>>>
export async function contextoDaRota(request: Request, opcoes?: Opcoes): Promise<Contexto<Usuario>>
export async function contextoDaRota(request: Request, { origem, exigeLogin, exigeDev }: Opcoes = {}): Promise<Contexto<Usuario>> {
  const payload = await getPayload({ config })
  const origin = request.headers.get('origin')
  if (origem && origin && !payload.config.csrf.includes(origin)) throw new ErroHttp(403, origem)
  const headers = new Headers(request.headers)
  headers.set('DisableAutologin', 'true')
  const req = await createLocalReq({ req: { headers, method: request.method } }, payload)
  const { user } = await payload.auth({ headers, req })
  if (exigeLogin && !user) throw new ErroHttp(401, exigeLogin)
  if (exigeDev && !isDev(user)) throw new ErroHttp(403, exigeDev)
  req.user = user
  return { payload, req, user }
}
