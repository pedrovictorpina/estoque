import assert from 'node:assert/strict'
import test from 'node:test'

import { haQuanto, receitaPorMes } from '../../src/clientes/inicio-dados'
import { limitarRecorte } from '../../src/lojas/marca-admin/recorte-logotipo'
import { centavosDoPrecoColado, centavosDosDigitos, formatarPreco } from '../../src/lojas/moeda'

test('a máscara em reais preserva o valor inteiro em centavos', () => {
  assert.equal(centavosDosDigitos('123456'), 123456)
  assert.equal(centavosDosDigitos(''), null)
  assert.equal(centavosDoPrecoColado('R$ 1.234,56'), 123456)
  assert.equal(centavosDoPrecoColado('25'), 2500)
  assert.equal(centavosDoPrecoColado('-5'), null)
  assert.equal(formatarPreco(123456).replace(/\s/g, ' '), 'R$ 1.234,56')
})

test('preço colado: milhares, uma casa decimal e formatos ambíguos', () => {
  assert.equal(centavosDoPrecoColado('1.234.567,5'), 123456750)
  assert.equal(centavosDoPrecoColado('  r$12,3 '), 1230)
  assert.equal(centavosDoPrecoColado('1234,56'), 123456, 'sem separador de milhar')
  for (const texto of ['1,234', '12.34', '1.23,00', '1.2345,00', ',50', '1,', 'abc', '']) {
    assert.equal(centavosDoPrecoColado(texto), null, texto)
  }
  assert.equal(centavosDoPrecoColado('90071992547409,91'), Number.MAX_SAFE_INTEGER)
  assert.equal(centavosDoPrecoColado('90071992547409,92'), null, 'acima de MAX_SAFE_INTEGER')
  assert.equal(centavosDoPrecoColado('99999999999999999'), null)
})

test('o recorte do logotipo mantém o quadrado dentro da imagem', () => {
  assert.deepEqual(limitarRecorte(240, 120, { x: 190, y: -5, lado: 150 }), { x: 120, y: 0, lado: 120 })
  assert.deepEqual(limitarRecorte(100, 250, { x: 60.4, y: 210.7, lado: 75.2 }), { x: 25, y: 175, lado: 75 })
})

test('Início do Dev: tempo relativo e receita por mês', () => {
  assert.equal(haQuanto('2026-12-09T11:55:00Z', new Date('2026-12-09T12:00:00Z')), 'há 5 minutos')
  assert.equal(haQuanto('2026-12-09T12:00:00Z', new Date('2026-12-09T12:00:10Z')), 'agora')
  const meses = receitaPorMes([
    { centavos: 1000, desde: '2026-10-15' },
    { centavos: 500, desde: '2026-01-01', ate: '2026-08-31' },
    { centavos: 0 },
  ], '2026-12-09')
  assert.deepEqual(meses.map(({ mes, centavos }) => [mes, centavos]), [
    ['2026-07', 500], ['2026-08', 500], ['2026-09', 0], ['2026-10', 1000], ['2026-11', 1000], ['2026-12', 1000],
  ], 'conta do mês do início até o fim do prazo e ignora quem não paga')
})
