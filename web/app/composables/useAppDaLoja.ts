// Cada loja vira um app instalável: manifesto e ícones vêm do Payload (/api/pwa/loja/:slug), que confere se a vitrine está ativa.
export function useAppDaLoja(slug: MaybeRefOrGetter<string>, nome: MaybeRefOrGetter<string | undefined>) {
  useHead(() => {
    const caminho = `/api/pwa/loja/${encodeURIComponent(toValue(slug))}`
    return {
      link: [{ rel: 'manifest', href: caminho }, { rel: 'apple-touch-icon', href: `${caminho}/180` }],
      meta: [
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: toValue(nome) ?? 'Loja' },
      ],
    }
  })
}
