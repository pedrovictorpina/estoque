import assert from 'node:assert/strict'
import test from 'node:test'

import { hojeEmBrasilia } from '../../src/acessos/datas'
import { situacaoDoLancamento } from '../../src/financeiro/app/dados'
import { diaEmBrasilia, inicioDoDiaBrasilia, meioDia } from '../../src/financeiro/datas'

test('o dia em Brasília vira às 03:00 UTC', () => {
  assert.equal(diaEmBrasilia('2026-12-10T02:59:59.999Z'), '2026-12-09')
  assert.equal(diaEmBrasilia('2026-12-10T03:00:00.000Z'), '2026-12-10')
  assert.equal(hojeEmBrasilia(new Date('2026-12-10T02:59:00Z')), '2026-12-09')
})

test('início do dia em Brasília em UTC', () => {
  assert.equal(inicioDoDiaBrasilia('2026-12-10'), '2026-12-10T03:00:00.000Z')
  assert.equal(inicioDoDiaBrasilia('2027-03-01'), '2027-03-01T03:00:00.000Z')
  assert.equal(inicioDoDiaBrasilia('2027-01-01'), '2027-01-01T03:00:00.000Z', 'virada do ano')
})

test('meio-dia guarda o dia sem hora; vazio vira null', () => {
  assert.equal(meioDia('2026-12-10'), '2026-12-10T12:00:00.000Z')
  assert.equal(diaEmBrasilia(meioDia('2026-12-10')), '2026-12-10')
  assert.equal(meioDia(''), null)
  assert.equal(meioDia(null), null)
})

test('vence hoje ainda não está atrasado', () => {
  const hoje = '2026-12-10'
  assert.equal(situacaoDoLancamento({ vencimento: meioDia(hoje) }, hoje), 'aberto')
  assert.equal(situacaoDoLancamento({ vencimento: '2026-12-10T03:00:00.000Z' }, hoje), 'aberto', 'meia-noite de Brasília já é hoje')
  assert.equal(situacaoDoLancamento({ vencimento: '2026-12-10T02:59:59.999Z' }, hoje), 'atrasado', 'ainda era ontem em Brasília')
  assert.equal(situacaoDoLancamento({ vencimento: meioDia(hoje), pagoEm: meioDia(hoje) }, hoje), 'pago')
})
