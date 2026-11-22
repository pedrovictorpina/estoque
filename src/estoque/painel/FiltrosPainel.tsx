'use client'

import { useState } from 'react'

import type { TipoPeriodo } from './periodo'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import styles from './painel.module.css'

const rotulos: Record<TipoPeriodo, string> = {
  mensal: 'Mensal', semestral: 'Semestral', anual: 'Anual', personalizado: 'Personalizado',
}

export default function FiltrosPainel({ lojas, loja, referencia, periodo, inicio, fim }: {
  lojas: { id: number; nome: string }[]
  loja: string
  referencia: string
  periodo: TipoPeriodo
  inicio?: string
  fim?: string
}) {
  const [tipo, setTipo] = useState(periodo)

  return (
    <form method="get" action="/admin/estoque" className={styles.filtros} aria-label="Filtros do painel">
      <div className={styles.campoFiltro}>
        <label htmlFor="filtro-loja-estoque">Loja</label>
        <SeletorPersonalizado id="filtro-loja-estoque" rotulo="Loja" name="loja" valorInicial={loja}
          opcoes={[{ valor: 'todas', rotulo: 'Todas as minhas lojas' }, ...lojas.map(({ id, nome }) => ({ valor: String(id), rotulo: nome }))]} />
      </div>
      <div className={styles.campoFiltro}>
        <label htmlFor="filtro-periodo-estoque">Período do relatório</label>
        <SeletorPersonalizado id="filtro-periodo-estoque" rotulo="Período do relatório" name="periodo" valor={tipo}
          aoAlterar={(valor) => setTipo(valor as TipoPeriodo)}
          opcoes={Object.entries(rotulos).map(([valor, rotulo]) => ({ valor, rotulo }))} />
      </div>
      {tipo === 'personalizado' ? (
        <>
          <label>Início<input name="inicio" type="date" required defaultValue={inicio} /></label>
          <label>Fim<input name="fim" type="date" required defaultValue={fim} /></label>
        </>
      ) : (
        <label>Mês de referência<input name="mes" type="month" required defaultValue={referencia} /></label>
      )}
      <button type="submit" className={styles.primario}>Aplicar filtros</button>
    </form>
  )
}
