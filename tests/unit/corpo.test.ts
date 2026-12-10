import assert from 'node:assert/strict'
import test from 'node:test'

import { lerJsonComLimite } from '../../src/api/corpo'
import { ErroHttp } from '../../src/api/erros'

const LIMITE = 64

/** Só cabeçalhos e corpo: o que lerJsonComLimite lê do Request. */
function pedido(partes: string[], headers: Record<string, string> = { 'content-type': 'application/json' }) {
  let lidas = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controle) {
      if (lidas < partes.length) controle.enqueue(new TextEncoder().encode(partes[lidas++]))
      else controle.close()
    },
  }, { highWaterMark: 0 })
  return { pedido: { headers: new Headers(headers), body } as unknown as Request, lidas: () => lidas }
}

const status = (codigo: number) => (erro: unknown) => erro instanceof ErroHttp && erro.status === codigo

test('aceita JSON dentro do limite, em partes e com charset', async () => {
  assert.deepEqual(await lerJsonComLimite(pedido(['{"a":', '1}']).pedido, LIMITE), { a: 1 })
  assert.deepEqual(await lerJsonComLimite(pedido(['[1]'], { 'content-type': 'Application/JSON; charset=utf-8' }).pedido, LIMITE), [1])
  assert.deepEqual(await lerJsonComLimite(new Request('http://x/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"ok":true}' }), LIMITE), { ok: true })
})

test('415 sem JSON ou sem corpo', async () => {
  await assert.rejects(lerJsonComLimite(pedido(['{}'], { 'content-type': 'text/plain' }).pedido, LIMITE), status(415))
  await assert.rejects(lerJsonComLimite(pedido(['{}'], {}).pedido, LIMITE), status(415))
  await assert.rejects(lerJsonComLimite(new Request('http://x/', { headers: { 'content-type': 'application/json' } }), LIMITE), status(415))
})

test('413 pelo content-length declarado, sem ler o corpo', async () => {
  const { pedido: grande, lidas } = pedido(['{}'], { 'content-type': 'application/json', 'content-length': String(LIMITE + 1) })
  await assert.rejects(lerJsonComLimite(grande, LIMITE), status(413))
  assert.equal(lidas(), 0)
})

test('413 quando o stream passa do teto, parando de ler', async () => {
  const bloco = 'x'.repeat(40)
  const { pedido: grande, lidas } = pedido([`"${bloco}`, bloco, bloco, bloco, '"'], { 'content-type': 'application/json', 'content-length': '10' })
  await assert.rejects(lerJsonComLimite(grande, LIMITE), status(413))
  assert.ok(lidas() < 5, 'cancela a leitura assim que passa do limite')
})

test('400 para JSON inválido', async () => {
  await assert.rejects(lerJsonComLimite(pedido(['{"a":']).pedido, LIMITE), status(400))
  await assert.rejects(lerJsonComLimite(pedido([]).pedido, LIMITE), status(400), 'corpo vazio')
})
