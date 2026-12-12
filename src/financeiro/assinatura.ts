import type { CollectionBeforeChangeHook, Field } from 'payload'

import { dataCivilValida, hojeEmBrasilia, somarDias } from '../acessos/datas'
import { camposDeCobranca, type Cobranca } from '../planos/cobranca'
import { devOnly } from '../acessos/papeis'

export type Financeiro = Cobranca & {
  ativo?: boolean | null
  ate?: string | null
  ativadoEm?: string | null
  perfil?: 'empresa' | 'casal' | null
}

export type SituacaoFinanceiro = 'inativo' | 'ativo' | 'vencendo' | 'expirado'

export function situacaoDoFinanceiro(financeiro?: Financeiro | null, agora = new Date()): SituacaoFinanceiro {
  if (!financeiro?.ativo) return 'inativo'
  if (!financeiro.ate) return 'ativo'
  const hoje = hojeEmBrasilia(agora)
  if (!dataCivilValida(financeiro.ate) || financeiro.ate < hoje) return 'expirado'
  return financeiro.ate <= somarDias(hoje, 7) ? 'vencendo' : 'ativo'
}

export const financeiroLiberado = (financeiro?: Financeiro | null) =>
  ['ativo', 'vencendo'].includes(situacaoDoFinanceiro(financeiro))

// Só a plataforma vê e altera a assinatura; o cliente apenas usa o financeiro quando liberado.
export const campoFinanceiro: Field = {
  name: 'financeiro',
  type: 'group',
  label: false,
  access: { read: devOnly, create: devOnly, update: devOnly },
  fields: [
    {
      name: 'ativo', label: 'Financeiro liberado para esta loja', type: 'checkbox', defaultValue: false,
    },
    {
      name: 'ate', label: 'Liberado até', type: 'text',
      admin: { description: 'Data no formato AAAA-MM-DD, no horário de Brasília. Deixe vazio para não ter prazo.', placeholder: 'AAAA-MM-DD' },
      validate: (value: unknown) => value == null || value === '' || dataCivilValida(value) || 'Informe uma data válida no formato AAAA-MM-DD.',
    },
    {
      name: 'perfil', label: 'Tipo de cliente', type: 'select', defaultValue: 'empresa',
      options: [{ label: 'Empresa', value: 'empresa' }, { label: 'Casal (duas pessoas, cada uma no seu celular)', value: 'casal' }],
      admin: { description: 'No casal, cada lançamento tem dono (Nosso ou uma das contas) e quem já usa pode convidar o par pelo app.' },
    },
    ...camposDeCobranca('financeiro'),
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
