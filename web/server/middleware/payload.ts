// Tudo o que ainda é do Payload (API, admin, assets do Next, imagens da loja, telas não migradas) passa direto
// para ele; o resto são páginas do Nuxt. Mesmo domínio: o cookie de sessão e o Origin seguem intactos.
const doPayload = /^\/(?:api|admin|_next|cadastro)(?:[/?]|$)|^\/loja\/[^/]+\/(?:fotos\/\d+|logo|fundo)(?:[?]|$)/

export default defineEventHandler((event) => {
  const caminho = event.path
  if (!doPayload.test(caminho)) return
  return proxyRequest(event, new URL(caminho, useRuntimeConfig(event).payloadUrl).href)
})
