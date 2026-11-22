export type EstadoAcesso = {
  acessoLimitado: boolean
  acessoAte: string | null
  acessoSuspenso: boolean
}

type DadosAcesso = {
  [Campo in keyof EstadoAcesso]?: EstadoAcesso[Campo] | null
}

const calendarioBrasilia = new Intl.DateTimeFormat('en', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const diaEmMs = 24 * 60 * 60 * 1000

export function hojeEmBrasilia(agora = new Date()) {
  const campos = Object.fromEntries(calendarioBrasilia.formatToParts(agora).map(({ type, value }) => [type, value]))
  return `${campos.year}-${campos.month}-${campos.day}`
}

export function dataCivilValida(data: unknown): data is string {
  if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false
  const utc = new Date(data)
  return !Number.isNaN(utc.valueOf()) && utc.toISOString().slice(0, 10) === data
}

export function somarDias(data: string, dias: number) {
  return new Date(Date.parse(data) + dias * diaEmMs).toISOString().slice(0, 10)
}

export function situacaoDoAcesso(estado: DadosAcesso, agora = new Date()) {
  if (estado.acessoSuspenso) return 'suspenso'
  if (!estado.acessoLimitado) return 'sem-prazo'
  if (!dataCivilValida(estado.acessoAte)) return 'expirado'

  const hoje = hojeEmBrasilia(agora)
  if (estado.acessoAte < hoje) return 'expirado'
  return estado.acessoAte <= somarDias(hoje, 7) ? 'vencendo' : 'ativo'
}

export function renovarAte(estado: DadosAcesso, agora = new Date()) {
  const hoje = hojeEmBrasilia(agora)
  const base = estado.acessoLimitado && dataCivilValida(estado.acessoAte) && estado.acessoAte >= hoje ? estado.acessoAte : hoje
  const data = new Date(base)
  const dia = data.getUTCDate()
  data.setUTCMonth(data.getUTCMonth() + 2, 0)
  data.setUTCDate(Math.min(dia, data.getUTCDate()))
  return data.toISOString().slice(0, 10)
}

export function estadoDoAcesso(dados: DadosAcesso): EstadoAcesso {
  return {
    acessoLimitado: dados.acessoLimitado === true,
    acessoAte: dados.acessoAte ?? null,
    acessoSuspenso: dados.acessoSuspenso === true,
  }
}
