import Link from 'next/link'
import type { UIFieldServerProps } from 'payload'

import CompartilharVitrine from './CompartilharVitrine'
import styles from './painel-clientes.module.css'

export async function LojasDoCliente({ id, req }: UIFieldServerProps) {
  if (id == null || !req.user) return null

  const cliente = await req.payload.findByID({
    collection: 'users', id, depth: 1, overrideAccess: false, req,
    select: { tenants: true },
    populate: { tenants: { nome: true } },
  })
  const lojas = (cliente?.tenants ?? [])
    .flatMap(({ tenant }) => tenant && typeof tenant === 'object' ? [tenant] : [])
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  return (
    <section className={styles.section} aria-labelledby="lojas-do-cliente-titulo">
      <h2 id="lojas-do-cliente-titulo">Lojas vinculadas</h2>
      {lojas.length === 0 ? <p>Nenhuma loja vinculada.</p> : (
        <ul className={styles.shops} role="list">
          {lojas.map((loja) => (
            <li key={loja.id}>
              <Link href={`/admin/collections/tenants/${loja.id}`} className={styles.shop}>
                <span>{loja.nome}</span>
                <span className={styles.action}>Abrir loja</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export async function LinkDaVitrine({ id, req }: UIFieldServerProps) {
  if (id == null || !req.user) return null

  const loja = await req.payload.findByID({
    collection: 'tenants', id, req, overrideAccess: false, depth: 0,
    select: { slug: true, vitrineAtiva: true },
  })
  if (!loja) return null

  const origem = URL.parse(req.payload.config.serverURL ?? '')
  const url = origem && ['https:', 'http:'].includes(origem.protocol) && !origem.username && !origem.password
    ? new URL(`/loja/${encodeURIComponent(loja.slug)}`, origem.origin) : null
  const local = url ? ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) : false
  return <CompartilharVitrine url={url?.href ?? null} local={local} ativo={Boolean(loja.vitrineAtiva)} />
}
