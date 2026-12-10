import { timingSafeEqual } from 'node:crypto'

import { NextResponse, type NextRequest } from 'next/server'

const LIMITE = 10
const JANELA_MS = 60_000

// shortcut: memória de um processo (Render tem uma instância), trocar por Redis/banco se escalar
const tentativas = new Map<string, { total: number; venceEm: number }>()

function limparVencidas(agora: number) {
  for (const [chave, { venceEm }] of tentativas) if (venceEm <= agora) tentativas.delete(chave)
}

/** Atrás do Nuxt, a Cloudflare do Render vê o servidor dele: o Nuxt repassa o IP do visitante junto com o segredo comum. */
function ipRepassadoPeloNuxt(request: NextRequest) {
  const segredo = process.env.SEGREDO_DO_PROXY
  const enviado = request.headers.get('x-segredo-do-proxy')
  const ip = request.headers.get('x-ip-do-visitante')?.trim()
  if (!segredo || !enviado || !ip) return undefined
  const [a, b] = [Buffer.from(segredo), Buffer.from(enviado)]
  return a.length === b.length && timingSafeEqual(a, b) ? ip : undefined
}

/** Limita por IP as rotas que aceitam senha ou token: login, esqueci a senha e resgate de convite. */
export function proxy(request: NextRequest) {
  if (request.method !== 'POST') return NextResponse.next()
  // O Render recebe pela borda da Cloudflare, que grava o IP real em cf-connecting-ip (o cliente não o forja).
  // shortcut: o x-forwarded-for é só reserva e pode ser forjado; confirme num deploy que cf-connecting-ip chega.
  const ip = ipRepassadoPeloNuxt(request) ?? request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'desconhecido'
  const agora = Date.now()
  limparVencidas(agora)

  const atual = tentativas.get(ip)
  const registro = atual ? { ...atual, total: atual.total + 1 } : { total: 1, venceEm: agora + JANELA_MS }
  tentativas.set(ip, registro)
  if (registro.total <= LIMITE) return NextResponse.next()

  return NextResponse.json(
    { errors: [{ message: 'Muitas tentativas. Aguarde um minuto.' }] },
    { status: 429, headers: { 'Retry-After': String(Math.ceil((registro.venceEm - agora) / 1000)), 'Cache-Control': 'no-store' } },
  )
}

export const config = {
  matcher: ['/api/users/login', '/api/users/forgot-password', '/api/convites/resgatar'],
}
