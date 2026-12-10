import assert from 'node:assert/strict'
import test from 'node:test'

import { lerPreferencias } from '../../src/financeiro/app/preferencias'

test('não aplica o novo estilo automaticamente', () => {
  assert.deepEqual(lerPreferencias(undefined), { visual: 'padrao', acento: 'verde', ocultos: [] })
  for (const valor of ['inválido', '{}', '{"visual":"desconhecido"}']) {
    assert.equal(lerPreferencias(valor).visual, 'padrao')
  }
})

for (const visual of ['padrao', 'ios', 'meu-mes'] as const) {
  test(`preserva o estilo escolhido: ${visual}`, () => {
    const salvo = encodeURIComponent(JSON.stringify({ visual, acento: 'azul', ocultos: ['planejamento', 'contas', 'inexistente'] }))
    assert.deepEqual(lerPreferencias(salvo), { visual, acento: 'azul', ocultos: ['planejamento', 'contas'] })
  })
}
