import config from '@payload-config'
import { createLocalReq, getPayload, ValidationError } from 'payload'

import { AcessoError } from '@/acessos/server'
import { gerarSenha } from '@/clientes/senha-inicial'
import { isDev } from '@/lojas/collections'

type Contexto = { params: Promise<{ id: string }> }

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
// Rotas do Next só podem exportar os métodos HTTP.
const SENHA_MINIMA = 8

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Gestão da conta de um cliente pelo Dev: trocar e-mail, definir senha, preparar o primeiro acesso
 * (senha inicial que o cliente troca ao entrar) ou gerar um link para o próprio cliente criar a senha (não há envio de e-mail configurado).
 */
export async function POST(request: Request, contexto: Contexto) {
  try {
    const { id: texto } = await contexto.params
    const id = Number(texto)
    if (!/^\d+$/.test(texto) || !Number.isSafeInteger(id) || id < 1) throw new AcessoError(400, 'Conta inválida.')

    const payload = await getPayload({ config })
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) throw new AcessoError(403, 'Abra o painel pelo endereço configurado.')
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new AcessoError(401, 'Entre no painel para gerenciar contas.')
    if (!isDev(user)) throw new AcessoError(403, 'Somente o Dev pode gerenciar a conta dos clientes.')
    req.user = user

    const conta = await payload.findByID({ collection: 'users', id, depth: 0, disableErrors: true, overrideAccess: true, req, select: { email: true, role: true } })
    if (!conta) throw new AcessoError(404, 'Conta não encontrada.')
    if (conta.role !== 'admin') throw new AcessoError(403, 'Aqui só se gerenciam contas de clientes.')

    const corpo: unknown = await request.json().catch(() => null)
    const { acao, valor } = (corpo && typeof corpo === 'object' ? corpo : {}) as { acao?: unknown; valor?: unknown }

    if (acao === 'email') {
      const email = typeof valor === 'string' ? valor.trim().toLowerCase() : ''
      if (!emailValido(email)) throw new AcessoError(400, 'Informe um e-mail válido.')
      const { totalDocs: repetidos } = await payload.count({ collection: 'users', overrideAccess: true, req, where: { email: { equals: email }, id: { not_equals: id } } })
      if (repetidos) throw new AcessoError(400, 'Já existe outra conta com este e-mail.')
      await payload.update({ collection: 'users', id, data: { email, emailSolicitado: null }, overrideAccess: false, req })
      return resposta({ email })
    }
    if (acao === 'senha') {
      if (typeof valor !== 'string' || valor.length < SENHA_MINIMA || valor.length > 128) {
        throw new AcessoError(400, `A senha precisa ter de ${SENHA_MINIMA} a 128 caracteres.`)
      }
      // O Payload encerra as sessões abertas do cliente ao trocar a senha.
      await payload.update({ collection: 'users', id, data: { password: valor }, overrideAccess: false, req })
      return resposta({ ok: true })
    }
    if (acao === 'primeiro-acesso') {
      // Senha inicial gerada aqui; o cliente cria a dele ao entrar. Sessões abertas são encerradas pelo Payload.
      const senha = gerarSenha()
      await payload.update({ collection: 'users', id, data: { password: senha, trocarSenha: true }, overrideAccess: false, req })
      return resposta({ email: conta.email, senha })
    }
    if (acao === 'link-de-senha') {
      const token = await payload.forgotPassword({ collection: 'users', data: { email: conta.email }, disableEmail: true, req })
      if (!token) throw new AcessoError(500, 'Não foi possível gerar o link.')
      const origem = URL.parse(payload.config.serverURL ?? '')?.origin ?? new URL(request.url).origin
      return resposta({ link: `${origem}/admin/reset/${encodeURIComponent(token)}` })
    }
    throw new AcessoError(400, 'Ação desconhecida.')
  } catch (error) {
    if (error instanceof AcessoError) return resposta({ message: error.message }, error.status)
    // E-mail repetido ou recusado pelo Payload: devolve o motivo que ele deu (já traduzido).
    const erroDoEmail = error instanceof ValidationError ? error.data?.errors?.find(({ path }) => path === 'email') : undefined
    if (erroDoEmail) return resposta({ message: erroDoEmail.message }, 400)
    console.error('[api/contas]', error)
    return resposta({ message: 'Não foi possível alterar a conta. Tente novamente.' }, 500)
  }
}
