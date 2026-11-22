import { dataCivilValida, situacaoDoAcesso, type EstadoAcesso } from '../datas'

export const textosSituacao = {
  'sem-prazo': 'Sem prazo',
  ativo: 'Ativo',
  vencendo: 'Vencendo nos próximos 7 dias',
  expirado: 'Expirado',
  suspenso: 'Suspenso',
} satisfies Record<ReturnType<typeof situacaoDoAcesso>, string>

export function formatarData(data: string | null) {
  if (!dataCivilValida(data)) return '—'
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

export function resumirEstado(estado: EstadoAcesso) {
  const prazo = estado.acessoLimitado ? `Até ${formatarData(estado.acessoAte)}` : 'Sem prazo'
  return estado.acessoSuspenso ? `${prazo} · Suspenso` : prazo
}
