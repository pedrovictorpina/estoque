import { dataCivilValida, hojeEmBrasilia } from '../../acessos/datas'

export const periodos = ['mensal', 'semestral', 'anual', 'personalizado'] as const
export type TipoPeriodo = (typeof periodos)[number]

export function obterPeriodo(tipo: TipoPeriodo, mes: string, inicio?: string, fim?: string): { inicio: string; fim: string } | null {
  if (tipo === 'personalizado') {
    return dataCivilValida(inicio) && dataCivilValida(fim) && inicio <= fim ? { inicio, fim } : null
  }

  if (!dataCivilValida(`${mes}-01`)) return null
  const ano = mes.slice(0, 4)
  const mesInicial = tipo === 'anual' ? 1 : tipo === 'mensal' ? Number(mes.slice(5)) : Number(mes.slice(5)) <= 6 ? 1 : 7
  const duracao = tipo === 'anual' ? 12 : tipo === 'semestral' ? 6 : 1
  const ultimoDia = new Date(`${ano}-${String(mesInicial).padStart(2, '0')}-01T00:00:00Z`)
  ultimoDia.setUTCMonth(ultimoDia.getUTCMonth() + duracao, 0)
  return {
    inicio: `${ano}-${String(mesInicial).padStart(2, '0')}-01`,
    fim: ultimoDia.toISOString().slice(0, 10),
  }
}

const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
})

export const mesAtual = () => hojeEmBrasilia().slice(0, 7)
export const formatarDia = (dia: string) => dia.split('-').reverse().join('/')
export const formatarDataHora = (instante: string) => dataHora.format(new Date(instante))
