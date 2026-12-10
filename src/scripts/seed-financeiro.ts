import { pathToFileURL } from 'node:url'

import type { Payload } from 'payload'

import { hojeEmBrasilia } from '../acessos/datas'
import { criarPlanosSugeridos, planosDoModulo, planosPorId } from '../planos/servidor'
import { loadDemoSettings } from './seed-demo'

// Cliente de demonstração só do financeiro (sem loja), fora do seed principal para não alterar as lojas usadas nos testes.
export const clienteFinanceiro = { email: 'financeiro@estoque.test', slug: 'cafe-ponto' }

const mesesAntes = 6
const mesesDepois = 18

export type Conta = { tipo: 'receber' | 'pagar'; descricao: string; dia: number; base: number; variacao?: number }

const contasDoMes: Conta[] = [
  { tipo: 'receber', descricao: 'Vendas no balcão (1ª quinzena)', dia: 15, base: 1_840_000, variacao: 0.12 },
  { tipo: 'receber', descricao: 'Vendas no balcão (2ª quinzena)', dia: 28, base: 1_960_000, variacao: 0.12 },
  { tipo: 'receber', descricao: 'Encomendas para eventos', dia: 20, base: 420_000, variacao: 0.35 },
  { tipo: 'pagar', descricao: 'Aluguel do ponto', dia: 5, base: 450_000 },
  { tipo: 'pagar', descricao: 'Folha de pagamento', dia: 5, base: 1_280_000 },
  { tipo: 'pagar', descricao: 'Fornecedor de café e grãos', dia: 10, base: 610_000, variacao: 0.15 },
  { tipo: 'pagar', descricao: 'Energia elétrica', dia: 12, base: 98_000, variacao: 0.2 },
  { tipo: 'pagar', descricao: 'Internet e telefone', dia: 18, base: 21_990 },
  { tipo: 'pagar', descricao: 'Simples Nacional (DAS)', dia: 20, base: 230_000, variacao: 0.1 },
]

// Variação estável por mês e conta, para que o seed gere sempre os mesmos valores.
function variar(base: number, variacao = 0, semente = 0) {
  const fator = Math.sin(semente * 12.9898) * 43758.5453
  const ruido = (fator - Math.floor(fator)) * 2 - 1
  return Math.round(base * (1 + ruido * variacao))
}

function data(ano: number, mes: number, dia: number) {
  return new Date(Date.UTC(ano, mes, dia, 12)).toISOString()
}

export function lancamentosDoCliente(hoje = hojeEmBrasilia(), contas: Conta[] = contasDoMes) {
  const [anoAtual, mesAtual] = hoje.split('-').map(Number)
  const hojeIso = `${hoje}T12:00:00.000Z`
  return Array.from({ length: mesesAntes + mesesDepois + 1 }, (_, i) => i - mesesAntes).flatMap((deslocamento) => {
    const ano = anoAtual + Math.floor((mesAtual - 1 + deslocamento) / 12)
    const mes = (((mesAtual - 1 + deslocamento) % 12) + 12) % 12
    return contas.map((conta, indice) => {
      const vencimento = data(ano, mes, conta.dia)
      // Duas contas do mês passado ficam em atraso para o painel mostrar pendências reais.
      const emAtraso = deslocamento === -1 && (indice === 2 || indice === 6)
      const pago = vencimento <= hojeIso && !emAtraso
      return {
        tipo: conta.tipo,
        descricao: conta.descricao,
        valorCentavos: variar(conta.base, conta.variacao, (ano * 12 + mes) * 31 + indice),
        vencimento,
        pagoEm: pago ? data(ano, mes, conta.dia + (indice % 3)) : null,
      }
    })
  })
}

export async function prepararClienteFinanceiro(payload: Payload, password: string) {
  const existente = await payload.find({ collection: 'tenants', where: { slug: { equals: clienteFinanceiro.slug } }, limit: 1 })
  const loja = existente.docs[0] ?? await payload.create({
    collection: 'tenants',
    data: { nome: 'Café Ponto', slug: clienteFinanceiro.slug, descricao: 'Cafeteria de bairro.', cor: '#6b4226', tema: 'claro', vitrineAtiva: false },
  })
  await criarPlanosSugeridos(payload)
  const profissional = planosDoModulo(await planosPorId(payload), 'financeiro').find(({ nome }) => nome === 'Profissional')
  await payload.update({
    collection: 'tenants', id: loja.id,
    data: { usaLoja: false, financeiro: { ativo: true, ate: null, planoContratado: profissional?.id ?? null, tipoDeValor: 'plano', descontoPercentual: null, mensalidadeCentavos: null } },
  })

  const usuario = await payload.find({ collection: 'users', where: { email: { equals: clienteFinanceiro.email } }, limit: 1 })
  if (!usuario.docs.length) {
    await payload.create({ collection: 'users', data: { email: clienteFinanceiro.email, password, role: 'admin', tenants: [{ tenant: loja.id }] } })
  }

  await payload.delete({ collection: 'lancamentos-financeiros', where: { tenant: { equals: loja.id } } })
  const lancamentos = lancamentosDoCliente()
  for (const lancamento of lancamentos) {
    await payload.create({ collection: 'lancamentos-financeiros', data: { ...lancamento, tenant: loja.id } })
  }
  return lancamentos.length
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { password } = loadDemoSettings()
  const executar = async () => {
    const { getPayload } = await import('payload')
    const { default: config } = await import('../payload.config')
    const payload = await getPayload({ config })
    try {
      const total = await prepararClienteFinanceiro(payload, password)
      console.log(`Cliente ${clienteFinanceiro.email} pronto na loja Café Ponto com ${total} lançamentos.`)
    } finally {
      await payload.destroy()
    }
  }
  // shortcut: o adaptador mantém uma conexão aberta após destroy(), remova quando ele encerrar o pool.
  executar().then(
    () => process.exit(0),
    (error: unknown) => process.stderr.write(
      `${error instanceof Error ? error.message : 'Falha ao preparar o cliente do financeiro.'}\n`,
      () => process.exit(1),
    ),
  )
}
