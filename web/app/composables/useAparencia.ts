// Preferências de aparência do aparelho (estilo, cor de destaque, acessibilidade). Num cookie para o SSR já sair certo;
// claro/escuro fica com o useColorMode.
export const ESTILOS = ['vidro', 'padrao'] as const
export const ACENTOS = ['verde', 'azul', 'laranja', 'grafite'] as const

export type Aparencia = {
  estilo: (typeof ESTILOS)[number]
  acento: (typeof ACENTOS)[number]
  transparencia: boolean
  movimento: boolean
}

const padrao = (): Aparencia => ({ estilo: 'vidro', acento: 'verde', transparencia: false, movimento: false })

/** O cookie vem do navegador: só valores conhecidos passam. */
export function aparenciaValida(valor: unknown): Aparencia {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Partial<Record<keyof Aparencia, unknown>>
  return {
    estilo: ESTILOS.find((e) => e === v.estilo) ?? 'vidro',
    acento: ACENTOS.find((a) => a === v.acento) ?? 'verde',
    transparencia: v.transparencia === true,
    movimento: v.movimento === true,
  }
}

export function useAparencia() {
  const cookie = useCookie<Aparencia>('aparencia', { default: padrao, maxAge: 31536000, sameSite: 'lax' })
  return computed({
    get: () => aparenciaValida(cookie.value),
    set: (nova: Aparencia) => { cookie.value = aparenciaValida(nova) },
  })
}
