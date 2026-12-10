import config from '@payload-config'
import { randomBytes } from 'node:crypto'
import { createLocalReq, getPayload, ValidationError, type Payload, type PayloadRequest } from 'payload'

import { dataCivilValida } from '@/acessos/datas'
import { AcessoError } from '@/acessos/server'
import { gerarSenha } from '@/clientes/senha-inicial'
import { contasAguardando } from '@/clientes/contas'
import { isDev } from '@/lojas/collections'
import { tiposDeValor, type TipoDeValor } from '@/planos/cobranca'

const emailValido = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254
const objeto = (valor: unknown) => (valor && typeof valor === 'object' && !Array.isArray(valor) ? valor as Record<string, unknown> : undefined)
const inteiro = (valor: unknown) => (typeof valor === 'number' && Number.isSafeInteger(valor) ? valor : null)

function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

// Só os campos de cobrança passam; tipo, desconto e plano do módulo são validados pelos campos da loja.
function cobrancaRecebida(valor: unknown): { planoContratado: number | null; tipoDeValor: TipoDeValor; descontoPercentual: number | null; mensalidadeCentavos: number | null } {
  const bruto = objeto(valor) ?? {}
  const tipo = tiposDeValor.find(({ value }) => value === bruto.tipoDeValor)?.value ?? 'plano'
  return {
    planoContratado: inteiro(bruto.planoContratado),
    tipoDeValor: tipo,
    descontoPercentual: tipo === 'desconto' ? inteiro(bruto.descontoPercentual) : null,
    mensalidadeCentavos: tipo === 'personalizado' ? inteiro(bruto.mensalidadeCentavos) : null,
  }
}

function enderecoDoNome(nome: string) {
  return nome.normalize('NFD').toLowerCase().replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 67).replace(/-$/g, '') || 'loja'
}

async function enderecoLivre(payload: Payload, req: PayloadRequest, pedido: string, nome: string) {
  if (pedido) return pedido
  const base = enderecoDoNome(nome)
  const { totalDocs } = await payload.count({ collection: 'tenants', overrideAccess: true, req, where: { slug: { equals: base } } })
  return totalDocs ? `${base}-${randomBytes(3).toString('hex')}` : base
}

/**
 * Cadastra um cliente novo: a empresa, os módulos que ele usa (loja e estoque, financeiro ou os dois) com plano e valor,
 * e, com e-mail, o login com senha inicial para o primeiro acesso. Só o Dev; tudo ou nada.
 */
export async function POST(request: Request) {
  const payload = await getPayload({ config })
  let transacao: number | string | null | undefined
  try {
    const origin = request.headers.get('origin')
    if (origin && !payload.config.csrf.includes(origin)) throw new AcessoError(403, 'Abra o painel pelo endereço configurado.')
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: 'POST' } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new AcessoError(401, 'Entre no painel para cadastrar clientes.')
    if (!isDev(user)) throw new AcessoError(403, 'Somente o Dev pode cadastrar clientes.')
    req.user = user

    const corpo = objeto(await request.json().catch(() => null)) ?? {}
    const nome = typeof corpo.nome === 'string' ? corpo.nome.trim() : ''
    if (!nome || nome.length > 100) throw new AcessoError(400, 'Informe o nome da empresa, com até 100 caracteres.')
    const estoque = objeto(corpo.estoque)
    const financeiro = objeto(corpo.financeiro)
    if (!estoque && !financeiro) throw new AcessoError(400, 'Escolha pelo menos um módulo: loja e estoque ou financeiro.')
    const ate = typeof financeiro?.ate === 'string' ? financeiro.ate.trim() : ''
    if (ate && !dataCivilValida(ate)) throw new AcessoError(400, 'Informe uma data válida para o prazo do financeiro.')
    // Conta criada pelo convite (sem empresa): ganha acesso a esta empresa e mantém a senha que o cliente escolheu.
    const contaId = inteiro(corpo.conta)
    const conta = contaId ? (await contasAguardando(req)).find(({ id }) => id === contaId) : undefined
    if (contaId && !conta) throw new AcessoError(400, 'Esta conta já foi liberada ou não existe mais.')
    const email = conta ? '' : typeof corpo.email === 'string' ? corpo.email.trim().toLowerCase() : ''
    if (email && !emailValido(email)) throw new AcessoError(400, 'Informe um e-mail válido ou deixe o campo vazio.')
    if (email) {
      const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true, req, where: { email: { equals: email } } })
      if (totalDocs) throw new AcessoError(400, 'Já existe uma conta com este e-mail.')
    }
    const pedido = typeof estoque?.slug === 'string' ? estoque.slug.trim().toLowerCase() : ''

    transacao = await payload.db.beginTransaction()
    if (transacao == null) throw new Error('O cadastro de cliente exige transações.')
    req.transactionID = transacao

    const loja = await payload.create({
      collection: 'tenants', depth: 0, overrideAccess: false, req,
      data: {
        nome,
        usaLoja: Boolean(estoque),
        // Sem loja, o endereço existe (é obrigatório e único), mas ninguém o vê.
        slug: await enderecoLivre(payload, req, estoque ? pedido : '', nome),
        cor: '#155e53', tema: 'automatico', vitrineAtiva: false,
        ...(estoque ? { cobrancaEstoque: cobrancaRecebida(estoque.cobranca) } : {}),
        financeiro: financeiro ? { ativo: true, ate: ate || null, ...cobrancaRecebida(financeiro.cobranca) } : { ativo: false },
      },
    })
    const senha = email ? gerarSenha() : undefined
    if (email) {
      await payload.create({
        collection: 'users', depth: 0, overrideAccess: false, req,
        data: { email, password: senha, role: 'admin', trocarSenha: true, tenants: [{ tenant: loja.id }] },
      })
    }
    if (conta) {
      await payload.update({ collection: 'users', id: conta.id, depth: 0, overrideAccess: false, req, data: { tenants: [{ tenant: loja.id }] } })
    }
    await payload.db.commitTransaction(transacao)
    return resposta({ loja: loja.id, nome: loja.nome, ...(email ? { email, senha } : {}), ...(conta ? { liberada: conta.email } : {}) }, 201)
  } catch (error) {
    if (transacao != null) await payload.db.rollbackTransaction(transacao)
    if (error instanceof AcessoError) return resposta({ message: error.message }, error.status)
    if (error instanceof ValidationError) {
      const [primeiro] = error.data?.errors ?? []
      const campo = primeiro?.path === 'slug' ? 'Endereço da vitrine: ' : ''
      return resposta({ message: primeiro ? `${campo}${primeiro.message}` : 'Confira os dados do cliente.' }, 400)
    }
    console.error('[api/clientes]', error)
    return resposta({ message: 'Não foi possível cadastrar o cliente. Tente novamente.' }, 500)
  }
}
