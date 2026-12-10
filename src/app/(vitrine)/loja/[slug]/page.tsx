import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { formatarPreco } from '@/lojas/moeda'
import { buscarLojaDaVitrine, buscarVitrine } from '@/lojas/vitrine'
import ImagemComEsqueleto from '@/ui/ImagemComEsqueleto'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import estilosProduto from '@/lojas/produto-publico.module.css'

import { corDaMarca, fundoDaFachada, Marca } from '../../marca'
import TemaDaVitrine from './tema-da-vitrine'
import FiltrosResponsivos from './filtros-responsivos'

export const dynamic = 'force-dynamic'

// Cartões da grade (vitrine.css): duas colunas até 900px; no computador, colunas de cerca de 320px.
const larguraDoCartao = '(max-width: 900px) 50vw, 320px'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ pagina?: string | string[]; itens?: string | string[]; busca?: string | string[]; categoria?: string | string[]; ordem?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const loja = await buscarLojaDaVitrine(slug)

  return { title: loja?.nome ?? 'Loja indisponível', description: loja?.descricao }
}

export default async function PaginaLoja({ params, searchParams }: Props) {
  const { slug } = await params
  const filtros = await searchParams
  const pagina = typeof filtros.pagina === 'string' && /^\d+$/.test(filtros.pagina) ? Number(filtros.pagina) : 1
  const itens = typeof filtros.itens === 'string' && /^\d+$/.test(filtros.itens) ? Number(filtros.itens) : 10
  const vitrine = await buscarVitrine(slug, pagina, itens, {
    busca: typeof filtros.busca === 'string' ? filtros.busca : '',
    categoria: typeof filtros.categoria === 'string' ? filtros.categoria : '',
    ordem: typeof filtros.ordem === 'string' ? filtros.ordem : '',
  })

  if (!vitrine) notFound()

  const { loja, produtos, paginacao, categorias, filtros: aplicados } = vitrine
  const retorno = new URLSearchParams({ pagina: String(paginacao.pagina), itens: String(paginacao.itensPorPagina) })
  if (aplicados.busca) retorno.set('busca', aplicados.busca)
  if (aplicados.categoria) retorno.set('categoria', aplicados.categoria)
  if (aplicados.ordem !== 'nome') retorno.set('ordem', aplicados.ordem)
  const href = (pagina: number) => {
    const parametros = new URLSearchParams({ pagina: String(pagina), itens: String(paginacao.itensPorPagina) })
    if (aplicados.busca) parametros.set('busca', aplicados.busca)
    if (aplicados.categoria) parametros.set('categoria', aplicados.categoria)
    if (aplicados.ordem !== 'nome') parametros.set('ordem', aplicados.ordem)
    return `?${parametros}#catalogo`
  }

  return (
    <TemaDaVitrine tema={loja.tema} cores={corDaMarca(loja.cor, loja.corSecundaria, loja.fonteDaLoja)}>
      <main id="conteudo-loja" tabIndex={-1} className="vitrine__largura vitrine__conteudo">
        <header className="vitrine__titulo vitrine__titulo--loja" style={fundoDaFachada(loja.fundoDaLoja)}>
          <Marca logoDaLoja={loja.logoDaLoja} logoUrl={loja.logoUrl} nome={loja.nome} />
          <div>
            <h1>{loja.nome}</h1>
            {loja.descricao && <p>{loja.descricao}</p>}
          </div>
        </header>

        <section aria-labelledby="catalogo">
          <h2 className="vitrine__secao" id="catalogo">Catálogo</h2>
          <div className="vitrine__catalogo">
            <FiltrosResponsivos>
              <form method="get" action="#catalogo">
                <h3>Encontre seu produto</h3>
                <label htmlFor="busca-produtos">Pesquisar</label>
                <input type="search" name="busca" id="busca-produtos" defaultValue={aplicados.busca} placeholder="Nome ou descrição" maxLength={120} />
                <label htmlFor="categoria-produtos">Categoria</label>
                <SeletorPersonalizado name="categoria" id="categoria-produtos" rotulo="Categoria" valorInicial={aplicados.categoria}
                  opcoes={[{ valor: '', rotulo: 'Todas as categorias' }, ...categorias.map((categoria) => ({ valor: String(categoria.id), rotulo: categoria.nome }))]} />
                <label htmlFor="ordem-produtos">Ordenar por</label>
                <SeletorPersonalizado name="ordem" id="ordem-produtos" rotulo="Ordenar por" valorInicial={aplicados.ordem}
                  opcoes={[{ valor: 'nome', rotulo: 'Nome' }, { valor: 'menor-preco', rotulo: 'Menor preço' }, { valor: 'maior-preco', rotulo: 'Maior preço' }]} />
                <label htmlFor="itens-por-pagina">Produtos por página</label>
                <SeletorPersonalizado name="itens" id="itens-por-pagina" rotulo="Produtos por página" valorInicial={String(paginacao.itensPorPagina)}
                  opcoes={[10, 25, 50, 100].map((quantidade) => ({ valor: String(quantidade), rotulo: String(quantidade) }))} />
                <button type="submit">Aplicar filtros</button>
                {(aplicados.busca || aplicados.categoria || aplicados.ordem !== 'nome') && <Link href={`/loja/${encodeURIComponent(loja.slug)}#catalogo`}>Limpar filtros</Link>}
              </form>
            </FiltrosResponsivos>
            <div className="vitrine__resultados">
          <p className="vitrine__contagem">{paginacao.totalProdutos === 1 ? '1 produto encontrado' : `${paginacao.totalProdutos} produtos encontrados`}</p>
          {produtos.length === 0 ? (
            <p className="vitrine__vazio">{aplicados.busca || aplicados.categoria ? 'Nenhum produto encontrado. Experimente ajustar os filtros.' : 'Esta loja ainda não publicou produtos.'}</p>
          ) : (
            <ul className="vitrine__grade" role="list">
              {produtos.map((produto, posicao) => {
                const [principal] = produto.fotos
                return (
                  <li className="vitrine__produto" key={produto.id}>
                    <Link href={`/loja/${encodeURIComponent(loja.slug)}/produto/${produto.id}?${retorno}`} className={estilosProduto.cardLink}>
                    <div className={estilosProduto.fotoCard}>
                      {principal ? <ImagemComEsqueleto src={principal.src} alt={principal.alt}
                        width={principal.width} height={principal.height} prioridade={posicao === 0}
                        srcSet={principal.srcSet} sizes={larguraDoCartao} /> :
                        <div className={estilosProduto.fotoAusente}>Sem foto</div>}
                    </div>
                    <h3>{produto.nome}</h3>
                    {produto.descricao && <p className={estilosProduto.resumo}>{produto.descricao}</p>}
                    <div className="vitrine__oferta">
                      <span className="vitrine__preco">{formatarPreco(produto.precoCentavos)}</span>
                      <span className="vitrine__status" data-disponivel={produto.disponivel}>
                        {produto.disponivel ? 'Disponível' : 'Esgotado'}
                      </span>
                    </div>
                    <span className={estilosProduto.verDetalhes} aria-hidden="true">Ver detalhes <span>→</span></span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          {paginacao.totalPaginas > 1 && (
            <nav className="vitrine__paginacao" aria-label="Páginas do catálogo">
              {paginacao.pagina > 1 && <Link href={href(paginacao.pagina - 1)}>Anterior</Link>}
              <span>Página {paginacao.pagina} de {paginacao.totalPaginas} · {paginacao.totalProdutos} produtos</span>
              {paginacao.pagina < paginacao.totalPaginas && <Link href={href(paginacao.pagina + 1)}>Próxima</Link>}
            </nav>
          )}
            </div>
          </div>
        </section>
      </main>
    </TemaDaVitrine>
  )
}
