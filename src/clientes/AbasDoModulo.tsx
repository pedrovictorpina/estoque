import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { Voltar } from './GradeDeClientes'
import { parametroDaBusca } from './ModeloDoPainel'
import styles from './clientes.module.css'

export type Aba = 'visao' | 'clientes' | 'planos'
export const abaDoModulo = (props: AdminViewServerProps): Aba => {
  const aba = parametroDaBusca(props, 'aba')
  return aba === 'clientes' || aba === 'planos' ? aba : 'visao'
}

/** Topo das telas de módulo do Dev: voltar ao Início, título e as abas Visão geral / Clientes / Planos. */
export function CabecalhoDoModulo({ titulo, descricao, rota, aba }: { titulo: string; descricao: string; rota: string; aba?: Aba }) {
  return (
    <>
      <Voltar />
      <header className={styles.cabecalho}>
        <div>
          <h1>{titulo}</h1>
          <p>{descricao}</p>
        </div>
        {aba && <Link className={styles.primario} href={`/admin/clientes/novo?modulo=${rota.split('/').pop()}`}>Novo cliente</Link>}
      </header>
      {aba && (
        <nav className={styles.abas} aria-label={`Seções de ${titulo}`}>
          <Link href={rota} aria-current={aba === 'visao' ? 'page' : undefined}>Visão geral</Link>
          <Link href={`${rota}?aba=clientes`} aria-current={aba === 'clientes' ? 'page' : undefined}>Clientes</Link>
          <Link href={`${rota}?aba=planos`} aria-current={aba === 'planos' ? 'page' : undefined}>Planos</Link>
        </nav>
      )}
    </>
  )
}

export type Indicador = { rotulo: string; valor: string; detalhe?: string; tom?: 'alerta' }

export function Indicadores({ itens }: { itens: Indicador[] }) {
  return (
    <dl className={styles.indicadores}>
      {itens.map(({ rotulo, valor, detalhe, tom }) => (
        <div key={rotulo} data-tom={tom}><dt>{rotulo}</dt><dd>{valor}</dd>{detalhe && <small>{detalhe}</small>}</div>
      ))}
    </dl>
  )
}

export type Pendencia = { id: number; nome: string; motivo: string; href: string }

/** Clientes que pedem uma ação do Dev, com atalho para as opções de cada um. */
export function PrecisamDeAtencao({ itens, vazio, todos }: { itens: Pendencia[]; vazio: string; todos: string }) {
  return (
    <section className={styles.secao} aria-labelledby="precisam-de-atencao">
      <div className={styles.cabecalhoDaSecao}>
        <h2 id="precisam-de-atencao" className={styles.subtitulo}>Precisam de atenção</h2>
        <Link className={styles.secundario} href={todos}>Ver todos os clientes</Link>
      </div>
      {!itens.length ? <p className={styles.vazio}>{vazio}</p> : (
        <ul className={styles.atencao} role="list">
          {itens.map(({ id, nome, motivo, href }) => (
            <li key={`${id}-${motivo}`}>
              <Link href={href}><strong>{nome}</strong><span>{motivo}</span><span className={styles.seta} aria-hidden="true" /></Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className={styles.secao}><h2 className={styles.subtitulo}>{titulo}</h2>{children}</section>
}
