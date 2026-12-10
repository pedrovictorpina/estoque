// O cookie de aparência vem do navegador: só valores conhecidos passam.
import assert from 'node:assert/strict'
import test from 'node:test'
import { aparenciaValida } from '../app/composables/useAparencia.ts'

test('aparência inválida volta ao padrão', () => {
  assert.deepEqual(aparenciaValida('lixo'), { estilo: 'vidro', acento: 'verde', transparencia: false, movimento: false })
  assert.deepEqual(aparenciaValida({ estilo: 'x', acento: '<script>', transparencia: 'sim', movimento: 1 }),
    { estilo: 'vidro', acento: 'verde', transparencia: false, movimento: false })
})

test('aparência válida passa como veio', () => {
  const valor = { estilo: 'padrao', acento: 'azul', transparencia: true, movimento: true } as const
  assert.deepEqual(aparenciaValida(valor), valor)
})
