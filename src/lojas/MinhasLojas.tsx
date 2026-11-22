import Link from 'next/link'
import type { Payload, PayloadRequest } from 'payload'

import { etapasDaLoja, lojasComProdutoPublicado } from './preparacao'
import styles from './painel-clientes.module.css'

export default async function MinhasLojas({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (user?.collection !== 'users' || user.role !== 'admin') return null

  const { docs: lojas } = await payload.find({
    collection: 'tenants', depth: 0, pagination: false, overrideAccess: false, user, sort: 'nome',
    select: { nome: true, logo: true, logoUrl: true, cor: true, corSecundaria: true },
  })
  const comProduto = await lojasComProdutoPublicado(payload, user, lojas.map(({ id }) => id))

  return (
    <section className={styles.section} aria-labelledby="minhas-lojas-titulo">
      <header className={styles.header}>
        <div>
          <h1 id="minhas-lojas-titulo">Minhas lojas</h1>
          <p className={styles.descricao}>Acompanhe a preparação e acesse a gestão de cada loja.</p>
        </div>
        {lojas.length > 1 && <Link className={styles.create} href="/admin/estoque?loja=todas">Estoque de todas as lojas</Link>}
      </header>
      {lojas.length === 0 ? <p>Nenhuma loja está vinculada à sua conta.</p> : (
        <ul className={styles.grid} role="list">
          {lojas.map((loja) => (
            <li className={styles.lojaPreparacao} key={loja.id}>
              <h2 className={styles.client}>{loja.nome}</h2>
              <ul className={styles.etapas} role="list">
                {etapasDaLoja(loja, comProduto).map(({ rotulo, pronto }) => (
                  <li key={rotulo}><span>{rotulo}</span><strong className={styles.situacao} data-pronto={pronto}>{pronto ? 'Concluído' : 'Pendente'}</strong></li>
                ))}
              </ul>
              <div className={styles.headerActions}>
                <Link className={styles.shop} href={`/admin/collections/tenants/${loja.id}`}>Configurar loja</Link>
                <Link className={styles.create} href={`/admin/estoque?loja=${loja.id}`}>Gerenciar estoque</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
