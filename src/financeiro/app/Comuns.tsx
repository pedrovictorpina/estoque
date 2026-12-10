import Link from 'next/link'
import type { ReactNode } from 'react'

import { somarMeses } from './dados'
import styles from './aplicativo.module.css'

const fuso = { timeZone: 'America/Sao_Paulo' } as const
export const nomeDoMes = new Intl.DateTimeFormat('pt-BR', { ...fuso, month: 'long', year: 'numeric' })
export const mesCurto = new Intl.DateTimeFormat('pt-BR', { ...fuso, month: 'short' })
export const dataCurta = new Intl.DateTimeFormat('pt-BR', { ...fuso, day: '2-digit', month: '2-digit', year: 'numeric' })
export const meioDoMes = (mes: string) => new Date(`${mes}-15T12:00:00Z`)
export const curtoDoMes = (mes: string) => mesCurto.format(meioDoMes(mes)).replace('.', '')

export const abasDoApp = [
  { id: 'inicio', nome: 'Início' },
  { id: 'assistente', nome: 'Assistente' },
  { id: 'planilha', nome: 'Planilha' },
  { id: 'ajustes', nome: 'Ajustes' },
] as const
export type AbaDoApp = (typeof abasDoApp)[number]['id']

/** Monta o endereço de uma aba do app mantendo só os parâmetros informados. */
export function enderecoDoApp(base: string, parametros: Record<string, string | undefined>) {
  const busca = new URLSearchParams(Object.entries(parametros).filter((par): par is [string, string] => Boolean(par[1])))
  return busca.size ? `${base}?${busca}` : base
}

/** Volta no pé do menu lateral: só o Dev tem (para as opções do cliente). O cliente fica dentro do financeiro. */
export type Retorno = { href: string; texto: string }

const SetaVoltar = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6" /></svg>

/** Topo compacto: título e empresa; no computador a empresa fica só no menu lateral. */
export function Topo({ titulo, empresa, children }: { titulo: string; empresa: string; children?: ReactNode }) {
  return (
    <header className={styles.topo}>
      <div className={styles.tituloDoTopo}>
        <h1>{titulo}</h1>
        <p>{empresa}</p>
      </div>
      {children}
    </header>
  )
}

/** Cápsula ‹ mês › compacta, com atalho para o mês atual quando se está em outro. */
export function NavegacaoDoMes({ mes, atual, link, rotulo }: { mes: string; atual: string; link: (mes: string) => string; rotulo?: string }) {
  return (
    <nav className={styles.meses} aria-label="Mês">
      <div className={styles.capsulaDoMes}>
        <Link href={link(somarMeses(mes, -1))} aria-label="Mês anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6" /></svg></Link>
        <strong aria-live="polite">{rotulo ?? nomeDoMes.format(meioDoMes(mes))}</strong>
        <Link href={link(somarMeses(mes, 1))} aria-label="Próximo mês"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg></Link>
      </div>
      {mes !== atual && <Link className={styles.hoje} href={link(atual)}>Hoje</Link>}
    </nav>
  )
}

const icones: Record<AbaDoApp, ReactNode> = {
  inicio: <path d="M4 19V11M10 19V5M16 19v-6M22 19H2" />,
  assistente: <path d="M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5" />,
  planilha: <path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14" />,
  ajustes: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
}

/** Celular e tablet: barra de abas presa no rodapé, ao alcance do polegar. Computador: menu lateral com a empresa no alto e a volta no pé. */
export function MenuDoApp({ base, atual, mes, empresa, voltar }: {
  base: string
  atual: AbaDoApp
  mes?: string
  empresa: string
  voltar?: Retorno
}) {
  return (
    <nav className={styles.menu} aria-label="Seções do financeiro">
      <div className={styles.identidade}>
        <span className={styles.monograma} aria-hidden="true">{empresa.trim().charAt(0).toUpperCase()}</span>
        <span><strong>{empresa}</strong><small>Financeiro</small></span>
      </div>
      {abasDoApp.map(({ id, nome }) => (
        <Link key={id} href={enderecoDoApp(base, { aba: id === 'inicio' ? undefined : id, mes })} aria-current={id === atual ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{icones[id]}</svg>
          <span>{nome}</span>
        </Link>
      ))}
      {voltar && <Link className={styles.voltarDoMenu} href={voltar.href}><SetaVoltar /><span>{voltar.texto}</span></Link>}
    </nav>
  )
}
