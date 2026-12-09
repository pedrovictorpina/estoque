import assert from 'node:assert/strict'
import test from 'node:test'

import { lerPreferencias } from '../src/financeiro/app/preferencias'

test('exibe o novo visual roxo sem preferências salvas', () => {
  assert.deepEqual(lerPreferencias(undefined), { visual: 'ios', acento: 'roxo', ocultos: [] })
  assert.equal(lerPreferencias('inválido').visual, 'ios')
})

test('preserva a escolha pelo visual clássico e os blocos ocultos', () => {
  const salvo = encodeURIComponent(JSON.stringify({ visual: 'padrao', acento: 'verde', ocultos: ['planejamento', 'contas', 'inexistente'] }))
  assert.deepEqual(lerPreferencias(salvo), { visual: 'padrao', acento: 'verde', ocultos: ['planejamento', 'contas'] })
})
