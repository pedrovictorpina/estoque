import Anthropic from '@anthropic-ai/sdk'
import type { PayloadRequest, Where } from 'payload'

import { somarDias } from '../../acessos/datas'
import { AcessoError } from '../../acessos/server'
import { formatarPreco } from '../../lojas/moeda'
import { inicioDoDiaBrasilia, meioDia } from '../datas'
import { situacaoDoLancamento, type Lancamento } from './dados'

/** O que o assistente propõe; só vira alteração quando o cliente confirma no app (pela REST, com o access dele). */
export type Proposta = {
  acao: 'criar' | 'editar' | 'excluir' | 'marcar_pago' | 'reabrir'
  id: number | null
  tipo: 'receber' | 'pagar' | null
  descricao: string | null
  valorCentavos: number | null
  vencimento: string | null
  pagoEm: string | null
  observacao: string | null
  atual?: Pick<Lancamento, 'descricao' | 'valorCentavos' | 'vencimento' | 'tipo'>
}
export type Anexo = { nome: string; tipo: string; dados: string }
export type Mensagem = { papel: 'cliente' | 'assistente'; texto: string }

const MODELO = 'claude-opus-5-5'
// Um pedido típico é buscar, propor e responder; 5 voltas sobram para uma correção. Cada volta reenvia a conversa inteira.
const VOLTAS_MAXIMAS = 5
// A resposta é curta; o maior caso é uma lista de propostas (um ano de contas mensais cabe com folga).
const TOKENS_POR_RESPOSTA = 8000
const dia = /^\d{4}-\d{2}-\d{2}$/
const imagens = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const

export const assistenteConfigurado = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)

const opcional = (tipo: string, descricao: string, extra: object = {}) => ({ type: [tipo, 'null'], description: descricao, ...extra })

const ferramentas: Anthropic.Beta.BetaTool[] = [
  {
    name: 'buscar_lancamentos',
    description: 'Lista os lançamentos (contas a pagar e a receber) da empresa entre duas datas de vencimento. Use antes de editar, excluir ou dar baixa, para obter o id certo, e para responder perguntas sobre valores.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        de: { type: 'string', description: 'Primeiro dia de vencimento, AAAA-MM-DD.' },
        ate: { type: 'string', description: 'Último dia de vencimento, AAAA-MM-DD (inclusive).' },
        texto: opcional('string', 'Trecho da descrição para filtrar, ou null.'),
        tipo: { type: ['string', 'null'], enum: ['receber', 'pagar', null], description: 'Filtrar por tipo, ou null para ambos.' },
      },
      required: ['de', 'ate', 'texto', 'tipo'],
      additionalProperties: false,
    },
  },
  {
    name: 'propor_alteracoes',
    description: 'Propõe criar, editar, excluir, dar baixa (marcar_pago) ou reabrir lançamentos. Nada é gravado agora: o cliente vê a lista e confirma. Envie sempre a lista completa: cada chamada substitui a anterior. Em editar, preencha só os campos que mudam e deixe os outros null.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        alteracoes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              acao: { type: 'string', enum: ['criar', 'editar', 'excluir', 'marcar_pago', 'reabrir'] },
              id: opcional('integer', 'Id do lançamento existente; null ao criar.'),
              tipo: { type: ['string', 'null'], enum: ['receber', 'pagar', null], description: 'receber = entrada, pagar = saída.' },
              descricao: opcional('string', 'Até 160 caracteres.'),
              valorCentavos: opcional('integer', 'Valor em centavos (R$ 12,50 = 1250).'),
              vencimento: opcional('string', 'AAAA-MM-DD.'),
              pagoEm: opcional('string', 'AAAA-MM-DD da baixa; em marcar_pago, null usa hoje.'),
              observacao: opcional('string', 'Até 500 caracteres.'),
            },
            required: ['acao', 'id', 'tipo', 'descricao', 'valorCentavos', 'vencimento', 'pagoEm', 'observacao'],
            additionalProperties: false,
          },
        },
      },
      required: ['alteracoes'],
      additionalProperties: false,
    },
  },
]

