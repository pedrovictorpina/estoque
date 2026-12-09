import Link from 'next/link'
import type { ReactNode } from 'react'

import styles from './clientes.module.css'

export type Selo = { texto: string; tom?: 'ok' | 'alerta' | 'erro' }

export type CartaoDeCliente = {
  id: number
  nome: string
  email?: string
  imagem?: string
  href: string
  selos: Selo[]
  detalhe?: string
}

type Props = {
  rota: string
  /** Parâmetros que a busca e a troca de visão mantêm, como aba=clientes. */
  manter?: Record<string, string>
  clientes: CartaoDeCliente[]
  visao: string
  busca: string
  vazio: string
  filtros?: ReactNode
}

export const visaoDaGrade = (valor: string) => valor === 'lista' ? 'lista' : 'grade'

function Inicial({ nome, imagem }: { nome: string; imagem?: string }) {
  return (
    <span className={styles.logo} aria-hidden="true">
      {imagem ? <img src={imagem} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" />
        : Array.from(nome)[0]?.toLocaleUpperCase('pt-BR')}
    </span>
  )
}

export function SeloDoCliente({ texto, tom }: Selo) {
  return <small className={styles.selo} data-tom={tom}>{texto}</small>
}

/** Clientes de um módulo em grade ou lista; cada cliente leva à página de opções dele. */
export default function GradeDeClientes({ rota, manter = {}, clientes, visao, busca, vazio, filtros }: Props) {
  const modo = visaoDaGrade(visao)
  const linkDaVisao = (alvo: string) => {
    const params = new URLSearchParams({ ...manter, ...(busca && { cliente: busca }), ...(alvo === 'lista' && { visao: 'lista' }) })
    return `${rota}${params.size ? `?${params}` : ''}`
  }

  return (
    <>
      <div className={styles.ferramentas}>
        <form action={rota} className={styles.busca}>
          {Object.entries(manter).map(([nome, valor]) => <input key={nome} type="hidden" name={nome} value={valor} />)}
          {modo === 'lista' && <input type="hidden" name="visao" value="lista" />}
          <label>Cliente<input name="cliente" type="search" defaultValue={busca} maxLength={100} placeholder="Nome da empresa ou e-mail" /></label>
          {filtros}
          <button className={styles.secundario} type="submit">Buscar</button>
        </form>
        <nav className={styles.visoes} aria-label="Modo de exibição">
          <Link href={linkDaVisao('grade')} aria-current={modo === 'grade' ? 'page' : undefined}>Grade</Link>
          <Link href={linkDaVisao('lista')} aria-current={modo === 'lista' ? 'page' : undefined}>Lista</Link>
        </nav>
      </div>

      {!clientes.length ? <p className={styles.vazio}>{vazio}</p> : (
        <ul className={modo === 'lista' ? styles.lista : styles.grade} role="list">
          {clientes.map(({ id, nome, email, imagem, href, selos, detalhe }) => (
            <li key={id}>
              <Link className={styles.cliente} href={href}>
                <Inicial nome={nome} imagem={imagem} />
                <span className={styles.identidade}>
                  <strong>{nome}</strong>
                  <span>{email ?? 'Sem conta de cliente'}</span>
                </span>
                <span className={styles.selos}>{selos.map((selo) => <SeloDoCliente key={selo.texto} {...selo} />)}</span>
                {detalhe && <span className={styles.detalhe}>{detalhe}</span>}
                <span className={styles.seta} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

type Opcao = { href: string; titulo: string; texto: string; principal?: boolean; externo?: boolean }

/** Página de um cliente: identificação, números do módulo e as opções de configuração. */
export function OpcoesDoCliente({ voltar, nome, email, imagem, selos, dados, opcoes, children }: {
  voltar: { href: string; texto: string }
  nome: string
  email?: string
  imagem?: string
  selos: Selo[]
  dados: { rotulo: string; valor: string }[]
  opcoes: Opcao[]
  children?: ReactNode
}) {
  return (
    <>
      <Voltar href={voltar.href} texto={voltar.texto} />
      <header className={styles.perfil}>
        <Inicial nome={nome} imagem={imagem} />
        <div className={styles.identidade}>
          <h1>{nome}</h1>
          <span>{email ?? 'Sem conta de cliente'}</span>
          <span className={styles.selos}>{selos.map((selo) => <SeloDoCliente key={selo.texto} {...selo} />)}</span>
        </div>
      </header>
      <dl className={styles.dados}>
        {dados.map(({ rotulo, valor }) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}
      </dl>
      {children}
      <section aria-labelledby="opcoes-do-cliente">
        <h2 id="opcoes-do-cliente" className={styles.subtitulo}>Opções</h2>
        <ul className={styles.opcoes} role="list">
          {opcoes.map(({ href, titulo, texto, principal, externo }) => (
            <li key={titulo}>
              <Link className={styles.opcao} data-principal={principal || undefined} href={href}
                {...(externo && { target: '_blank', rel: 'noopener' })}>
                <strong>{titulo}{externo && <span aria-hidden="true"> ↗</span>}</strong>
                <span>{texto}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

/** Link de voltar no topo das páginas, já que o painel não tem menu lateral. */
export function Voltar({ href = '/admin', texto = 'Início' }: { href?: string; texto?: string }) {
  return <Link className={styles.voltar} href={href}><span aria-hidden="true">‹</span> {texto}</Link>
}

/** Faixa mostrada ao Dev quando ele está dentro do painel de um cliente. */
export function AvisoVisaoDoCliente({ nome, voltar }: { nome: string; voltar: string }) {
  return (
    <div className={styles.aviso} role="note">
      <p>Você está vendo o painel de <strong>{nome}</strong> como o cliente vê.</p>
      <Link className={styles.secundario} href={voltar}>Voltar às opções do cliente</Link>
    </div>
  )
}
