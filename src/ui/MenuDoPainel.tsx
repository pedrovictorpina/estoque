'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import BuscaRapida from '../clientes/BuscaRapida'
import type { ItemDaBusca } from '../clientes/inicio-dados'
import { LogoDoPainel } from './MarcaDoPainel'
import styles from './menu-do-painel.module.css'

type Item = { href: string; rotulo: string; icone: string; ativo: (caminho: string) => boolean }

const icones = {
  inicio: 'M3 10.5 12 3l9 7.5 M5 9.5V20h5v-6h4v6h5V9.5',
  estoque: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z M3.5 7.5 12 12l8.5-4.5 M12 12v9',
  financeiro: 'M4 20V10 M10 20V4 M16 20v-7 M21 20H3',
  contas: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20 M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M21 20v-1.5a4 4 0 0 0-3-3.87 M16 4.13a3.5 3.5 0 0 1 0 6.75',
  lojas: 'M4 9.5 5.5 4h13L20 9.5 M4 9.5h16v1a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.3 0z M5 12.5V20h14v-7.5 M10 20v-4.5h4V20',
  perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 20.5a7.5 7.5 0 0 1 15 0',
  sair: 'M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15 M10 16.5 14.5 12 10 7.5 M14.5 12H4',
  mais: 'M5 12h.01 M12 12h.01 M19 12h.01',
  lateral: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z M9.5 4v16',
}

const comeca = (prefixo: string) => (caminho: string) => caminho === prefixo || caminho.startsWith(`${prefixo}/`)
const principais: Item[] = [
  { href: '/admin', rotulo: 'Início', icone: icones.inicio, ativo: (caminho) => caminho === '/admin' },
  { href: '/admin/estoque', rotulo: 'Estoque', icone: icones.estoque, ativo: comeca('/admin/estoque') },
  { href: '/admin/financeiro', rotulo: 'Financeiro', icone: icones.financeiro, ativo: comeca('/admin/financeiro') },
]
const cadastros: Item[] = [
  { href: '/admin/collections/users', rotulo: 'Contas', icone: icones.contas, ativo: comeca('/admin/collections/users') },
  { href: '/admin/collections/tenants', rotulo: 'Lojas', icone: icones.lojas, ativo: comeca('/admin/collections/tenants') },
]
const conta: Item[] = [
  { href: '/admin/account', rotulo: 'Perfil Dev', icone: icones.perfil, ativo: comeca('/admin/account') },
  { href: '/admin/logout', rotulo: 'Sair', icone: icones.sair, ativo: () => false },
]

const Icone = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>

const avisoDeAprovacao = (n: number) => `${n} ${n === 1 ? 'cadastro aguardando' : 'cadastros aguardando'} aprovação`

function Links({ itens, caminho, recolhido = false, aprovacoes = 0 }: { itens: Item[]; caminho: string; recolhido?: boolean; aprovacoes?: number }) {
  return itens.map(({ href, rotulo, icone, ativo }) => {
    // Cadastros do convite aguardando aprovação: número no Início, que lista cada um em "Precisam de atenção".
    const selo = href === '/admin' ? aprovacoes : 0
    return (
      <li key={href}>
        <Link href={href} className={styles.item} aria-current={ativo(caminho) ? 'page' : undefined}
          aria-label={selo ? `${rotulo}, ${avisoDeAprovacao(selo)}` : undefined}
          title={recolhido ? (selo ? `${rotulo} · ${avisoDeAprovacao(selo)}` : rotulo) : undefined}
          onClick={href === '/admin/logout' ? () => delete document.documentElement.dataset.menuDev : undefined}>
          <Icone d={icone} /><span>{rotulo}</span>
          {selo > 0 && <b className={styles.selo} aria-hidden="true">{selo > 9 ? '9+' : selo}</b>}
        </Link>
      </li>
    )
  })
}

/** Menu lateral de vidro no computador; no celular vira a barra de abas do rodapé, com o restante em "Mais". */
export default function MenuDoPainel({ busca, recolhidoInicial = false, aprovacoes = 0 }: { busca: ItemDaBusca[]; recolhidoInicial?: boolean; aprovacoes?: number }) {
  const caminho = usePathname()
  const [recolhido, setRecolhido] = useState(recolhidoInicial)
  // Marca o html para o skeleton de carregamento (loading.tsx) desenhar o menu, aberto ou recolhido, enquanto a próxima página chega.
  useEffect(() => { document.documentElement.dataset.menuDev = '' }, [])
  useEffect(() => { document.documentElement.toggleAttribute('data-menu-recolhido', recolhido) }, [recolhido])

  function alternar() {
    const novo = !recolhido
    setRecolhido(novo)
    // Cookie (e não localStorage) para o servidor já desenhar o menu do jeito escolhido, sem piscar.
    document.cookie = `menu-recolhido=${novo ? 1 : 0}; path=/; max-age=31536000; samesite=lax`
  }
  const naMais = [...cadastros, ...conta].some(({ ativo }) => ativo(caminho))

  return (
    <nav className={`${styles.menu} menu-do-painel`} aria-label="Menu do painel" data-recolhido={recolhido || undefined}>
      <div className={styles.marca}>
        <LogoDoPainel />
        <button type="button" className={styles.recolher} onClick={alternar} aria-expanded={!recolhido}
          aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'} title={recolhido ? 'Expandir menu' : 'Recolher menu'}>
          <Icone d={icones.lateral} />
        </button>
      </div>
      <ul className={styles.lista} role="list">
        <Links itens={principais.slice(0, 1)} caminho={caminho} recolhido={recolhido} aprovacoes={aprovacoes} />
        <li className={styles.busca}><BuscaRapida itens={busca} classeDoGatilho={styles.item} /></li>
        <Links itens={principais.slice(1)} caminho={caminho} recolhido={recolhido} />
        <li className={styles.maisNoCelular}>
          <button type="button" className={styles.item} popoverTarget="menu-mais" aria-current={naMais ? 'page' : undefined}>
            <Icone d={icones.mais} /><span>Mais</span>
          </button>
        </li>
      </ul>
      <div className={styles.secao}>
        <h2>Cadastros</h2>
        <ul className={styles.lista} role="list"><Links itens={cadastros} caminho={caminho} recolhido={recolhido} /></ul>
      </div>
      <ul className={`${styles.lista} ${styles.rodape}`} role="list"><Links itens={conta} caminho={caminho} recolhido={recolhido} /></ul>

      <div id="menu-mais" popover="auto" className={styles.folha}
        onClick={(evento) => { if ((evento.target as Element).closest('a')) evento.currentTarget.hidePopover() }}>
        <ul className={styles.lista} role="list"><Links itens={[...cadastros, ...conta]} caminho={caminho} /></ul>
      </div>
    </nav>
  )
}