function instrucoes(empresa: string, hoje: string) {
  return [
    `Você é o assistente financeiro de "${empresa}", dentro do app de contas a pagar e a receber. Hoje é ${hoje} (horário de Brasília).`,
    'Responda em português do Brasil, curto e direto, com valores em reais (R$ 1.234,56) e datas no formato dd/mm/aaaa.',
    'O cliente pode mandar texto, fotos (boletos, notas, recibos, comprovantes), PDFs, planilhas em texto e mensagens ditadas por voz. Leia os anexos para extrair descrição, valor, vencimento e se já foi pago.',
    'Para mudar dados, use propor_alteracoes: nada é gravado até o cliente confirmar, então nunca diga que já salvou; diga o que preparou. Antes de editar, excluir, dar baixa ou reabrir, use buscar_lancamentos e use somente ids que vieram da busca.',
    'Se faltar algo essencial (valor ou vencimento) e não houver como deduzir, pergunte antes de propor. Uma conta recorrente vira um lançamento por mês.',
    'Fale só das finanças desta empresa.',
  ].join('\n')
}

function validarDia(texto: unknown, campo: string) {
  if (texto === null) return null
  if (typeof texto !== 'string' || !dia.test(texto) || Number.isNaN(Date.parse(meioDia(texto)))) throw new Error(`${campo} precisa ser AAAA-MM-DD.`)
  return texto
}

function blocoDoAnexo({ nome, tipo, dados }: Anexo): Anthropic.Beta.BetaContentBlockParam {
  const tipoDaImagem = imagens.find((formato) => formato === tipo)
  if (tipoDaImagem) return { type: 'image', source: { type: 'base64', media_type: tipoDaImagem, data: dados } }
  if (tipo === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: dados }, title: nome }
  if (tipo.startsWith('text/') || tipo === 'application/json' || /\.(csv|txt|ofx|json)$/i.test(nome)) {
    return { type: 'text', text: `Arquivo anexado "${nome}":\n${Buffer.from(dados, 'base64').toString('utf8').slice(0, 100_000)}` }
  }
  throw new AcessoError(400, `O arquivo "${nome}" não é suportado. Envie imagem, PDF ou texto/CSV.`)
}

