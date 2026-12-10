import { APIError } from 'payload'

import { ErroHttp, resposta, responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'
import { registrarMovimentacao } from '@/estoque/movimentacoes'

export async function POST(request: Request) {
  try {
    const { payload, user } = await contextoDaRota(request, {
      origem: 'Abra o painel pelo endereço configurado para movimentar estoque.',
      exigeLogin: 'Entre no painel para movimentar o estoque.',
    })
    const data: unknown = await request.json().catch(() => { throw new ErroHttp(400, 'Envie os dados em JSON.') })
    return resposta(await registrarMovimentacao(payload, user, data))
  } catch (error) {
    // registrarMovimentacao recusa com APIError do Payload.
    if (error instanceof APIError && error.status < 500) return resposta({ message: error.message }, error.status)
    return responderFalha(error, 'api/estoque/movimentacoes', 'Não foi possível registrar a movimentação.')
  }
}
