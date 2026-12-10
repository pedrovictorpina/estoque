import type { Metadata } from 'next'

import CadastroPorConvite from './cadastro-por-convite'
import styles from './cadastro.module.css'
import TemaDoCadastro from './tema-do-cadastro'

export const metadata: Metadata = {
  title: 'Crie seu acesso',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default function Cadastro() {
  return (
    <TemaDoCadastro>
      <main className={styles.conteudo}>
        <CadastroPorConvite />
      </main>
    </TemaDoCadastro>
  )
}
