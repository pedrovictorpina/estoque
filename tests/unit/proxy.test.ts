import assert from 'node:assert/strict'
import test from 'node:test'

import { NextRequest } from 'next/server'

import { config, proxy } from '../../src/proxy'

const tentar = (ip: string, method = 'POST', caminho = '/api/users/login') =>
  proxy(new NextRequest(`http://127.0.0.1:3018${caminho}`, { method, headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } }))
const passou = (resposta: Response) => resposta.headers.get('x-middleware-next') === '1'

test('o limite cobre login, esqueci a senha e resgate de convite', () => {
  assert.deepEqual([...config.matcher].sort(), ['/api/convites/resgatar', '/api/users/forgot-password', '/api/users/login'])
})

test('a 11ª tentativa do mesmo IP em 1 minuto recebe 429 com Retry-After', async () => {
  const ip = '203.0.113.10'
  for (let i = 1; i <= 10; i++) assert.ok(passou(tentar(ip)), `tentativa ${i}`)
  const bloqueada = tentar(ip)
  assert.equal(bloqueada.status, 429)
  const espera = Number(bloqueada.headers.get('Retry-After'))
  assert.ok(espera >= 1 && espera <= 60, `Retry-After ${espera}`)
  assert.equal(bloqueada.headers.get('Cache-Control'), 'no-store')
  assert.match((await bloqueada.json()).errors[0].message, /Muitas tentativas/)
  // GET não conta nem é bloqueado; outro IP tem a própria conta.
  assert.ok(passou(tentar(ip, 'GET')))
  assert.ok(passou(tentar('203.0.113.11')))
  assert.equal(tentar(ip, 'POST', '/api/convites/resgatar').status, 429, 'o contador é por IP, não por rota')
})

test('IPs diferentes não se somam', () => {
  for (let i = 0; i < 10; i++) {
    assert.ok(passou(tentar('198.51.100.1')))
    assert.ok(passou(tentar('198.51.100.2')))
  }
  assert.equal(tentar('198.51.100.1').status, 429)
  assert.equal(tentar('198.51.100.2').status, 429)
})
