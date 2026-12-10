import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { formatarPreco } from '@/lojas/moeda'
import estilos from '@/lojas/produto-publico.module.css'
import { buscarProdutoPublico } from '@/lojas/vitrine'
import ImagemComEsqueleto from '@/ui/ImagemComEsqueleto'
import { corDaMarca, Marca } from '../../../../marca'
import TemaDaVitrine from '../../tema-da-vitrine'

export const dynamic = 'force-dynamic'
const obterProduto = cache(buscarProdutoPublico)
type Props = { params: Promise<{ slug: string; id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params
  const resultado = await obterProduto(slug, id)
  return resultado ? { title: `${resultado.produto.nome} | ${resultado.loja.nome}`, description: resultado.produto.descricao || undefined } : { title: 'Produto indisponível' }
}

export default async function DetalhesDoProduto({ params, searchParams }: Props) {
  const { slug, id } = await params
  const resultado = await obterProduto(slug, id)
  if (!resultado) notFound()
  const { loja, produto } = resultado
  const parametros = await searchParams
  const retorno = new URLSearchParams()
  for (const chave of ['pagina', 'itens', 'busca', 'categoria', 'ordem']) {
    const valor = parametros[chave]
    if (typeof valor === 'string' && valor.length <= 120) retorno.set(chave, valor)
  }
  const linkLoja = `/loja/${encodeURIComponent(loja.slug)}${retorno.size ? `?${retorno}` : ''}#catalogo`

  return (
    <TemaDaVitrine tema={loja.tema} cores={corDaMarca(loja.cor, loja.corSecundaria, loja.fonteDaLoja)}>
      <main id="conteudo-loja" tabIndex={-1} className="vitrine__largura vitrine__conteudo">
        <Link href={linkLoja} className={estilos.lojaDeOrigem}>
          <Marca logoDaLoja={loja.logoDaLoja} logoUrl={loja.logoUrl} nome={loja.nome} />
          <span>Voltar para {loja.nome}</span>
        </Link>
        <article className={estilos.detalhes}>
          <section className={estilos.galeria} aria-label={`Fotos de ${produto.nome}`}>
            {produto.fotos.length ? (
              <ul className={estilos.fotos} role="list">
                {produto.fotos.map((foto, posicao) => <li key={foto.id}><ImagemComEsqueleto src={foto.src} alt={foto.alt} width={foto.width} height={foto.height} prioridade={posicao === 0} /></li>)}
              </ul>
            ) : (
              <div className={estilos.semFoto}>
                <span aria-hidden="true" className={estilos.toldo} />
                <span>Este produto ainda não tem fotos</span>
              </div>
            )}
          </section>
          <div className={estilos.informacoes}>
            <h1>{produto.nome}</h1>
            <div className={`vitrine__oferta ${estilos.oferta}`}>
              <span className="vitrine__preco">{formatarPreco(produto.precoCentavos)}</span>
              <span className="vitrine__status" data-disponivel={produto.disponivel}>{produto.disponivel ? 'Disponível' : 'Esgotado'}</span>
            </div>
            {produto.descricao && (
              <section className={estilos.sobre} aria-labelledby="sobre-o-produto">
                <h2 id="sobre-o-produto">Sobre o produto</h2>
                <p className={estilos.descricao}>{produto.descricao}</p>
              </section>
            )}
          </div>
        </article>
      </main>
    </TemaDaVitrine>
  )
}
