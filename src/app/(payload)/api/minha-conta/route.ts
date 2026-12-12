import { createLocalReq } from 'payload'
import { generatePayloadCookie } from 'payload/shared'

import { ErroHttp, resposta } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
const SENHA_MINIMA = 8

/** A própria conta: criar a senha no primeiro acesso, trocar a senha (com a atual) e pedir ao Dev a troca do e-mail. */
export async function POST(request: Request) {
  try {
    const { payload, req, user } = await contextoDaRota(request, {
      origem: 'Abra o painel pelo endereço configurado.',
      exigeLogin: 'Entre no painel para alterar sua conta.',
    })

    const corpo: unknown = await request.json().catch(() => null)
    const dados = (corpo && typeof corpo === 'object' ? corpo : {}) as Record<string, unknown>

    if (dados.acao === 'senha') {
      const { atual, nova } = dados
      if (typeof atual !== 'string' || !atual) throw new ErroHttp(400, 'Informe a senha atual.')
      if (typeof nova !== 'string' || nova.length < SENHA_MINIMA || nova.length > 128) {
        throw new ErroHttp(400, `A nova senha precisa ter de ${SENHA_MINIMA} a 128 caracteres.`)
      }
      // Login num pedido à parte: confere a senha atual (e conta tentativas) sem mexer nos cookies desta resposta.
      const conferencia = await createLocalReq({}, payload)
      const valida = await payload.login({ collection: 'users', data: { email: user.email, password: atual }, req: conferencia }).then(() => true, () => false)
      if (!valida) throw new ErroHttp(400, 'A senha atual não confere.')
      // Trocar a senha encerra as sessões abertas; o app manda o cliente entrar de novo.
      await payload.update({ collection: 'users', id: user.id, data: { password: nova }, overrideAccess: false, req })
      return resposta({ ok: true })
    }

    if (dados.acao === 'primeira-senha') {
      // Primeiro acesso: quem entrou com a senha inicial do Dev cria a dele sem repetir a inicial.
      if (!user.trocarSenha) throw new ErroHttp(400, 'Sua conta já tem uma senha própria.')
      const { nova } = dados
      if (typeof nova !== 'string' || nova.length < SENHA_MINIMA || nova.length > 128) {
        throw new ErroHttp(400, `A nova senha precisa ter de ${SENHA_MINIMA} a 128 caracteres.`)
      }
      await payload.update({ collection: 'users', id: user.id, data: { password: nova, trocarSenha: false }, overrideAccess: false, req })
      // Trocar a senha encerra as sessões; entra de novo com a senha nova para o cliente seguir sem outro login.
      const { token } = await payload.login({ collection: 'users', data: { email: user.email, password: nova }, req: await createLocalReq({}, payload) })
      const cookie = token && generatePayloadCookie({ collectionAuthConfig: payload.collections.users.config.auth, cookiePrefix: payload.config.cookiePrefix, token })
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } })
    }

    if (dados.acao === 'pedir-email') {
      const email = typeof dados.email === 'string' ? dados.email.trim().toLowerCase() : ''
      if (!emailValido(email)) throw new ErroHttp(400, 'Informe um e-mail válido.')
      if (email === user.email) throw new ErroHttp(400, 'Este já é o e-mail da sua conta.')
      await payload.update({ collection: 'users', id: user.id, data: { emailSolicitado: email }, overrideAccess: true, req })
      return resposta({ emailSolicitado: email })
    }

    if (dados.acao === 'casal') {
      // Financeiro do casal: o nome que o par vê e o que ele vê dos meus lançamentos pessoais.
      const mudanca: { nome?: string; privacidadeFinanceiro?: 'tudo' | 'valor' } = {}
      if (dados.nome !== undefined) {
        const nome = typeof dados.nome === 'string' ? dados.nome.trim() : ''
        if (!nome || nome.length > 60) throw new ErroHttp(400, 'Informe um nome com até 60 caracteres.')
        mudanca.nome = nome
      }
      if (dados.privacidade !== undefined) {
        if (dados.privacidade !== 'tudo' && dados.privacidade !== 'valor') throw new ErroHttp(400, 'Escolha Tudo ou Só o valor.')
        mudanca.privacidadeFinanceiro = dados.privacidade
      }
      if (!Object.keys(mudanca).length) throw new ErroHttp(400, 'Nada para alterar.')
      await payload.update({ collection: 'users', id: user.id, data: mudanca, overrideAccess: true, req })
      return resposta({ ok: true })
    }

    throw new ErroHttp(400, 'Ação desconhecida.')
  } catch (erro) {
    // `{ error }` e não `{ message }`: é o que Ajustes e o primeiro acesso leem.
    if (erro instanceof ErroHttp) return resposta({ error: erro.message }, erro.status)
    console.error('Falha ao alterar a própria conta', erro)
    return resposta({ error: 'Não foi possível concluir. Tente de novo.' }, 500)
  }
}
