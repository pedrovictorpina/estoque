import { ErroHttp, resposta, responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'
import { situacoesDosConvites, type SituacaoConvite } from '@/convites/gestao'
import { issueInvite, listInvites, revokeInvite } from '@/convites/server'

const autenticar = (request: Request) =>
  contextoDaRota(request, { origem: 'Abra o painel pelo endereço configurado para gerenciar convites.' })

const falha = (erro: unknown) => responderFalha(erro, 'api/convites')

function inteiroPositivo(valor: string) {
  const numero = Number(valor)
  if (!/^\d+$/.test(valor) || !Number.isSafeInteger(numero) || numero < 1) {
    throw new ErroHttp(400, 'Informe um identificador ou uma página válida.')
  }
  return numero
}

export async function POST(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    // Sem corpo: convite do Dev. Com { loja }: o cliente do casal convidando o par.
    const corpo: unknown = await request.json().catch(() => null)
    const pedida = corpo && typeof corpo === 'object' ? (corpo as { loja?: unknown }).loja : undefined
    const loja = pedida === undefined ? null : inteiroPositivo(String(pedida))
    return resposta(await issueInvite(payload, user, loja), 201)
  } catch (error) {
    return falha(error)
  }
}

export async function GET(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    const params = new URL(request.url).searchParams
    const situacao = params.get('situacao')
    if (situacao !== null && !Object.hasOwn(situacoesDosConvites, situacao)) {
      throw new ErroHttp(400, 'Selecione uma situação de convite válida.')
    }
    const page = inteiroPositivo(params.get('page') ?? '1')
    return resposta(await listInvites(payload, user, situacao as SituacaoConvite | null, page))
  } catch (error) {
    return falha(error)
  }
}

export async function PATCH(request: Request) {
  try {
    const { payload, user } = await autenticar(request)
    const id = inteiroPositivo(new URL(request.url).searchParams.get('id') ?? '')
    await revokeInvite(payload, user, id)
    return resposta({ message: 'Convite revogado.' })
  } catch (error) {
    return falha(error)
  }
}
