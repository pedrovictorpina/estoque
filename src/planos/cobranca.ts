import type { Field, NumberFieldSingleValidation, RelationshipFieldSingleValidation } from 'payload'
import { relationship } from 'payload/shared'

export type ModuloDoPlano = 'estoque' | 'financeiro'
export type TipoDeValor = 'plano' | 'personalizado' | 'desconto' | 'cortesia'

export type PlanoResumo = { id: number; modulo: ModuloDoPlano; nome: string; precoCentavos: number; ordem?: number | null; descricao?: string | null; recursos?: { texto: string }[] | null }

/** Plano e valor de um cliente em um módulo (grupo `cobrancaEstoque` ou dentro de `financeiro`). */
export type Cobranca = {
  planoContratado?: number | { id: number } | null
  tipoDeValor?: TipoDeValor | null
  descontoPercentual?: number | null
  mensalidadeCentavos?: number | null
}

export const tiposDeValor: { value: TipoDeValor; label: string }[] = [
  { value: 'plano', label: 'Preço do plano' },
  { value: 'personalizado', label: 'Valor personalizado' },
  { value: 'desconto', label: 'Desconto em %' },
  { value: 'cortesia', label: 'Cortesia (sem cobrança)' },
]

export const idDoPlano = (cobranca?: Cobranca | null) => {
  const plano = cobranca?.planoContratado
  return typeof plano === 'object' && plano ? plano.id : plano ?? undefined
}

/**
 * Mensalidade do cliente em centavos, ou null quando nada foi definido.
 * Sem tipo escolhido (cadastros antigos), vale o valor digitado e, sem ele, o preço do plano.
 */
export function valorMensal(cobranca: Cobranca | null | undefined, planos: Map<number, PlanoResumo>): number | null {
  if (!cobranca) return null
  const plano = planos.get(idDoPlano(cobranca) ?? -1)
  const digitado = typeof cobranca.mensalidadeCentavos === 'number' ? cobranca.mensalidadeCentavos : null
  switch (cobranca.tipoDeValor) {
    case 'cortesia': return 0
    case 'personalizado': return digitado
    case 'desconto': {
      if (!plano) return null
      const desconto = Math.min(100, Math.max(0, cobranca.descontoPercentual ?? 0))
      return Math.round(plano.precoCentavos * (100 - desconto) / 100)
    }
    case 'plano': return plano?.precoCentavos ?? null
    default: return digitado ?? plano?.precoCentavos ?? null
  }
}

/** Texto curto para cartões e fichas: "Profissional · R$ 89,90/mês". */
export function resumoDaCobranca(cobranca: Cobranca | null | undefined, planos: Map<number, PlanoResumo>, formatar: (centavos: number) => string) {
  const nome = planos.get(idDoPlano(cobranca) ?? -1)?.nome
  const valor = valorMensal(cobranca, planos)
  const preco = cobranca?.tipoDeValor === 'cortesia' ? 'Cortesia' : valor === null ? undefined : `${formatar(valor)}/mês`
  const desconto = cobranca?.tipoDeValor === 'desconto' && cobranca.descontoPercentual ? `${cobranca.descontoPercentual}% de desconto` : undefined
  return [nome, preco, desconto].filter(Boolean).join(' · ') || undefined
}

/** Campos de plano e valor de um módulo, usados na ficha do cliente e no editor das opções. */
export function camposDeCobranca(modulo: ModuloDoPlano): Field[] {
  const tipo = (data: unknown, irmaos: Cobranca) => irmaos?.tipoDeValor
  // Cada tipo exige o dado de que o valor depende; sem ele a mensalidade some (ou vira R$ 0) na receita.
  return [
    {
      name: 'planoContratado', label: 'Plano', type: 'relationship', relationTo: 'planos',
      filterOptions: { modulo: { equals: modulo } },
      validate: ((value, opcoes) => {
        const exigido = ['plano', 'desconto'].includes((opcoes.siblingData as Cobranca)?.tipoDeValor ?? '')
        return exigido && value == null ? 'Escolha um plano para usar o preço dele.' : relationship(value, opcoes)
      }) satisfies RelationshipFieldSingleValidation,
    },
    {
      name: 'tipoDeValor', label: 'Tipo do valor', type: 'select', options: tiposDeValor,
      admin: { description: 'Sem tipo escolhido, vale o valor digitado e, sem ele, o preço do plano.' },
    },
    {
      name: 'descontoPercentual', label: 'Desconto (%)', type: 'number', min: 1, max: 100,
      admin: { condition: (data, irmaos) => tipo(data, irmaos) === 'desconto' },
      validate: ((value, { siblingData }) => {
        if (value == null) return (siblingData as Cobranca)?.tipoDeValor === 'desconto' ? 'Informe o desconto, entre 1% e 100%.' : true
        return (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100) || 'Informe um desconto entre 1% e 100%.'
      }) satisfies NumberFieldSingleValidation,
    },
    {
      name: 'mensalidadeCentavos', label: 'Valor personalizado', type: 'number', min: 0,
      admin: { components: { Field: '/lojas/CampoPreco' }, condition: (data, irmaos) => !tipo(data, irmaos) || tipo(data, irmaos) === 'personalizado' },
      validate: ((value, { siblingData }) => {
        if (value == null) return (siblingData as Cobranca)?.tipoDeValor === 'personalizado' ? 'Informe o valor personalizado.' : true
        return (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) || 'Informe um valor válido.'
      }) satisfies NumberFieldSingleValidation,
    },
  ]
}
