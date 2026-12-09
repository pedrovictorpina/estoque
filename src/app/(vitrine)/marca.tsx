import type { CSSProperties } from 'react'
import { obterFontes } from '@/lojas/fontes'

/** Imagem de fundo da fachada; aceita só a rota pública da própria vitrine. */
export function fundoDaFachada(fundoDaLoja?: string): CSSProperties | undefined {
  return fundoDaLoja && /^\/loja\/[a-z0-9]+(?:-[a-z0-9]+)*\/fundo$/.test(fundoDaLoja)
    ? { '--imagem-fachada': `url("${fundoDaLoja}")` } as CSSProperties
    : undefined
}

export function corDaMarca(cor: string | null | undefined, secundaria?: string | null, fonte?: string | null): CSSProperties {
  const hex = /^#[\da-f]{6}$/i
  const fontes = obterFontes(fonte)
  return {
    '--fonte-titulo': fontes.titulo,
    '--fonte-corpo': fontes.corpo,
    ...(cor && hex.test(cor) ? { '--marca': cor } : {}),
    ...(secundaria && hex.test(secundaria) ? { '--marca-secundaria': secundaria } : {}),
  } as CSSProperties
}

export function Marca({ logoDaLoja, logoUrl, nome }: { logoDaLoja?: string; logoUrl?: string | null; nome: string }) {
  const logo = URL.parse(logoUrl ?? '')
  const logoExterno = logo?.protocol === 'https:' && !logo.username && !logo.password ? logo.href : undefined
  const src = logoDaLoja && /^\/loja\/[a-z0-9]+(?:-[a-z0-9]+)*\/logo$/.test(logoDaLoja) ? logoDaLoja : logoExterno

  return (
    <span aria-hidden="true" className="marca-vitrine">
      {src ? (
        <img alt="" className="marca-vitrine__logo" height={48} loading="lazy" referrerPolicy="no-referrer" src={src} width={48} />
      ) : (
        Array.from(nome.trim())[0]?.toLocaleUpperCase('pt-BR')
      )}
    </span>
  )
}
