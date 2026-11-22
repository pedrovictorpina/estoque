import type { Metadata } from 'next'

import CadastroPorConvite from './cadastro-por-convite'
import styles from './cadastro.module.css'

export const metadata: Metadata = {
  title: 'Cadastro por convite',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function Cadastro() {
  return (
    <div className="vitrine" data-tema="automatico">
      <header className="vitrine__topo">
        <div className={`vitrine__navegacao ${styles.topo}`}>
          <span className="vitrine__identidade">Estoque</span>
        </div>
      </header>
      <main className={styles.conteudo}>
        <CadastroPorConvite />
      </main>
    </div>
  )
}
