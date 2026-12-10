import assert from 'node:assert/strict'
import { after, before } from 'node:test'

import type { Payload } from 'payload'

import { ensureDemoData, loadDemoSettings } from '../src/scripts/seed-demo'

/** Payload e senha da demonstração, preenchidos no `before` de cada arquivo de integração. */
export const ambiente = { payload: undefined as unknown as Payload, password: '' }

/** Sobe o Payload contra o banco local e garante os dados do seed antes dos testes do arquivo. */
export function prepararPayload() {
  before(async () => {
    ambiente.password = loadDemoSettings().password
    const { getPayload } = await import('payload')
    const { default: config } = await import('../src/payload.config')
    ambiente.payload = await getPayload({ config })
    await ensureDemoData(ambiente.payload, ambiente.password)
  })
  after(async () => {
    await ambiente.payload?.destroy()
  })
}

export async function login(email: string, password = ambiente.password) {
  const { user } = await ambiente.payload.login({
    collection: 'users', data: { email, password }, depth: 0, overrideAccess: false,
  })
  assert.ok(user)
  return { ...user, collection: 'users' as const }
}

/** Token JWT para chamar as rotas como a sessão do navegador. */
export async function token(email: string, password = ambiente.password) {
  const { token: jwt } = await ambiente.payload.login({ collection: 'users', data: { email, password } })
  assert.ok(jwt)
  return jwt
}

export function lojaDe(user: Awaited<ReturnType<typeof login>>) {
  const tenant = user.tenants?.[0]?.tenant
  return (typeof tenant === 'object' ? tenant?.id : tenant) as number
}

export function accessDenied(error: unknown) {
  return typeof error === 'object' && error !== null && 'status' in error && (error.status === 403 || error.status === 404)
}

export const origem = () => new URL(process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3018').origin

/** Request JSON para os handlers das rotas próprias. */
export function pedidoJson(caminho: string, corpo: unknown, { jwt, method = 'POST', headers = {} }: { jwt?: string; method?: string; headers?: Record<string, string> } = {}) {
  return new Request(`${origem()}${caminho}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(jwt ? { Authorization: `JWT ${jwt}` } : {}), ...headers },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
}

export const parametros = <T extends object>(valores: T) => ({ params: Promise.resolve(valores) })
