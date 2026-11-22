import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { situacoesDosConvites, type SituacaoConvite } from '@/convites/gestao'
import { inviteOrigins, InviteError, inviteFailure, inviteResponse, issueInvite, listInvites, revokeInvite } from '@/convites/server'

async function autenticar(request: Request) {
  const payload = await getPayload({ config })
  const origin = request.headers.get('origin')
  if (origin && !inviteOrigins(payload.config.serverURL).includes(origin)) {
    throw new InviteError(403, 'Abra o painel pelo endereço configurado para gerenciar convites.')
  }
  const headers = new Headers(request.headers)
  headers.set('DisableAutologin', 'true')
  const req = await createLocalReq({ req: { headers, method: request.method } }, payload)
  const { user } = await payload.auth({ headers, req })
  return { payload, user }
}

function inteiroPositivo(valor: string) {
  const numero = Number(valor)
  if (!/^\d+$/.test(valor) || !Number.isSafeInteger(numero) || numero < 1) {
    throw new InviteError(400, 'Informe um identificador ou uma página válida.')
  }
  return numero
}

export async function POST(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    return inviteResponse(await issueInvite(payload, user), 201)
  } catch (error) {
    return inviteFailure(error)
  }
}

export async function GET(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    const params = new URL(request.url).searchParams
    const situacao = params.get('situacao')
    if (situacao !== null && !Object.hasOwn(situacoesDosConvites, situacao)) {
      throw new InviteError(400, 'Selecione uma situação de convite válida.')
    }
    const page = inteiroPositivo(params.get('page') ?? '1')
    return inviteResponse(await listInvites(payload, user, situacao as SituacaoConvite | null, page), 200)
  } catch (error) {
    return inviteFailure(error)
  }
}

export async function PATCH(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    const id = inteiroPositivo(new URL(request.url).searchParams.get('id') ?? '')
    await revokeInvite(payload, user, id)
    return inviteResponse({ message: 'Convite revogado.' }, 200)
  } catch (error) {
    return inviteFailure(error)
  }
}
