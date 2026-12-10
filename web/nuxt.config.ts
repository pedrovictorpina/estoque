import { readFileSync } from 'node:fs'

// App público do Estoque: todas as telas em Nuxt UI; dados e sessão vêm do Payload (pasta raiz), repassado em server/middleware/payload.ts.
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  devtools: { enabled: false },
  // Fontes do sistema (SF Pro / Segoe UI), sem buscar fontes externas.
  ui: { fonts: false },
  colorMode: { storageKey: 'estoque-tema' },
  runtimeConfig: {
    // NUXT_PAYLOAD_URL: endereço do serviço do Payload, visto do servidor do Nuxt.
    payloadUrl: 'http://127.0.0.1:3018',
    // NUXT_SEGREDO_DO_PROXY: o mesmo SEGREDO_DO_PROXY do Payload; com ele, o limite de login vê o IP do visitante.
    segredoDoProxy: '',
    public: { versao: JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      titleTemplate: '%s | Estoque',
      title: 'Lojas',
      meta: [
        // Zoom travado no celular: decisão do produto (ver CLAUDE.md).
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover' },
      ],
    },
  },
})
