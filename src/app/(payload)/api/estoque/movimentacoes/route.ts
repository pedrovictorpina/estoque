import config from '@payload-config'
import { APIError, createLocalReq, getPayload } from 'payload'

import { registrarMovimentacao } from '@/estoque/movimentacoes'

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  try {
    const payload = await getPayload({ config })
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) {
      throw new APIError('Abra o painel pelo endereço configurado para movimentar estoque.', 403)
    }
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new APIError('Entre no painel para movimentar o estoque.', 401)
    const data: unknown = await request.json().catch(() => { throw new APIError('Envie os dados em JSON.', 400) })
    return resposta(await registrarMovimentacao(payload, user, data))
  } catch (error) {
    if (error instanceof APIError && error.status < 500) return resposta({ message: error.message }, error.status)
    return resposta({ message: 'Não foi possível registrar a movimentação.' }, 500)
  }
}
