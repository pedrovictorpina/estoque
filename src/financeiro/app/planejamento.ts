import { somarMeses, type Lancamento } from './dados'

const diaBrasilia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
export type Parcela = { id: number; nome: string; valor: number; quantidade: number; inicio: string }

export function preverCaixa(hoje: string, saldo: number, lancamentos: Lancamento[], gasto = 0) {
  const proximoMes = somarMeses(hoje.slice(0, 7), 1)
  const eventos = new Map<string, Lancamento[]>()
  for (const item of new Map(lancamentos.map((l) => [l.id, l])).values()) {
    if (item.pagoEm) continue
    const vencimento = diaBrasilia.format(new Date(item.vencimento))
    if (vencimento >= proximoMes || (item.tipo === 'receber' && vencimento < hoje)) continue
    const dia = vencimento < hoje ? hoje : vencimento
    eventos.set(dia, [...(eventos.get(dia) ?? []), item])
  }
  const dias: { dia: string; saldo: number; eventos: Lancamento[] }[] = []
  let saldoFinal = saldo - gasto
  let porDia = saldoFinal
  const data = new Date(hoje + 'T12:00:00Z')
  for (let dia = hoje; dia < proximoMes; data.setUTCDate(data.getUTCDate() + 1), dia = data.toISOString().slice(0, 10)) {
    const contas = eventos.get(dia) ?? []
    for (const item of contas) saldoFinal += item.valorCentavos * (item.tipo === 'receber' ? 1 : -1)
    dias.push({ dia, saldo: saldoFinal, eventos: contas })
    porDia = Math.min(porDia, Math.floor(saldoFinal / dias.length))
  }
  return { dias, saldoFinal, porDia: Math.max(0, porDia), falta: dias.find((d) => d.saldo < 0) ?? null, naoCobreAgora: gasto > 0 && gasto > saldo }
}

export function preverFaturas(parcelas: Parcela[], aPartirDe: string) {
  const meses = new Map<string, { mes: string; total: number; parcelas: Parcela[] }>()
  for (const parcela of parcelas) {
    for (let i = 0; i < parcela.quantidade; i++) {
      const mes = somarMeses(parcela.inicio, i)
      if (mes < aPartirDe) continue
      const fatura = meses.get(mes) ?? { mes, total: 0, parcelas: [] }
      fatura.total += parcela.valor
      fatura.parcelas.push(parcela)
      meses.set(mes, fatura)
    }
  }
  return [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes))
}
