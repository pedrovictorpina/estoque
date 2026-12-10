import { readFileSync } from 'node:fs'

import { withPayload } from '@payloadcms/next/withPayload'

// Versão do build: o commit no Render, ou o horário do build. As páginas abertas comparam com a de /api/versao para pedir atualização.
const versao = process.env.RENDER_GIT_COMMIT || String(Date.now())
// Número que o usuário vê no rodapé ("Estoque · versão 0.2.0"); sobe a cada entrega (npm version).
const { version: versaoDoSistema } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

const cabecalhosDeSeguranca = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // Em desenvolvimento o site roda em http://127.0.0.1; o HSTS só faz sentido atrás do HTTPS do Render.
  ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
]

// O indicador do Next (só em desenvolvimento) fica no alto para não cobrir o menu do rodapé e o Sair do menu lateral.
export default withPayload({
  agentRules: false,
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: cabecalhosDeSeguranca }]
  },
  devIndicators: { position: 'top-right' },
  env: { NEXT_PUBLIC_VERSAO: versao, NEXT_PUBLIC_VERSAO_DO_SISTEMA: versaoDoSistema },
})
