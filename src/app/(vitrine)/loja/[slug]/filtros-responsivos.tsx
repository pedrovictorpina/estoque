'use client'

import { useState, type ReactNode } from 'react'

export default function FiltrosResponsivos({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false)
  return (
    <aside className="vitrine__filtros" aria-label="Filtros de produtos" data-aberto={aberto}>
      <button type="button" className="vitrine__filtros-abrir" aria-expanded={aberto}
        aria-controls="filtros-do-catalogo" onClick={() => setAberto(!aberto)}>
        {aberto ? 'Ocultar filtros' : 'Mostrar filtros'}
      </button>
      <div id="filtros-do-catalogo" className="vitrine__filtros-conteudo">{children}</div>
    </aside>
  )
}
