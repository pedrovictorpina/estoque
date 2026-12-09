import Link from 'next/link'
import type { Payload, PayloadRequest } from 'payload'

import { isDev } from './collections'
import ConviteCliente from './ConviteCliente'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import { imagemDoCliente } from './imagem-do-cliente'
import { usaLoja } from './modulos'
import { etapasDaLoja, lojasComProdutoPublicado } from './preparacao'
import styles from './painel-clientes.module.css'

function normalizarBusca(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

export default async function PainelClientes({ payload, user, searchParams }: {
  payload: Payload
  user: PayloadRequest['user']
  searchParams?: Record<string, unknown>
}) {
  if (!isDev(user)) return null

  const { docs: clientes } = await payload.find({
    collection: 'users',
    depth: 2,
    overrideAccess: false,
    pagination: false,
    populate: {
      tenants: { nome: true, slug: true, logo: true, logoUrl: true, cor: true, corSecundaria: true, vitrineAtiva: true, usaLoja: true },
      'fotos-produtos': { filename: true },
    },
    select: { email: true, tenants: true },
    sort: 'email',
    user,
    where: { role: { equals: 'admin' } },
  })
  const busca = typeof searchParams?.cliente === 'string' ? searchParams.cliente.trim().slice(0, 100) : ''
  const pendentes = searchParams?.cadastro === 'pendentes'
  const filtro = normalizarBusca(busca)
  const resultadosDaBusca = clientes.map((cliente) => ({
    cliente,
    lojas: (cliente.tenants ?? []).flatMap(({ tenant }) => tenant && typeof tenant === 'object' ? [tenant] : []),
  })).filter(({ cliente, lojas }) => !filtro || [cliente.email, ...lojas.map(({ nome, slug }) => `${nome} ${slug}`)]
    .some((nome) => normalizarBusca(nome).includes(filtro)))
  const ids = [...new Set(resultadosDaBusca.flatMap(({ lojas }) => lojas.map(({ id }) => id)))]
  const comProduto = await lojasComProdutoPublicado(payload, user, ids)
  const resultados = resultadosDaBusca.map((item) => ({
    ...item,
    // Clientes só do financeiro não têm vitrine para preparar.
    incompleto: !item.lojas.length || item.lojas.filter(usaLoja).some((loja) => etapasDaLoja(loja, comProduto).some(({ pronto }) => !pronto)),
  })).filter(({ incompleto }) => !pendentes || incompleto)

  return (
    <section className={styles.section} aria-labelledby="painel-clientes-titulo">
      <header className={styles.header}>
        <div>
          <h2 id="painel-clientes-titulo">Clientes</h2>
          <p className={styles.descricao}>Cadastre, convide e edite as contas dos clientes.</p>
        </div>
        <div className={styles.headerActions}>
          <Link href="/admin/collections/users/create" className={styles.create}>Novo cliente</Link>
          <ConviteCliente />
        </div>
      </header>
      <form action="/admin" className={styles.busca}>
        <label>Cliente ou loja<input name="cliente" type="search" defaultValue={busca} maxLength={100} placeholder="Nome, e-mail ou endereço da loja" /></label>
        <div className={styles.campoFiltro}><label htmlFor="filtro-configuracao-clientes">Configuração</label>
          <SeletorPersonalizado id="filtro-configuracao-clientes" rotulo="Configuração" name="cadastro" valorInicial={pendentes ? 'pendentes' : ''}
            opcoes={[{ valor: '', rotulo: 'Todos os clientes' }, { valor: 'pendentes', rotulo: 'Cadastros incompletos' }]} />
        </div>
        <button className={styles.secundario} type="submit">Buscar</button>
      </form>
      {resultados.length === 0 ? <p>{clientes.length ? 'Nenhum cliente corresponde aos filtros.' : 'Nenhum cliente cadastrado.'}</p> : (
        <ul className={styles.grid} role="list">
          {resultados.map(({ cliente, lojas, incompleto }) => {
            const [loja] = lojas
            const clienteUrl = `/admin/collections/users/${cliente.id}`
            const imagem = imagemDoCliente(loja)

            return (
              <li key={cliente.id} className={styles.card}>
                <Link className={styles.cardLink} href={clienteUrl}>
                  <span className={styles.logo} aria-hidden="true">
                    {imagem ? <img src={imagem} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" />
                      : Array.from(loja?.nome || cliente.email)[0]?.toLocaleUpperCase('pt-BR')}
                  </span>
                  <div className={styles.identidade}>
                    <h2 className={styles.client}>{loja?.nome ?? 'Cliente sem loja'}</h2>
                    <span>{cliente.email}</span>
                    <small className={styles.situacao} data-pronto={!incompleto}>{incompleto ? 'Configuração pendente' : 'Configuração concluída'}</small>
                    {!lojas.some(usaLoja) && lojas.length > 0 && <small>Só financeiro</small>}
                    {lojas.length > 1 && <small>+ {lojas.length - 1} {lojas.length === 2 ? 'loja' : 'lojas'}</small>}
                  </div>
                </Link>
                <details className={styles.menu}>
                  <summary aria-label={`Opções de ${cliente.email}`}><span aria-hidden="true">•••</span></summary>
                  <ul className={styles.opcoes} role="list">
                    <li><Link href={clienteUrl}>Editar cliente</Link></li>
                    {lojas.map(({ id, nome, slug, vitrineAtiva, usaLoja: comLoja }) => (
                      <li key={id}>
                        <Link href={`/admin/collections/tenants/${id}`}>Gerenciar {nome}</Link>
                        {comLoja !== false && <Link href={`/admin/estoque?loja=${id}`}>Estoque de {nome}</Link>}
                        {comLoja !== false && <Link href={`/admin/collections/tenants/${id}#previa-da-vitrine`}>Prévia da loja {nome}</Link>}
                        {comLoja !== false && vitrineAtiva && <a href={`/loja/${slug}`} target="_blank" rel="noopener">Abrir vitrine de {nome}</a>}
                      </li>
                    ))}
                  </ul>
                </details>
                {loja?.vitrineAtiva && (
                  <a className={styles.vitrineLink} href={`/loja/${loja.slug}`} target="_blank" rel="noopener">
                    /loja/{loja.slug} <span aria-hidden="true">↗</span>
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
