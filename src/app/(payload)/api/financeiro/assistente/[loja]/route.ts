import Anthropic from '@anthropic-ai/sdk'
import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { hojeEmBrasilia } from '@/acessos/datas'
import { AcessoError } from '@/acessos/server'
import { assistenteConfigurado, conversarComAssistente, type Anexo, type Mensagem } from '@/financeiro/app/assistente-servidor'
import { lojasComModulo } from '@/lojas/modulos'

type Contexto = { params: Promise<{ loja: string }> }

const ANEXOS_MAXIMOS = 5
const TAMANHO_MAXIMO = 5 * 1024 * 1024
const tamanhoDoBase64 = (dados: string) => Math.floor(dados.length * 3 / 4)

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

function lerPedido(corpo: unknown) {
  const dados = (corpo && typeof corpo === 'object' ? corpo : {}) as Record<string, unknown>
  const mensagem = typeof dados.mensagem === 'string' ? dados.mensagem.trim().slice(0, 4000) : ''
  const historico = (Array.isArray(dados.historico) ? dados.historico : []).slice(-20).flatMap((item): Mensagem[] => {
    const { papel, texto } = (item ?? {}) as Record<string, unknown>
    return (papel === 'cliente' || papel === 'assistente') && typeof texto === 'string' && texto.trim() ? [{ papel, texto: texto.slice(0, 4000) }] : []
  })
  // A API exige que a conversa comece pelo cliente.
  while (historico[0]?.papel === 'assistente') historico.shift()
  const anexos = (Array.isArray(dados.anexos) ? dados.anexos : []).flatMap((item): Anexo[] => {
    const { nome, tipo, dados: conteudo } = (item ?? {}) as Record<string, unknown>
    return typeof nome === 'string' && typeof tipo === 'string' && typeof conteudo === 'string' ? [{ nome: nome.slice(0, 120), tipo, dados: conteudo }] : []
  })
  if (anexos.length > ANEXOS_MAXIMOS) throw new AcessoError(400, `Envie até ${ANEXOS_MAXIMOS} arquivos por mensagem.`)
  if (anexos.some(({ dados: conteudo }) => tamanhoDoBase64(conteudo) > TAMANHO_MAXIMO)) throw new AcessoError(400, 'Cada arquivo pode ter até 5 MB.')
  if (!mensagem && !anexos.length) throw new AcessoError(400, 'Escreva uma mensagem ou anexe um arquivo.')
  return { mensagem, historico, anexos }
}

/** Assistente do app financeiro: interpreta o pedido e devolve resposta + alterações para o cliente confirmar. */
export async function POST(request: Request, contexto: Contexto) {
  try {
    const { loja: texto } = await contexto.params
    const loja = Number(texto)
    if (!/^\d+$/.test(texto) || !Number.isSafeInteger(loja) || loja < 1) throw new AcessoError(400, 'Empresa inválida.')

    const payload = await getPayload({ config })
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) throw new AcessoError(403, 'Abra o painel pelo endereço configurado.')
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new AcessoError(401, 'Entre no painel para usar o assistente.')
    req.user = user
    const liberadas = await lojasComModulo(payload, user, 'financeiro', req)
    if (liberadas !== 'todas' && !liberadas.includes(loja)) throw new AcessoError(403, 'Esta empresa não está liberada para você.')
    if (!assistenteConfigurado()) throw new AcessoError(503, 'O assistente ainda não foi ativado nesta instalação.')

    const empresa = await payload.findByID({ collection: 'tenants', id: loja, depth: 0, overrideAccess: true, req, disableErrors: true, select: { nome: true } })
    if (!empresa) throw new AcessoError(404, 'Empresa não encontrada.')

    const pedido = lerPedido(await request.json().catch(() => null))
    const resultado = await conversarComAssistente({ req, loja, empresa: empresa.nome, hoje: hojeEmBrasilia(), ...pedido })
    return resposta(resultado)
  } catch (erro) {
    if (erro instanceof AcessoError) return resposta({ error: erro.message }, erro.status)
    if (erro instanceof Anthropic.RateLimitError) return resposta({ error: 'O assistente está ocupado. Tente de novo em instantes.' }, 429)
    if (erro instanceof Anthropic.AuthenticationError) {
      console.error('Chave do assistente recusada', erro.message)
      return resposta({ error: 'O assistente está com a configuração inválida. Avise o suporte.' }, 503)
    }
    if (erro instanceof Anthropic.BadRequestError) {
      console.error('Pedido recusado pela API do assistente', erro.message)
      return resposta({ error: 'Não consegui ler esse pedido ou anexo. Tente outro formato.' }, 400)
    }
    console.error('Falha no assistente financeiro', erro)
    return resposta({ error: 'O assistente não respondeu. Tente de novo.' }, 502)
  }
}
