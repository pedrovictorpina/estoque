import Link from 'next/link'

export default function LojaIndisponivel() {
  return (
    <main className="vitrine">
      <div className="vitrine__largura vitrine__conteudo">
        <header className="vitrine__titulo">
          <h1>Loja indisponível</h1>
          <p>Este endereço não tem uma vitrine publicada.</p>
        </header>
        <Link className="vitrine__link" href="/">Ver lojas publicadas</Link>
      </div>
    </main>
  )
}
