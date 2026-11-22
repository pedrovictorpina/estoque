import Link from 'next/link'
import type { UIFieldServerProps } from 'payload'

import styles from './painel-clientes.module.css'

export default function PlanilhasProdutos({ id }: UIFieldServerProps) {
  if (id == null) return <p>Salve a loja para importar ou exportar produtos.</p>

  const loja = encodeURIComponent(String(id))
  return (
    <div className={styles.acoesPlanilha}>
      <Link className={styles.shop} href={`/admin/estoque?loja=${loja}#planilhas-de-estoque`}>
        Importar produtos por planilha
      </Link>
      <a className={styles.shop} href={`/api/estoque/planilha?tipo=catalogo&loja=${loja}`}>
        Exportar produtos em Excel
      </a>
    </div>
  )
}
