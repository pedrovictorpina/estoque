import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { AcessoError, alterarAcesso, consultarAcesso } from '@/acessos/server'

type Contexto = { params: Promise<{ id: string }> }

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

function falha(error: unknown) {
  if (error instanceof AcessoError) return resposta({ message: error.message }, error.status)
  return resposta({ message: 'Não foi possível gerenciar o acesso. Tente novamente.' }, 500)
}

async function obterContexto(request: Request, contexto: Contexto) {
  const { id } = await contexto.params
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    throw new AcessoError(400, 'Usuário inválido.')
  }
  const payload = await getPayload({ config })
  const origin = request.headers.get('origin')
  if (request.method === 'PATCH' && origin && !payload.config.csrf.includes(origin)) {
    throw new AcessoError(403, 'Abra o painel pelo endereço configurado para alterar acessos.')
  }
  const headers = new Headers(request.headers)
  headers.set('DisableAutologin', 'true')
  const req = await createLocalReq({ req: { headers, method: request.method } }, payload)
  const { user } = await payload.auth({ headers, req })
  return { id: Number(id), payload, user }
}

export async function GET(request: Request, contexto: Contexto) {
  try {
    const { id, payload, user } = await obterContexto(request, contexto)
    return resposta(await consultarAcesso(payload, user, id))
  } catch (error) {
    return falha(error)
  }
}

export async function PATCH(request: Request, contexto: Contexto) {
  try {
    const { id, payload, user } = await obterContexto(request, contexto)
    const data: unknown = await request.json().catch(() => {
      throw new AcessoError(400, 'Envie as opções de acesso em JSON.')
    })
    return resposta(await alterarAcesso(payload, user, id, data))
  } catch (error) {
    return falha(error)
  }
}
