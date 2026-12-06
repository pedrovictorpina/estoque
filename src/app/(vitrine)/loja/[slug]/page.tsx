import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import CapaDaVitrine from '@/lojas/CapaDaVitrine'
import CartaoDaVitrine from '@/lojas/CartaoDaVitrine'
import { identidadeDaVitrine } from '@/lojas/modelos-vitrine'
import { estiloDaVitrine } from '@/lojas/estilo-vitrine'
import { buscarVitrine } from '@/lojas/vitrine'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import '../../colecao.css'

import { corDaMarca, Marca } from '../../marca'
import TemaDaVitrine from './tema-da-vitrine'
import FiltrosResponsivos from './filtros-responsivos'

export const dynamic = 'force-dynamic'

const obterVitrine = cache(buscarVitrine)

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ pagina?: string | string[]; itens?: string | string[]; busca?: string | string[]; categoria?: string | string[]; ordem?: string | string[] }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const vitrine = await obterVitrine(slug)

  return { title: vitrine?.loja.nome ?? 'Loja indisponível', description: vitrine?.loja.descricao }
}

export default async function PaginaLoja({ params, searchParams }: Props) {
  const { slug } = await params
  const filtros = await searchParams
  const pagina = typeof filtros.pagina === 'string' && /^\d+$/.test(filtros.pagina) ? Number(filtros.pagina) : 1
  const itens = typeof filtros.itens === 'string' && /^\d+$/.test(filtros.itens) ? Number(filtros.itens) : 10
  const vitrine = await obterVitrine(slug, pagina, itens, {
    busca: typeof filtros.busca === 'string' ? filtros.busca : '',
    categoria: typeof filtros.categoria === 'string' ? filtros.categoria : '',
    ordem: typeof filtros.ordem === 'string' ? filtros.ordem : '',
  })

  if (!vitrine) notFound()

  const { loja, produtos, paginacao, categorias, filtros: aplicados } = vitrine
  const identidade = identidadeDaVitrine(loja.modeloVitrine, loja.usarMarcaNaVitrine, loja.cor, loja.corSecundaria, loja.fonteDaLoja)
  const caminho = `/loja/${encodeURIComponent(loja.slug)}`
  const parametros = (pagina: number, categoria = aplicados.categoria) => {
    const valores = new URLSearchParams({ pagina: String(pagina), itens: String(paginacao.itensPorPagina) })
    if (aplicados.busca) valores.set('busca', aplicados.busca)
    if (categoria) valores.set('categoria', categoria)
    if (aplicados.ordem !== 'nome') valores.set('ordem', aplicados.ordem)
    return valores
  }
  const retorno = parametros(paginacao.pagina)
  const href = (pagina: number, categoria?: string) => `?${parametros(pagina, categoria)}#catalogo`
  const temFiltro = Boolean(aplicados.busca || aplicados.categoria || aplicados.ordem !== 'nome')

  return (
    <TemaDaVitrine tema={loja.tema} modelo={identidade.modelo} cores={corDaMarca(identidade.cor, identidade.secundaria, identidade.fonte)}>
      <main id="conteudo-loja" tabIndex={-1} className="vitrine__largura vitrine__conteudo colecao"
        data-estilo={estiloDaVitrine(loja.estiloVitrine)}>
        <CapaDaVitrine nome={loja.nome} descricao={loja.descricao} chamada={loja.chamadaVitrine}
          marca={<Marca logoDaLoja={loja.logoDaLoja} logoUrl={loja.logoUrl} nome={loja.nome} />} />

        <section aria-labelledby="catalogo" className="colecao-catalogo">
          <div className="colecao-catalogo__cabecalho">
            <div>
              <h2 id="catalogo">Catálogo</h2>
              <p>{paginacao.totalProdutos === 1 ? '1 produto encontrado' : `${paginacao.totalProdutos} produtos encontrados`}</p>
            </div>
            <form method="get" action={`${caminho}#catalogo`} role="search" className="colecao-busca">
              <input key={aplicados.busca} type="search" name="busca" aria-label="Pesquisar produtos"
                defaultValue={aplicados.busca} placeholder="Buscar no catálogo" maxLength={120} />
              <input type="hidden" name="categoria" value={aplicados.categoria} />
              <input type="hidden" name="ordem" value={aplicados.ordem} />
              <input type="hidden" name="itens" value={paginacao.itensPorPagina} />
              <button type="submit" aria-label="Buscar">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" strokeLinecap="round" />
                </svg>
              </button>
            </form>
          </div>
          {categorias.length > 0 && (
            <nav className="colecao-categorias" aria-label="Categorias do catálogo">
              <Link href={href(1, '')} aria-current={!aplicados.categoria ? 'page' : undefined}>Todas</Link>
              {categorias.map(({ id, nome }) => (
                <Link key={id} href={href(1, String(id))} aria-current={aplicados.categoria === String(id) ? 'page' : undefined}>{nome}</Link>
              ))}
            </nav>
          )}
          <div className="colecao-corpo">
            <FiltrosResponsivos>
              <form key={retorno.toString()} method="get" action={`${caminho}#catalogo`}>
                <h3>Filtros</h3>
                <input type="hidden" name="busca" value={aplicados.busca} />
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
                {temFiltro && <Link href={`${caminho}#catalogo`}>Limpar filtros</Link>}
              </form>
            </FiltrosResponsivos>
            <div className="colecao-resultados">
              {produtos.length === 0 ? (
                <div className="colecao-vazio">
                  <h3>{temFiltro ? 'Nenhum produto encontrado' : 'Catálogo em preparação'}</h3>
                  <p>{temFiltro ? 'Tente outro termo ou veja todos os produtos da loja.' : 'Esta loja ainda não publicou produtos.'}</p>
                  {temFiltro && <Link className="vitrine__link" href={`${caminho}#catalogo`}>Ver todos os produtos</Link>}
                </div>
              ) : (
                <ul className="colecao-grade" role="list">
                  {produtos.map((produto) => (
                    <li key={produto.id}>
                      <CartaoDaVitrine {...produto} foto={produto.fotos[0]} href={`${caminho}/produto/${produto.id}?${retorno}`} />
                    </li>
                  ))}
                </ul>
              )}
              {paginacao.totalPaginas > 1 && (
                <nav className="vitrine__paginacao" aria-label="Páginas do catálogo">
                  {paginacao.pagina > 1 && <Link href={href(paginacao.pagina - 1)}>Anterior</Link>}
                  <span>Página {paginacao.pagina} de {paginacao.totalPaginas}</span>
                  {paginacao.pagina < paginacao.totalPaginas && <Link href={href(paginacao.pagina + 1)}>Próxima</Link>}
                </nav>
              )}
            </div>
          </div>
        </section>
        <footer className="colecao-rodape"><span>{loja.nome}</span><a href="#conteudo-loja">Voltar ao topo ↑</a></footer>
      </main>
    </TemaDaVitrine>
  )
}