/** Conversa com o Claude até ele responder; as ferramentas leem com o access do usuário e só guardam propostas. */
export async function conversarComAssistente({ req, loja, empresa, hoje, historico, mensagem, anexos }: {
  req: PayloadRequest
  loja: number
  empresa: string
  hoje: string
  historico: Mensagem[]
  mensagem: string
  anexos: Anexo[]
}) {
  const buscar = async (where: Where[]) => (await req.payload.find({
    collection: 'lancamentos-financeiros', depth: 0, pagination: false, limit: 300, sort: 'vencimento', overrideAccess: false, user: req.user, req,
    select: { tipo: true, descricao: true, valorCentavos: true, vencimento: true, pagoEm: true, observacao: true },
    where: { and: [{ tenant: { equals: loja } }, ...where] },
  })).docs as Lancamento[]

  // Só a última lista válida vale: se o modelo corrige ou repete a proposta, os itens não aparecem em dobro.
  let propostas: Proposta[] = []

  async function executar(nome: string, entrada: Record<string, unknown>): Promise<string> {
    if (nome === 'buscar_lancamentos') {
      const de = validarDia(entrada.de, 'de')
      const ate = validarDia(entrada.ate, 'ate')
      if (!de || !ate) throw new Error('Informe de e ate.')
      const filtros: Where[] = [{ vencimento: { greater_than_equal: inicioDoDiaBrasilia(de), less_than: inicioDoDiaBrasilia(somarDias(ate, 1)) } }]
      if (typeof entrada.texto === 'string' && entrada.texto.trim()) filtros.push({ descricao: { like: entrada.texto.trim() } })
      if (entrada.tipo === 'receber' || entrada.tipo === 'pagar') filtros.push({ tipo: { equals: entrada.tipo } })
      const itens = await buscar(filtros)
      if (!itens.length) return 'Nenhum lançamento encontrado nesse período.'
      return JSON.stringify(itens.map((l) => ({
        id: l.id, tipo: l.tipo, descricao: l.descricao, valor: formatarPreco(l.valorCentavos), valorCentavos: l.valorCentavos,
        vencimento: l.vencimento.slice(0, 10), pagoEm: l.pagoEm?.slice(0, 10) ?? null, situacao: situacaoDoLancamento(l, hoje), observacao: l.observacao ?? null,
      })))
    }
    if (nome === 'propor_alteracoes') {
      const lista = Array.isArray(entrada.alteracoes) ? entrada.alteracoes as Proposta[] : []
      const ids = lista.map(({ id }) => id).filter((id): id is number => Number.isSafeInteger(id))
      const existentes = ids.length ? await buscar([{ id: { in: ids } }]) : []
      // Valida a lista toda antes de guardar: um item inválido descarta a chamada inteira, e o modelo reenvia a lista corrigida.
      const validas = lista.map((item): Proposta => {
        const atual = existentes.find(({ id }) => id === item.id)
        if (item.acao !== 'criar' && !atual) throw new Error(`O lançamento ${item.id} não existe nesta empresa. Busque de novo.`)
        if (item.acao === 'criar' && (!item.tipo || !item.descricao?.trim() || !item.valorCentavos || !item.vencimento)) throw new Error('Para criar, informe tipo, descrição, valor e vencimento.')
        if (item.valorCentavos !== null && (!Number.isSafeInteger(item.valorCentavos) || item.valorCentavos <= 0)) throw new Error('Valor precisa ser em centavos e maior que zero.')
        return {
          ...item,
          descricao: item.descricao?.trim().slice(0, 160) ?? null,
          observacao: item.observacao?.trim().slice(0, 500) || null,
          vencimento: validarDia(item.vencimento, 'vencimento'),
          pagoEm: validarDia(item.pagoEm, 'pagoEm'),
          ...(atual && { atual: { descricao: atual.descricao, valorCentavos: atual.valorCentavos, vencimento: atual.vencimento, tipo: atual.tipo } }),
        }
      })
      propostas = validas
      return `${validas.length} alteração(ões) prontas e aguardando a confirmação do cliente. Esta lista substitui qualquer proposta anterior deste pedido.`
    }
    throw new Error(`Ferramenta desconhecida: ${nome}`)
  }

  const conteudo: Anthropic.Beta.BetaContentBlockParam[] = [...anexos.map(blocoDoAnexo), { type: 'text', text: mensagem || 'Veja os anexos.' }]
  const mensagens: Anthropic.Beta.BetaMessageParam[] = [
    ...historico.map(({ papel, texto }): Anthropic.Beta.BetaMessageParam => ({ role: papel === 'cliente' ? 'user' : 'assistant', content: texto })),
    { role: 'user', content: conteudo },
  ]

  const cliente = new Anthropic()
  for (let volta = 0; volta < VOLTAS_MAXIMAS; volta++) {
    const resposta = await cliente.beta.messages.create({
      model: MODELO,
      max_tokens: TOKENS_POR_RESPOSTA,
      betas: ['server-side-fallback-2026-07-01'],
      // Cache automático até o último bloco: nas voltas seguintes, ferramentas, system, anexos e conversa saem do cache (leitura bem mais barata).
      cache_control: { type: 'ephemeral' },
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: instrucoes(empresa, hoje),
      tools: ferramentas,
      messages: mensagens,
    })
    if (resposta.stop_reason === 'refusal') return { texto: 'Não posso ajudar com esse pedido. Tente descrever de outro jeito.', propostas: [] }
    const texto = resposta.content.flatMap((bloco) => bloco.type === 'text' ? [bloco.text] : []).join('\n').trim()
    const chamadas = resposta.content.filter((bloco): bloco is Anthropic.Beta.BetaToolUseBlock => bloco.type === 'tool_use')
    if (resposta.stop_reason !== 'tool_use' || !chamadas.length) {
      return { texto: texto || (propostas.length ? 'Preparei as alterações abaixo. Confira e confirme.' : 'Pronto.'), propostas }
    }
    mensagens.push({ role: 'assistant', content: resposta.content })
    const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = []
    for (const chamada of chamadas) {
      try {
        resultados.push({ type: 'tool_result', tool_use_id: chamada.id, content: await executar(chamada.name, chamada.input as Record<string, unknown>) })
      } catch (erro) {
        resultados.push({ type: 'tool_result', tool_use_id: chamada.id, is_error: true, content: erro instanceof Error ? erro.message : 'Falha ao executar.' })
      }
    }
    mensagens.push({ role: 'user', content: resultados })
  }
  return { texto: 'A conversa ficou longa demais para um pedido só. Tente dividir em partes menores.', propostas }
}
