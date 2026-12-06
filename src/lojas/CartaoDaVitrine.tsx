import Link from 'next/link'

import { formatarPreco } from '@/lojas/moeda'
import ImagemComEsqueleto from '@/ui/ImagemComEsqueleto'

export default function CartaoDaVitrine({ nome, descricao, precoCentavos, disponivel, foto, href, previa = false }: {
  nome: string
  descricao?: string | null
  precoCentavos: number
  disponivel: boolean
  foto?: { src: string; alt: string; width?: number; height?: number }
  href?: string
  previa?: boolean
}) {
  const Titulo = previa ? 'h4' : 'h3'
  const conteudo = (
    <>
      <div className="colecao-card__midia">
        {foto ? <ImagemComEsqueleto {...foto} /> : (
          <div className="colecao-card__sem-foto" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M8 13.5 20 7l12 6.5v13L20 33 8 26.5v-13Zm0 0L20 20m12-6.5L20 20m0 0v13M14 10.25l12 6.5" strokeLinejoin="round" />
            </svg>
          </div>
        )}
      </div>
      <div className="colecao-card__dados">
        <span className="colecao-card__status" data-disponivel={disponivel}>{disponivel ? 'Disponível' : 'Esgotado'}</span>
        <Titulo>{nome}</Titulo>
        {descricao && <p>{descricao}</p>}
        <div className="colecao-card__fim">
          <strong>{formatarPreco(precoCentavos)}</strong>
          {href && <span aria-hidden="true" className="colecao-card__seta">
            <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M5 15 15 5M8 5h7v7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>}
        </div>
      </div>
    </>
  )
  return href
    ? <Link className="colecao-card" href={href}>{conteudo}</Link>
    : <div className="colecao-card">{conteudo}</div>
}
