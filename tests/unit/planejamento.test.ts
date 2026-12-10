import assert from 'node:assert/strict'
import test from 'node:test'
import type { Lancamento } from '../../src/financeiro/app/dados'
import { preverCaixa, preverFaturas } from '../../src/financeiro/app/previsoes'

const item = (id: number, tipo: Lancamento['tipo'], valorCentavos: number, vencimento: string, pagoEm?: string) =>
  ({ id, tipo, valorCentavos, vencimento, pagoEm, descricao: String(id) })
const hoje = '2026-12-09'
const aluguel = item(1, 'pagar', 65000, '2026-12-12T12:00:00Z')
const salario = item(2, 'receber', 120000, '2026-12-20T12:00:00Z')

test('prevê falta antes do salário mesmo com sobra no mês', () => {
  const p = preverCaixa(hoje, 50000, [aluguel, salario])
  assert.equal(p.falta?.dia, '2026-12-12')
  assert.equal(p.falta?.saldo, -15000)
  assert.equal(p.saldoFinal, 105000)
  assert.equal(p.porDia, 0)
})

test('gasto simulado subtrai só uma vez e não altera os lançamentos', () => {
  const dados = [aluguel, salario]
  const antes = structuredClone(dados)
  const base = preverCaixa(hoje, 75000, dados)
  const simulado = preverCaixa(hoje, 75000, dados, 12000)
  assert.equal(base.falta, null)
  assert.equal(base.porDia, 909)
  assert.equal(simulado.falta?.saldo, -2000)
  assert.equal(simulado.saldoFinal, 118000)
  assert.deepEqual(dados, antes)
})

test('vencimento em Brasília, atrasos sem duplicar e baixas já consideradas no saldo', () => {
  const atrasada = item(3, 'pagar', 2000, '2026-12-09T02:59:59Z')
  const receitaAtrasada = item(4, 'receber', 20000, '2026-12-09T02:59:59Z')
  const liquidado = item(5, 'pagar', 50000, '2026-12-12T12:00:00Z', '2026-12-08T12:00:00Z')
  const janeiro = item(6, 'pagar', 99999, '2027-01-01T03:00:00Z')
  const p = preverCaixa(hoje, 50000, [atrasada, atrasada, receitaAtrasada, liquidado, janeiro])
  assert.equal(p.dias[0].saldo, 48000)
  assert.equal(p.dias[0].eventos.length, 1)
  assert.equal(p.saldoFinal, 48000)
  assert.equal(preverCaixa(hoje, 50000, [salario], 60000).naoCobreAgora, true)
})

test('parcelas se sobrepõem, excluem meses passados e viram o ano', () => {
  const parcelas = [
    { id: 1, nome: 'A', valor: 45000, quantidade: 3, inicio: '2026-11' },
    { id: 2, nome: 'B', valor: 18000, quantidade: 1, inicio: '2026-12' },
  ]
  assert.deepEqual(preverFaturas(parcelas, '2026-12').map((f) => [f.mes, f.total]), [['2026-12', 63000], ['2027-01', 45000]])
  assert.deepEqual(preverFaturas(parcelas.slice(1), '2026-12').map((f) => f.total), [18000])
})
