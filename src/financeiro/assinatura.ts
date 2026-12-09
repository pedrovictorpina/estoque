import type { CollectionBeforeChangeHook, Field, PayloadRequest } from 'payload'

import { dataCivilValida, hojeEmBrasilia, somarDias } from '../acessos/datas'

export type Financeiro = {
  ativo?: boolean | null
  ate?: string | null
  plano?: string | null
  mensalidadeCentavos?: number | null
  ativadoEm?: string | null
}

export type SituacaoFinanceiro = 'inativo' | 'ativo' | 'vencendo' | 'expirado'

export const planos = [
  { label: 'Essencial', value: 'essencial' },
  { label: 'Profissional', value: 'profissional' },
  { label: 'Personalizado', value: 'personalizado' },
]

export function situacaoDoFinanceiro(financeiro?: Financeiro | null, agora = new Date()): SituacaoFinanceiro {
  if (!financeiro?.ativo) return 'inativo'
  if (!financeiro.ate) return 'ativo'
  const hoje = hojeEmBrasilia(agora)
  if (!dataCivilValida(financeiro.ate) || financeiro.ate < hoje) return 'expirado'
  return financeiro.ate <= somarDias(hoje, 7) ? 'vencendo' : 'ativo'
}

export const financeiroLiberado = (financeiro?: Financeiro | null) =>
  ['ativo', 'vencendo'].includes(situacaoDoFinanceiro(financeiro))

const somenteDev = ({ req }: { req: PayloadRequest }) => req.user?.collection === 'users' && req.user.role === 'dev'

// Só a plataforma vê e altera a assinatura; o cliente apenas usa o financeiro quando liberado.
export const campoFinanceiro: Field = {
  name: 'financeiro',
  type: 'group',
  label: false,
  access: { read: somenteDev, create: somenteDev, update: somenteDev },
  fields: [
    {
      name: 'ativo', label: 'Financeiro liberado para esta loja', type: 'checkbox', defaultValue: false,
    },
    {
      name: 'ate', label: 'Liberado até', type: 'text',
      admin: { description: 'Data no formato AAAA-MM-DD, no horário de Brasília. Deixe vazio para não ter prazo.', placeholder: 'AAAA-MM-DD' },
      validate: (value: unknown) => value == null || value === '' || dataCivilValida(value) || 'Informe uma data válida no formato AAAA-MM-DD.',
    },
    { name: 'plano', label: 'Plano', type: 'select', options: planos },
    {
      name: 'mensalidadeCentavos', label: 'Mensalidade', type: 'number', min: 0,
      admin: { components: { Field: '/lojas/CampoPreco' } },
      validate: (value: unknown) => value == null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) || 'Informe um valor válido.',
    },
    {
      name: 'ativadoEm', label: 'Ativado em', type: 'date',
      admin: { readOnly: true, date: { displayFormat: 'dd/MM/yyyy' } },
    },
  ],
}

export const registrarAtivacao: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const novo = data.financeiro as Financeiro | undefined
  const anterior = originalDoc?.financeiro as Financeiro | undefined
  if (!novo) return data
  const ativadoEm = novo.ativo && !anterior?.ativo ? new Date().toISOString() : anterior?.ativadoEm ?? null
  return { ...data, financeiro: { ...novo, ativadoEm } }
}
