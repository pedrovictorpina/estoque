import Link from 'next/link'
import { unstable_cache } from 'next/cache'

import { listarLojasPublicadas } from '@/lojas/vitrine'

import estilos from './lojas.module.css'
import { corDaMarca, fundoDaFachada, Marca } from './marca'

// Dinâmica para o build não abrir o banco (no Render o build não deve depender dele); a lista vem do cache de dados por 60s.
export const dynamic = 'force-dynamic'
const lojasEmCache = unstable_cache(listarLojasPublicadas, ['lojas-publicadas'], { revalidate: 60 })

export default async function Lojas() {
  const lojas = await lojasEmCache()

  return (
    <div className="vitrine">
      <header className="vitrine__topo">
        <div className="vitrine__largura vitrine__navegacao">
          <span className="vitrine__identidade">Estoque</span>
          <Link className="vitrine__link" href="/admin">Entrar no painel</Link>
        </div>
      </header>

      <main className="vitrine__largura vitrine__conteudo">
        <header className={estilos.abertura}>
          <h1>Escolha uma loja para visitar</h1>
          <p>Cada vitrine mostra as peças, os preços e o que está disponível agora.</p>
        </header>

        {lojas.length === 0 ? (
          <p className={estilos.vazio}>Nenhuma vitrine publicada ainda. Quando uma loja publicar, ela aparece aqui.</p>
        ) : (
          <section aria-labelledby="lojas-disponiveis">
            <div className={estilos.cabecalhoDaLista}>
              <h2 id="lojas-disponiveis">Lojas</h2>
              <span>{lojas.length === 1 ? '1 loja aberta' : `${lojas.length} lojas abertas`}</span>
            </div>
            <ul className={estilos.grade} role="list">
              {lojas.map((loja) => (
                <li key={loja.id}>
                  <Link className={estilos.loja} href={`/loja/${encodeURIComponent(loja.slug)}`} style={corDaMarca(loja.cor, loja.corSecundaria, loja.fonteDaLoja)}>
                    <div className={estilos.fachada} style={fundoDaFachada(loja.fundoDaLoja)}>
                      <span aria-hidden="true" className={estilos.toldo} />
                      <Marca logoDaLoja={loja.logoDaLoja} logoUrl={loja.logoUrl} nome={loja.nome} />
                    </div>
                    <div className={estilos.texto}>
                      <h3>{loja.nome}</h3>
                      {loja.descricao && <p>{loja.descricao}</p>}
                      <span aria-hidden="true" className={estilos.acao}>Ver vitrine</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
