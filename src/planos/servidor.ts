import type { Payload, PayloadRequest } from 'payload'

import type { ModuloDoPlano, PlanoResumo } from './cobranca'

type Sugestao = { modulo: ModuloDoPlano; nome: string; precoCentavos: number; descricao: string; recursos: string[] }

// Sugestão inicial; o Dev ajusta preços e recursos na aba Planos. Os limites ainda não são aplicados no sistema.
export const planosSugeridos: Sugestao[] = [
  { modulo: 'estoque', nome: 'Básico', precoCentavos: 4990, descricao: 'Para quem está começando a vender.', recursos: ['Até 50 produtos, 1 foto cada', 'Vitrine com o visual padrão', 'Entradas, saídas e ajustes de estoque'] },
  { modulo: 'estoque', nome: 'Intermediário', precoCentavos: 8990, descricao: 'Para a loja que já tem marca e catálogo.', recursos: ['Até 300 produtos, 5 fotos cada', 'Vitrine com logo, cores e fundo', 'Importar e exportar planilha Excel'] },
  { modulo: 'estoque', nome: 'Profissional', precoCentavos: 14990, descricao: 'Para quem precisa de números e escala.', recursos: ['Produtos ilimitados', 'Tudo do Intermediário', 'Relatórios em PNG e Excel', 'Histórico completo de movimentações', 'Suporte prioritário'] },
  { modulo: 'financeiro', nome: 'Essencial', precoCentavos: 3990, descricao: 'O controle do mês, sem complicação.', recursos: ['Contas a pagar e a receber', 'Meu Mês e planilha', 'Gráficos do mês'] },
  { modulo: 'financeiro', nome: 'Profissional', precoCentavos: 8990, descricao: 'Com o assistente que organiza por você.', recursos: ['Tudo do Essencial', 'Assistente com IA (lê extratos e propõe lançamentos)', 'Planejamento de 18 meses', 'Suporte prioritário'] },
]

/** Cria os planos sugeridos do módulo quando ele ainda não tem nenhum (idempotente).
 * shortcut: duas primeiras visitas ao mesmo tempo podem duplicar os planos; apague o repetido na aba Planos. Use um lock se virar problema. */
async function garantirPlanosSugeridos(payload: Payload, modulo: ModuloDoPlano) {
  const { totalDocs } = await payload.count({ collection: 'planos', overrideAccess: true, where: { modulo: { equals: modulo } } })
  if (totalDocs) return
  const sugeridos = planosSugeridos.filter((plano) => plano.modulo === modulo)
  for (const [ordem, { recursos, ...plano }] of sugeridos.entries()) {
    const criado = await payload.create({ collection: 'planos', overrideAccess: true, data: { ...plano, ordem, recursos: recursos.map((texto) => ({ texto })) } })
    // Clientes do financeiro com o plano da lista antiga passam a apontar para o plano novo, mantendo o valor que pagam.
    const antigo = { Essencial: 'essencial', Profissional: 'profissional' }[plano.nome]
    if (modulo === 'financeiro' && antigo) {
      await payload.update({
        collection: 'tenants', overrideAccess: true, data: { financeiro: { planoContratado: criado.id } },
        where: { 'financeiro.plano': { equals: antigo }, 'financeiro.planoContratado': { exists: false } },
      })
    }
  }
}

/** Todos os planos, por id, criando os sugeridos na primeira vez. Leitura interna (preços são do Dev): chame depois de isDev. */
export async function planosPorId(payload: Payload, req?: PayloadRequest) {
  await Promise.all([garantirPlanosSugeridos(payload, 'estoque'), garantirPlanosSugeridos(payload, 'financeiro')])
  const { docs } = await payload.find({ collection: 'planos', depth: 0, limit: 200, pagination: false, sort: 'ordem', overrideAccess: true, req })
  return new Map(docs.map((plano) => [plano.id, plano as PlanoResumo]))
}

export const planosDoModulo = (planos: Map<number, PlanoResumo>, modulo: ModuloDoPlano) => [...planos.values()].filter((plano) => plano.modulo === modulo)
