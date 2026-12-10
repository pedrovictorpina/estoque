import assert from 'node:assert/strict'
import test from 'node:test'

import { camposDeCobranca, resumoDaCobranca, valorMensal, type Cobranca, type PlanoResumo } from '../../src/planos/cobranca'

const planos = new Map<number, PlanoResumo>([
  [1, { id: 1, modulo: 'estoque', nome: 'Profissional', precoCentavos: 8990 }],
  [2, { id: 2, modulo: 'financeiro', nome: 'Essencial', precoCentavos: 2990 }],
])

test('valor mensal por tipo de valor', () => {
  assert.equal(valorMensal(null, planos), null)
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'plano' }, planos), 8990)
  assert.equal(valorMensal({ planoContratado: { id: 1 }, tipoDeValor: 'plano' }, planos), 8990, 'plano populado')
  assert.equal(valorMensal({ tipoDeValor: 'plano' }, planos), null, 'sem plano não há preço')
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'cortesia', mensalidadeCentavos: 5000 }, planos), 0)
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'desconto', descontoPercentual: 10 }, planos), 8091)
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'desconto', descontoPercentual: 150 }, planos), 0, 'desconto acima de 100% vira 100%')
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'desconto', descontoPercentual: -20 }, planos), 8990)
  assert.equal(valorMensal({ tipoDeValor: 'desconto', descontoPercentual: 10 }, planos), null, 'desconto sem plano')
  assert.equal(valorMensal({ planoContratado: 99, tipoDeValor: 'desconto', descontoPercentual: 10 }, planos), null, 'plano que não existe')
  assert.equal(valorMensal({ planoContratado: 1, tipoDeValor: 'personalizado' }, planos), null, 'personalizado sem valor')
  assert.equal(valorMensal({ tipoDeValor: 'personalizado', mensalidadeCentavos: 7500 }, planos), 7500)
  assert.equal(valorMensal({ mensalidadeCentavos: 4990 }, planos), 4990, 'cadastros antigos mantêm o valor digitado')
  assert.equal(valorMensal({ planoContratado: 2 }, planos), 2990, 'sem tipo e sem valor vale o plano')
})

test('resumo da cobrança para cartões', () => {
  const formatar = (centavos: number) => `R$${centavos}`
  assert.equal(resumoDaCobranca({ planoContratado: 1, tipoDeValor: 'plano' }, planos, formatar), 'Profissional · R$8990/mês')
  assert.equal(resumoDaCobranca({ planoContratado: 1, tipoDeValor: 'cortesia' }, planos, formatar), 'Profissional · Cortesia')
  assert.equal(resumoDaCobranca({ planoContratado: 1, tipoDeValor: 'desconto', descontoPercentual: 10 }, planos, formatar), 'Profissional · R$8091/mês · 10% de desconto')
  assert.equal(resumoDaCobranca({ tipoDeValor: 'personalizado', mensalidadeCentavos: 100 }, planos, formatar), 'R$100/mês')
  assert.equal(resumoDaCobranca({ tipoDeValor: 'plano' }, planos, formatar), undefined)
  assert.equal(resumoDaCobranca(null, planos, formatar), undefined)
})

type Validar = (value: unknown, opcoes: object) => true | string | Promise<true | string>
const campos = camposDeCobranca('financeiro')
function validador(nome: string) {
  const campo = campos.find((item) => 'name' in item && item.name === nome)
  assert.ok(campo && 'validate' in campo && campo.validate, nome)
  const validar = campo.validate as Validar
  // Opções mínimas que os validadores do Payload consultam.
  return (value: unknown, siblingData: Cobranca) => validar(value, {
    siblingData, data: {}, required: false, relationTo: 'planos', req: { t: (chave: string) => chave, payload: { collections: {} } },
  })
}

test('validação condicional da cobrança por tipo de valor', async () => {
  const plano = validador('planoContratado')
  for (const tipoDeValor of ['plano', 'desconto'] as const) {
    assert.match(String(await plano(null, { tipoDeValor })), /Escolha um plano/)
  }
  for (const tipoDeValor of ['personalizado', 'cortesia', null] as const) {
    assert.equal(await plano(null, { tipoDeValor }), true, String(tipoDeValor))
  }

  const desconto = validador('descontoPercentual')
  assert.match(String(await desconto(null, { tipoDeValor: 'desconto' })), /Informe o desconto/)
  assert.equal(await desconto(null, { tipoDeValor: 'plano' }), true)
  assert.equal(await desconto(10, { tipoDeValor: 'desconto' }), true)
  assert.equal(await desconto(100, { tipoDeValor: 'desconto' }), true)
  for (const invalido of [0, 101, 150, 1.5, '10']) {
    assert.match(String(await desconto(invalido, { tipoDeValor: 'desconto' })), /entre 1% e 100%/, String(invalido))
  }

  const valor = validador('mensalidadeCentavos')
  assert.match(String(await valor(null, { tipoDeValor: 'personalizado' })), /valor personalizado/)
  assert.equal(await valor(null, { tipoDeValor: 'cortesia' }), true)
  assert.equal(await valor(null, {}), true)
  assert.equal(await valor(0, { tipoDeValor: 'personalizado' }), true)
  assert.equal(await valor(4990, { tipoDeValor: 'personalizado' }), true)
  for (const invalido of [-1, 12.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.match(String(await valor(invalido, { tipoDeValor: 'personalizado' })), /valor válido/, String(invalido))
  }
})
