import Link from 'next/link'
import type { PayloadRequest } from 'payload'
import type { CSSProperties } from 'react'

import { formatarPreco } from '../lojas/moeda'
import { idDoPlano, valorMensal, type Cobranca, type ModuloDoPlano } from './cobranca'
import { planosDoModulo, planosPorId } from './servidor'
import styles from './planos.module.css'

const numero = new Intl.NumberFormat('pt-BR')
const clientesNoPlano = (n: number) => `${numero.format(n)} ${n === 1 ? 'cliente' : 'clientes'}`

/** Aba Planos de Estoque e Financeiro: o que cada plano inclui, preço e quantos clientes estão nele. Só o Dev chega aqui. */
export default async function AbaDePlanos({ req, modulo, cobrancas, rota }: {
  req: PayloadRequest
  modulo: ModuloDoPlano
  /** Cobrança dos clientes que usam o módulo agora. */
  cobrancas: (Cobranca | null | undefined)[]
  rota: string
}) {
  const todos = await planosPorId(req.payload, req)
  const planos = planosDoModulo(todos, modulo)
  const semPlano = cobrancas.filter((cobranca) => !todos.has(idDoPlano(cobranca) ?? -1)).length

  return (
    <section className={styles.planos} aria-labelledby="planos-do-modulo">
      <div className={styles.topo}>
        <div>
          <h2 id="planos-do-modulo">Planos</h2>
          <p>Preço e o que cada plano inclui. O valor de cada cliente (preço do plano, personalizado, desconto ou cortesia) fica nas opções dele.</p>
        </div>
        <Link className={styles.novo} href="/admin/collections/planos/create">Novo plano</Link>
      </div>

      <ol className={styles.lista} role="list">
        {planos.map((plano, i) => {
          const deste = cobrancas.filter((cobranca) => idDoPlano(cobranca) === plano.id)
          const receita = deste.reduce((soma, cobranca) => soma + (valorMensal(cobranca, todos) ?? 0), 0)
          return (
            <li key={plano.id} className={`${styles.plano} vidro`} data-luz data-destaque={i === planos.length - 1 || undefined} style={{ '--ordem': i } as CSSProperties}>
              <h3>{plano.nome}</h3>
              <p className={styles.preco}><strong>{formatarPreco(plano.precoCentavos)}</strong><span>/mês</span></p>
              {plano.descricao && <p className={styles.descricao}>{plano.descricao}</p>}
              <ul className={styles.recursos} role="list">
                {(plano.recursos ?? []).map(({ texto }, j) => <li key={j}>{texto}</li>)}
              </ul>
              <p className={styles.uso}>{clientesNoPlano(deste.length)}{deste.length > 0 && ` · ${formatarPreco(receita)}/mês`}</p>
              <Link className={styles.editar} href={`/admin/collections/planos/${plano.id}`}>Editar plano</Link>
            </li>
          )
        })}
      </ol>

      <p className={styles.nota}>
        {semPlano > 0 && <><Link href={`${rota}?aba=clientes`}>{clientesNoPlano(semPlano)} sem plano</Link>. </>}
        Os limites de cada plano ainda são só descritivos: o sistema não bloqueia funções por plano.
      </p>
    </section>
  )
}
