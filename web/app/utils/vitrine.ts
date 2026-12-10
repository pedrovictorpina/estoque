export type Fontes = { titulo: string; corpo: string }

export type LojaPublica = {
  id: number
  nome: string
  slug: string
  descricao?: string | null
  logoUrl?: string | null
  logoDaLoja?: string
  fundoDaLoja?: string
  cor?: string | null
  corSecundaria?: string | null
  tema: 'automatico' | 'claro' | 'escuro'
  fontes: Fontes
}

export type FotoPublica = { id: number; alt: string; src: string; width?: number; height?: number; srcSet?: string }

export type ProdutoPublico = {
  id: number
  nome: string
  descricao?: string | null
  precoCentavos: number
  disponivel: boolean
  fotos: FotoPublica[]
}

const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatarPreco = (centavos: number) => real.format(centavos / 100)

const hex = /^#[\da-f]{6}$/i
const rotaDaLoja = (sufixo: string) => new RegExp(`^/loja/[a-z0-9]+(?:-[a-z0-9]+)*/${sufixo}$`)

/** Variáveis CSS da marca; só aceita cores hex e imagens das rotas da própria vitrine. */
export function estiloDaMarca(loja: LojaPublica) {
  return {
    '--fonte-titulo': loja.fontes.titulo,
    '--fonte-corpo': loja.fontes.corpo,
    ...(loja.cor && hex.test(loja.cor) ? { '--marca': loja.cor } : {}),
    ...(loja.corSecundaria && hex.test(loja.corSecundaria) ? { '--marca-secundaria': loja.corSecundaria } : {}),
    ...(loja.fundoDaLoja && rotaDaLoja('fundo').test(loja.fundoDaLoja) ? { '--imagem-fachada': `url("${loja.fundoDaLoja}")` } : {}),
  }
}

export function logoDaLoja(loja: LojaPublica) {
  if (loja.logoDaLoja && rotaDaLoja('logo').test(loja.logoDaLoja)) return loja.logoDaLoja
  const externo = URL.parse(loja.logoUrl ?? '')
  return externo?.protocol === 'https:' && !externo.username && !externo.password ? externo.href : undefined
}
