import assert from 'node:assert/strict'
import test from 'node:test'

import { registrarAtivacao, situacaoDoFinanceiro, type Financeiro } from '../../src/financeiro/assinatura'

const agora = new Date('2026-12-10T15:00:00Z')

test('situação do financeiro: sem prazo, prazo inválido e fronteira de 7 dias', () => {
  assert.equal(situacaoDoFinanceiro(undefined, agora), 'inativo')
  assert.equal(situacaoDoFinanceiro({ ativo: false, ate: '2099-01-01' }, agora), 'inativo')
  assert.equal(situacaoDoFinanceiro({ ativo: true }, agora), 'ativo')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '' }, agora), 'ativo', 'vazio é sem prazo')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-02-30' }, agora), 'expirado', 'data inválida não libera')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: 'amanhã' }, agora), 'expirado')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-09' }, agora), 'expirado')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-10' }, agora), 'vencendo', 'o último dia ainda vale')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-17' }, agora), 'vencendo')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-18' }, agora), 'ativo')
  // 02:59 UTC do dia 11 ainda é dia 10 em Brasília.
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-10' }, new Date('2026-12-11T02:59:00Z')), 'vencendo')
  assert.equal(situacaoDoFinanceiro({ ativo: true, ate: '2026-12-10' }, new Date('2026-12-11T03:00:00Z')), 'expirado')
})

const ativar = (financeiro: Financeiro | undefined, anterior?: Financeiro) =>
  (registrarAtivacao as (args: object) => { financeiro?: Financeiro })({
    data: financeiro === undefined ? { nome: 'Loja' } : { financeiro }, originalDoc: anterior ? { financeiro: anterior } : undefined,
  })

test('ativadoEm nasce ao ligar, fica ao salvar de novo e renasce ao religar', () => {
  assert.deepEqual(ativar(undefined), { nome: 'Loja' }, 'sem o grupo nada muda')
  assert.equal(ativar({ ativo: false })?.financeiro?.ativadoEm, null)

  const antes = Date.now()
  const ligado = ativar({ ativo: true }, { ativo: false })?.financeiro?.ativadoEm
  assert.ok(ligado && Date.parse(ligado) >= antes - 1000)

  const original = '2026-01-01T12:00:00.000Z'
  assert.equal(ativar({ ativo: true, ate: '2099-01-01' }, { ativo: true, ativadoEm: original })?.financeiro?.ativadoEm, original)
  assert.equal(ativar({ ativo: false }, { ativo: true, ativadoEm: original })?.financeiro?.ativadoEm, original, 'desligar guarda a data')
  const religado = ativar({ ativo: true }, { ativo: false, ativadoEm: original })?.financeiro?.ativadoEm
  assert.ok(religado && religado !== original)
})
