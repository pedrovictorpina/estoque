import { ValidationError } from 'payload'

import { ErroHttp, resposta, responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'
import { gerarSenha } from '@/clientes/senha-inicial'

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254

/** Cria o login de um cliente vinculado a uma empresa, com senha inicial que ele troca no primeiro acesso. Só o Dev. */
export async function POST(request: Request) {
  try {
    const { payload, req } = await contextoDaRota(request, {
      origem: 'Abra o painel pelo endereço configurado.',
      exigeLogin: 'Entre no painel para gerenciar contas.',
      exigeDev: 'Somente o Dev pode criar a conta dos clientes.',
    })

    const corpo: unknown = await request.json().catch(() => null)
    const { email: bruto, loja } = (corpo && typeof corpo === 'object' ? corpo : {}) as { email?: unknown; loja?: unknown }
    const email = typeof bruto === 'string' ? bruto.trim().toLowerCase() : ''
    if (!emailValido(email)) throw new ErroHttp(400, 'Informe um e-mail válido.')
    if (typeof loja !== 'number' || !Number.isSafeInteger(loja) || loja < 1) throw new ErroHttp(400, 'Empresa inválida.')
    const empresa = await payload.findByID({ collection: 'tenants', id: loja, depth: 0, disableErrors: true, overrideAccess: true, req, select: { nome: true } })
    if (!empresa) throw new ErroHttp(404, 'Empresa não encontrada.')
    const { totalDocs: repetidos } = await payload.count({ collection: 'users', overrideAccess: true, req, where: { email: { equals: email } } })
    if (repetidos) throw new ErroHttp(400, 'Já existe uma conta com este e-mail.')

    const senha = gerarSenha()
    await payload.create({
      collection: 'users', overrideAccess: false, req,
      data: { email, password: senha, role: 'admin', trocarSenha: true, tenants: [{ tenant: loja }] },
    })
    return resposta({ email, senha }, 201)
  } catch (error) {
    const erroDoEmail = error instanceof ValidationError ? error.data?.errors?.find(({ path }) => path === 'email') : undefined
    if (erroDoEmail) return resposta({ message: erroDoEmail.message }, 400)
    return responderFalha(error, 'api/contas', 'Não foi possível criar a conta. Tente novamente.')
  }
}
