import Link from 'next/link'

import { listarLojasPublicadas } from '@/lojas/vitrine'

import { corDaMarca, Marca } from './marca'

export const dynamic = 'force-dynamic'

export default async function Lojas() {
  const lojas = await listarLojasPublicadas()

  return (
    <div className="vitrine">
      <header className="vitrine__topo">
        <div className="vitrine__largura vitrine__navegacao">
          <span className="vitrine__identidade">Estoque</span>
          <Link className="vitrine__link" href="/admin">Painel</Link>
        </div>
      </header>

      <main className="vitrine__largura vitrine__conteudo">
        <header className="vitrine__titulo">
          <h1>Escolha uma loja</h1>
          <p>Explore as vitrines e confira os produtos disponíveis em cada loja.</p>
        </header>

        {lojas.length === 0 ? (
          <p className="vitrine__vazio">Nenhuma vitrine publicada no momento.</p>
        ) : (
          <section aria-labelledby="lojas-disponiveis">
          <div className="vitrine__listagem-topo">
            <h2 id="lojas-disponiveis" className="vitrine__secao">Lojas disponíveis</h2>
            <span>{lojas.length === 1 ? '1 loja' : `${lojas.length} lojas`}</span>
          </div>
          <ul className="vitrine__grade" role="list">
            {lojas.map((loja) => (
              <li key={loja.id}>
                <Link className="vitrine__loja" href={`/loja/${encodeURIComponent(loja.slug)}`} style={corDaMarca(loja.cor, loja.corSecundaria, loja.fonteDaLoja)}>
                  <Marca logoDaLoja={loja.logoDaLoja} logoUrl={loja.logoUrl} nome={loja.nome} />
                  <div>
                    <h3>{loja.nome}</h3>
                    {loja.descricao && <p>{loja.descricao}</p>}
                  </div>
                  <span aria-hidden="true" className="vitrine__seta">→</span>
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
