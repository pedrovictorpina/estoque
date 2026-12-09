import config from '@payload-config'
import { createLocalReq, getPayload, ValidationError } from 'payload'

import { AcessoError } from '@/acessos/server'
import { gerarSenha } from '@/clientes/senha-inicial'
import { isDev } from '@/lojas/collections'

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Cria o login de um cliente vinculado a uma empresa, com senha inicial que ele troca no primeiro acesso. Só o Dev. */
export async function POST(request: Request) {
  try {
    const payload = await getPayload({ config })
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) throw new AcessoError(403, 'Abra o painel pelo endereço configurado.')
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new AcessoError(401, 'Entre no painel para gerenciar contas.')
    if (!isDev(user)) throw new AcessoError(403, 'Somente o Dev pode criar a conta dos clientes.')
    req.user = user

    const corpo: unknown = await request.json().catch(() => null)
    const { email: bruto, loja } = (corpo && typeof corpo === 'object' ? corpo : {}) as { email?: unknown; loja?: unknown }
    const email = typeof bruto === 'string' ? bruto.trim().toLowerCase() : ''
    if (!emailValido(email)) throw new AcessoError(400, 'Informe um e-mail válido.')
    if (typeof loja !== 'number' || !Number.isSafeInteger(loja) || loja < 1) throw new AcessoError(400, 'Empresa inválida.')
    const empresa = await payload.findByID({ collection: 'tenants', id: loja, depth: 0, disableErrors: true, overrideAccess: true, req, select: { nome: true } })
    if (!empresa) throw new AcessoError(404, 'Empresa não encontrada.')
    const { totalDocs: repetidos } = await payload.count({ collection: 'users', overrideAccess: true, req, where: { email: { equals: email } } })
    if (repetidos) throw new AcessoError(400, 'Já existe uma conta com este e-mail.')

    const senha = gerarSenha()
    await payload.create({
      collection: 'users', overrideAccess: false, req,
      data: { email, password: senha, role: 'admin', trocarSenha: true, tenants: [{ tenant: loja }] },
    })
    return resposta({ email, senha }, 201)
  } catch (error) {
    if (error instanceof AcessoError) return resposta({ message: error.message }, error.status)
    const erroDoEmail = error instanceof ValidationError ? error.data?.errors?.find(({ path }) => path === 'email') : undefined
    if (erroDoEmail) return resposta({ message: erroDoEmail.message }, 400)
    console.error('[api/contas]', error)
    return resposta({ message: 'Não foi possível criar a conta. Tente novamente.' }, 500)
  }
}
