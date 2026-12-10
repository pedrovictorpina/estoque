import assert from 'node:assert/strict'
import test from 'node:test'

import { dataCivilValida, renovarAte, situacaoDoAcesso } from '../../src/acessos/datas'
import { destinoSeguro } from '../../src/acessos/primeiro-acesso/destino'

test('destino do primeiro acesso só volta para telas do painel', () => {
  for (const valor of ['//evil.com', 'https://x/admin', '/administrador', '/admin.evil', '/admin/primeiro-acesso', '/admin/primeiro-acesso?x=1', '', 123, null, undefined]) {
    assert.equal(destinoSeguro(valor), '/admin', String(valor))
  }
  for (const valor of ['/admin', '/admin?aba=x', '/admin/financeiro/lojas/3']) {
    assert.equal(destinoSeguro(valor), valor)
  }
})

test('data civil recusa dias que não existem', () => {
  assert.equal(dataCivilValida('2026-02-29'), false)
  assert.equal(dataCivilValida('2028-02-29'), true, 'ano bissexto')
  assert.equal(dataCivilValida('2026-13-01'), false)
  assert.equal(dataCivilValida('2026-1-01'), false)
  assert.equal(dataCivilValida(20260101), false)
})

test('prazo inclui o último dia em Brasília e renovação mantém o dia possível', () => {
  const estado = { acessoLimitado: true, acessoAte: '2026-11-30', acessoSuspenso: false }
  assert.equal(situacaoDoAcesso(estado, new Date('2026-12-01T02:59:59Z')), 'vencendo')
  assert.equal(situacaoDoAcesso(estado, new Date('2026-12-01T03:00:00Z')), 'expirado')
  assert.equal(situacaoDoAcesso(estado, new Date('2026-11-21T15:00:00Z')), 'ativo')
  assert.equal(renovarAte({ ...estado, acessoAte: '2027-01-31' }, new Date('2027-01-22T15:00:00Z')), '2027-02-28')
  assert.equal(renovarAte(estado, new Date('2026-12-03T15:00:00Z')), '2027-01-03')
})

test('renovação parte de hoje quando o prazo venceu, é inválido ou não há limite', () => {
  const agora = new Date('2026-12-10T15:00:00Z')
  assert.equal(renovarAte({ acessoLimitado: true, acessoAte: '2026-12-01' }, agora), '2027-01-10')
  assert.equal(renovarAte({ acessoLimitado: true, acessoAte: '2026-02-30' }, agora), '2027-01-10')
  assert.equal(renovarAte({ acessoLimitado: false, acessoAte: '2027-06-01' }, agora), '2027-01-10')
  assert.equal(renovarAte({ acessoLimitado: true, acessoAte: '2027-01-15' }, agora), '2027-02-15', 'prazo futuro soma a partir dele')
})
