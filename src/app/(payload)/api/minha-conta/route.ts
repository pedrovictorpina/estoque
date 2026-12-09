import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'
import { generatePayloadCookie } from 'payload/shared'

import { AcessoError } from '@/acessos/server'

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
const SENHA_MINIMA = 8

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** A própria conta: criar a senha no primeiro acesso, trocar a senha (com a atual) e pedir ao Dev a troca do e-mail. */
export async function POST(request: Request) {
  try {
    const payload = await getPayload({ config })
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) throw new AcessoError(403, 'Abra o painel pelo endereço configurado.')
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new AcessoError(401, 'Entre no painel para alterar sua conta.')
    req.user = user

    const corpo: unknown = await request.json().catch(() => null)
    const dados = (corpo && typeof corpo === 'object' ? corpo : {}) as Record<string, unknown>

    if (dados.acao === 'senha') {
      const { atual, nova } = dados
      if (typeof atual !== 'string' || !atual) throw new AcessoError(400, 'Informe a senha atual.')
      if (typeof nova !== 'string' || nova.length < SENHA_MINIMA || nova.length > 128) {
        throw new AcessoError(400, `A nova senha precisa ter de ${SENHA_MINIMA} a 128 caracteres.`)
      }
      // Login num pedido à parte: confere a senha atual (e conta tentativas) sem mexer nos cookies desta resposta.
      const conferencia = await createLocalReq({}, payload)
      const valida = await payload.login({ collection: 'users', data: { email: user.email, password: atual }, req: conferencia }).then(() => true, () => false)
      if (!valida) throw new AcessoError(400, 'A senha atual não confere.')
      // Trocar a senha encerra as sessões abertas; o app manda o cliente entrar de novo.
      await payload.update({ collection: 'users', id: user.id, data: { password: nova }, overrideAccess: false, req })
      return resposta({ ok: true })
    }

    if (dados.acao === 'primeira-senha') {
      // Primeiro acesso: quem entrou com a senha inicial do Dev cria a dele sem repetir a inicial.
      if (!user.trocarSenha) throw new AcessoError(400, 'Sua conta já tem uma senha própria.')
      const { nova } = dados
      if (typeof nova !== 'string' || nova.length < SENHA_MINIMA || nova.length > 128) {
        throw new AcessoError(400, `A nova senha precisa ter de ${SENHA_MINIMA} a 128 caracteres.`)
      }
      await payload.update({ collection: 'users', id: user.id, data: { password: nova, trocarSenha: false }, overrideAccess: false, req })
      // Trocar a senha encerra as sessões; entra de novo com a senha nova para o cliente seguir sem outro login.
      const { token } = await payload.login({ collection: 'users', data: { email: user.email, password: nova }, req: await createLocalReq({}, payload) })
      const cookie = token && generatePayloadCookie({ collectionAuthConfig: payload.collections.users.config.auth, cookiePrefix: payload.config.cookiePrefix, token })
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } })
    }

    if (dados.acao === 'pedir-email') {
      const email = typeof dados.email === 'string' ? dados.email.trim().toLowerCase() : ''
      if (!emailValido(email)) throw new AcessoError(400, 'Informe um e-mail válido.')
      if (email === user.email) throw new AcessoError(400, 'Este já é o e-mail da sua conta.')
      await payload.update({ collection: 'users', id: user.id, data: { emailSolicitado: email }, overrideAccess: true, req })
      return resposta({ emailSolicitado: email })
    }

    throw new AcessoError(400, 'Ação desconhecida.')
  } catch (erro) {
    if (erro instanceof AcessoError) return resposta({ error: erro.message }, erro.status)
    console.error('Falha ao alterar a própria conta', erro)
    return resposta({ error: 'Não foi possível concluir. Tente de novo.' }, 500)
  }
}
