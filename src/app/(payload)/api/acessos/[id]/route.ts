import { alterarAcesso, consultarAcesso } from '@/acessos/server'
import { ErroHttp, resposta, responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'

type Contexto = { params: Promise<{ id: string }> }

const falha = (erro: unknown) => responderFalha(erro, 'api/acessos', 'Não foi possível gerenciar o acesso. Tente novamente.')

async function obterContexto(request: Request, contexto: Contexto) {
  const { id } = await contexto.params
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    throw new ErroHttp(400, 'Usuário inválido.')
  }
  const { payload, user } = await contextoDaRota(request, {
    origem: request.method === 'PATCH' ? 'Abra o painel pelo endereço configurado para alterar acessos.' : undefined,
  })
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
      throw new ErroHttp(400, 'Envie as opções de acesso em JSON.')
    })
    return resposta(await alterarAcesso(payload, user, id, data))
  } catch (error) {
    return falha(error)
  }
}
