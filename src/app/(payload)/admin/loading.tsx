'use client'

import { usePathname } from 'next/navigation'

import Esqueleto, { EsqueletoDoMenu, type TipoDeEsqueleto } from '@/ui/Esqueleto'
import styles from '@/ui/esqueleto.module.css'

/** Formato do skeleton pela rota, para a página carregada ocupar o mesmo lugar. */
function formatoDaRota(caminho: string): [TipoDeEsqueleto, string] {
  if (caminho === '/admin') return ['inicio', 'Carregando o início…']
  if (/^\/admin\/financeiro\/lojas\//.test(caminho)) return ['app', 'Carregando o financeiro…']
  if (/^\/admin\/(estoque|financeiro)\/?$/.test(caminho)) return ['modulo', 'Carregando o módulo…']
  if (/^\/admin\/(estoque|financeiro)\/clientes\//.test(caminho)) return ['modulo', 'Carregando o cliente…']
  if (/^\/admin\/collections\/[^/]+\/?$/.test(caminho)) return ['lista', 'Carregando a lista…']
  return ['lista', 'Carregando…']
}

export default function CarregandoPainel() {
  const [tipo, mensagem] = formatoDaRota(usePathname())
  return (
    <div className={`${styles.painel} fundo-ambiente`}>
      <EsqueletoDoMenu />
      <main className={styles.pagina}><Esqueleto tipo={tipo} mensagem={mensagem} /></main>
    </div>
  )
}
