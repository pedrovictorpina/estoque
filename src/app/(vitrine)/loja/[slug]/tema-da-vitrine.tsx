'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'

type Preferencia = 'padrao' | 'claro' | 'escuro'

const chave = 'estoque-tema-da-vitrine'

export default function TemaDaVitrine({ tema, cores, children }: {
  tema: 'automatico' | 'claro' | 'escuro'
  cores: CSSProperties
  children: ReactNode
}) {
  const [preferencia, setPreferencia] = useState<Preferencia>('padrao')

  useEffect(() => {
    try {
      const salva = localStorage.getItem(chave)
      if (salva === 'claro' || salva === 'escuro') setPreferencia(salva)
    } catch {
      // O tema padrão continua disponível se o navegador restringir o armazenamento.
    }
  }, [])

  function atualizarTema(novoTema: Preferencia) {
    setPreferencia(novoTema)
    try {
      if (novoTema === 'padrao') localStorage.removeItem(chave)
      else localStorage.setItem(chave, novoTema)
    } catch {
      // A escolha vale nesta página mesmo sem armazenamento.
    }
  }

  return (
    <div className="vitrine" data-tema={preferencia === 'padrao' ? tema : preferencia} style={cores}>
      <header className="vitrine__topo">
        <nav aria-label="Lojas" className="vitrine__largura vitrine__navegacao vitrine__navegacao--loja">
          <Link className="vitrine__link" href="/"><span aria-hidden="true">←</span> Todas as lojas</Link>
          <div className="vitrine__seletor-tema">
            <label htmlFor="tema-vitrine">Tema</label>
            <SeletorPersonalizado id="tema-vitrine" rotulo="Tema" valor={preferencia}
              aoAlterar={(valor) => atualizarTema(valor as Preferencia)}
              opcoes={[{ valor: 'padrao', rotulo: 'Padrão da loja' }, { valor: 'claro', rotulo: 'Claro' }, { valor: 'escuro', rotulo: 'Escuro' }]} />
          </div>
        </nav>
      </header>
      {children}
    </div>
  )
}
