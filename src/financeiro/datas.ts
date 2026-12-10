import { hojeEmBrasilia } from '../acessos/datas'

const fusoBrasilia = new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', timeZoneName: 'longOffset' })

/** Diferença de Brasília para o UTC no instante, em minutos (−180 hoje). */
function deslocamento(instante: number) {
  const nome = fusoBrasilia.formatToParts(instante).find(({ type }) => type === 'timeZoneName')?.value ?? ''
  const [, sinal, horas, minutos] = /GMT([+-])(\d{2}):(\d{2})/.exec(nome) ?? ['', '+', '0', '0']
  return (sinal === '-' ? -1 : 1) * (Number(horas) * 60 + Number(minutos))
}

/** Meia-noite de Brasília do dia AAAA-MM-DD, como ISO em UTC: limite para filtrar datas gravadas em UTC. */
export function inicioDoDiaBrasilia(dia: string) {
  const meiaNoiteUtc = Date.parse(`${dia}T00:00:00.000Z`)
  // O fuso é lido no próprio instante da meia-noite local, então um horário de verão futuro também vale.
  const palpite = meiaNoiteUtc - deslocamento(meiaNoiteUtc) * 60_000
  return new Date(meiaNoiteUtc - deslocamento(palpite) * 60_000).toISOString()
}

/** Dia AAAA-MM-DD em Brasília de um instante (ISO ou Date). */
export const diaEmBrasilia = (instante: string | Date) => hojeEmBrasilia(new Date(instante))

/** Meio-dia UTC do dia: o mesmo dia em qualquer fuso do Brasil, para gravar datas sem hora. Vazio vira null. */
export function meioDia(dia: string): string
export function meioDia(dia: string | null | undefined): string | null
export function meioDia(dia: string | null | undefined) {
  return dia ? `${dia}T12:00:00.000Z` : null
}
