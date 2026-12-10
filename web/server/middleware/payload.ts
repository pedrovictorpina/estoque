// Tudo o que ainda é do Payload (API, admin, assets do Next, imagens da loja, telas não migradas) passa direto
// para ele; o resto são páginas do Nuxt. Mesmo domínio: o cookie de sessão e o Origin seguem intactos.
const doPayload = /^\/(?:api|admin|_next|cadastro)(?:[/?]|$)|^\/loja\/[^/]+\/(?:fotos\/\d+|logo|fundo)(?:[?]|$)/

export default defineEventHandler((event) => {
  const caminho = event.path
  if (!doPayload.test(caminho)) return
  const { payloadUrl, segredoDoProxy } = useRuntimeConfig(event)
  // O Payload limita o login por IP: sem isto, todos os visitantes chegariam com o IP do servidor do Nuxt.
  const ip = getRequestHeader(event, 'cf-connecting-ip') ?? getRequestIP(event, { xForwardedFor: true })
  const headers = segredoDoProxy && ip ? { 'x-ip-do-visitante': ip, 'x-segredo-do-proxy': segredoDoProxy } : undefined
  return proxyRequest(event, new URL(caminho, payloadUrl).href, { headers })
})
