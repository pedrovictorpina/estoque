import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Payload, PayloadRequest } from 'payload'

import { lojasComModulo, usaLoja } from './modulos'
import { etapasDaLoja, lojasComProdutoPublicado } from './preparacao'
import styles from './painel-clientes.module.css'

export default async function MinhasLojas({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (user?.collection !== 'users' || user.role !== 'admin') return null
  // Conta criada pelo convite: sem empresa vinculada, não lê nada até o Dev liberar em Novo cliente.
  if (!user.tenants?.length) {
    return (
      <section className={styles.section} aria-labelledby="minhas-lojas-titulo">
        <header className={styles.header}>
          <div>
            <h1 id="minhas-lojas-titulo">Sua conta está pronta</h1>
            <p className={styles.descricao}>Quem convidou você ainda vai liberar as ferramentas da sua empresa. Assim que isso acontecer, elas aparecem aqui.</p>
          </div>
        </header>
      </section>
    )
  }

  const { docs: lojas } = await payload.find({
    collection: 'tenants', depth: 0, pagination: false, overrideAccess: false, user, sort: 'nome',
    select: { nome: true, logo: true, logoUrl: true, cor: true, corSecundaria: true, usaLoja: true },
  })
  const comLoja = lojas.filter(usaLoja)
  const comProduto = await lojasComProdutoPublicado(payload, user, comLoja.map(({ id }) => id))
  const comFinanceiro = await lojasComModulo(payload, user, 'financeiro')
  const usaFinanceiro = (id: number) => comFinanceiro === 'todas' || comFinanceiro.includes(id)
  const linkDoFinanceiro = (id: number) => `/admin/financeiro/lojas/${id}`
  // Cliente só do financeiro, com uma empresa: o painel é o próprio app, sem outra tela para onde voltar.
  const soFinanceiro = lojas.filter((loja) => usaFinanceiro(loja.id))
  if (!comLoja.length && lojas.length === 1 && soFinanceiro.length === 1) redirect(linkDoFinanceiro(soFinanceiro[0].id))

  return (
    <section className={styles.section} aria-labelledby="minhas-lojas-titulo">
      <header className={styles.header}>
        <div>
          <h1 id="minhas-lojas-titulo">{comLoja.length ? 'Minhas lojas' : 'Minha empresa'}</h1>
          <p className={styles.descricao}>{comLoja.length ? 'Acompanhe a preparação e acesse a gestão de cada loja.' : 'Acesse o financeiro da sua empresa.'}</p>
        </div>
        {comLoja.length > 1 && <Link className={styles.create} href="/admin/estoque?loja=todas">Estoque de todas as lojas</Link>}
      </header>
      {lojas.length === 0 ? <p>Nenhuma loja está vinculada à sua conta.</p> : (
        <ul className={styles.grid} role="list">
          {lojas.map((loja) => (
            <li className={styles.lojaPreparacao} key={loja.id}>
              <h2 className={styles.client}>{loja.nome}</h2>
              {!usaLoja(loja) ? (
                <>
                  <p className={styles.descricao}>{usaFinanceiro(loja.id) ? 'Contas a pagar e a receber.' : 'O financeiro desta empresa está indisponível. Fale com o suporte para reativar.'}</p>
                  {usaFinanceiro(loja.id) && <div className={styles.headerActions}><Link className={styles.create} href={linkDoFinanceiro(loja.id)}>Abrir financeiro</Link></div>}
                </>
              ) : (<>
              <ul className={styles.etapas} role="list">
                {etapasDaLoja(loja, comProduto).map(({ rotulo, pronto }) => (
                  <li key={rotulo}><span>{rotulo}</span><strong className={styles.situacao} data-pronto={pronto}>{pronto ? 'Concluído' : 'Pendente'}</strong></li>
                ))}
              </ul>
              <div className={styles.headerActions}>
                <Link className={styles.shop} href={`/admin/collections/tenants/${loja.id}`}>Configurar loja</Link>
                <Link className={styles.create} href={`/admin/estoque?loja=${loja.id}`}>Gerenciar estoque</Link>
                {usaFinanceiro(loja.id) && <Link className={styles.shop} href={linkDoFinanceiro(loja.id)}>Financeiro</Link>}
              </div>
              </>)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
