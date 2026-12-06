import type { ReactNode } from 'react'

export default function CapaDaVitrine({ nome, descricao, chamada, marca, previa = false }: {
  nome: string
  descricao?: string | null
  chamada?: string | null
  marca: ReactNode
  previa?: boolean
}) {
  const Titulo = previa ? 'h3' : 'h1'
  return (
    <header className="colecao-capa">
      <div className="colecao-capa__texto">
        <div className="colecao-capa__selo">{marca}<span>Vitrine da loja</span></div>
        <Titulo className="colecao-capa__titulo">{nome}</Titulo>
        {chamada?.trim() && <p className="colecao-capa__chamada">{chamada.trim()}</p>}
        {descricao?.trim() && <p className="colecao-capa__descricao">{descricao.trim()}</p>}
        {!previa && <a className="colecao-capa__acao" href="#catalogo">Explorar catálogo <span aria-hidden="true">↓</span></a>}
      </div>
      <div className="colecao-capa__arte" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
    </header>
  )
}
