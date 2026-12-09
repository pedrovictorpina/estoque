type LojaComLogo = { logo?: unknown; logoUrl?: string | null }

/** Endereço do logotipo para os cartões do painel: o enviado ou, em lojas antigas, uma URL HTTPS segura. */
export function imagemDoCliente(loja?: LojaComLogo | null): string | undefined {
  const logo = loja?.logo
  if (logo && typeof logo === 'object' && 'filename' in logo && typeof logo.filename === 'string') {
    return `/api/fotos-produtos/file/${encodeURIComponent(logo.filename)}`
  }
  const legada = URL.parse(loja?.logoUrl ?? '')
  return legada?.protocol === 'https:' && !legada.username && !legada.password ? legada.href : undefined
}
