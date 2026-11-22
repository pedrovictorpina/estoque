export const situacoesDosConvites = {
  pendente: 'Pendente',
  usado: 'Usado',
  expirado: 'Expirado',
  revogado: 'Revogado',
} as const

export type SituacaoConvite = keyof typeof situacoesDosConvites

export type ConviteResumo = {
  id: number
  createdAt: string
  expiresAt: string
  situacao: SituacaoConvite
}

export const dataDoConvite = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
})
