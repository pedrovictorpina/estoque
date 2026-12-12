import type { Metadata } from 'next'
import { ImageResponse } from 'next/og'
import type { ReactNode } from 'react'

import { responderImagemDaLoja } from '@/lojas/imagem-da-loja'
import { buscarLojaDaVitrine } from '@/lojas/vitrine'

// PWAs: o financeiro do cliente, o painel do Dev e a vitrine de cada loja. Manifesto e ícones saem daqui, em PNG gerado.
const tamanhos = [180, 192, 512]
const naoEncontrado = () => new Response(null, { status: 404 })

const apps = {
  financeiro: { nome: 'Financeiro', fundo: '#000000', descricao: 'Contas a pagar e a receber' },
  painel: { nome: 'Painel do Estoque', curto: 'Painel', fundo: '#155e53', descricao: 'Clientes, lojas e financeiro' },
} as const
type App = keyof typeof apps
const ehApp = (app: string): app is App => Object.hasOwn(apps, app)

function manifesto(dados: { id: string; nome: string; curto?: string; descricao?: string; inicio: string; escopo: string; cor: string; icones: string }) {
  const icones = [192, 512].flatMap((tamanho) => (['any', 'maskable'] as const).map((purpose) => (
    { src: `${dados.icones}/${tamanho}`, sizes: `${tamanho}x${tamanho}`, type: 'image/png', purpose }
  )))
  return new Response(JSON.stringify({
    id: dados.id, name: dados.nome, short_name: dados.curto ?? dados.nome, description: dados.descricao, lang: 'pt-BR',
    start_url: dados.inicio, scope: dados.escopo, display: 'standalone', orientation: 'any',
    background_color: dados.cor, theme_color: dados.cor, icons: icones,
  }), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' } })
}

/** Quadrado cheio (o sistema arredonda); o desenho fica no miolo, dentro da área segura do ícone "maskable". */
function icone(tamanho: string, fundo: string, desenho: ReactNode) {
  const lado = Number(tamanho)
  if (!tamanhos.includes(lado)) return naoEncontrado()
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: fundo }}>{desenho}</div>,
    { width: lado, height: lado, headers: { 'Cache-Control': 'public, max-age=86400' } },
  )
}

const barras = (lado: number) => (
  <svg width={lado * 0.5} height={lado * 0.5} viewBox="0 0 24 24" fill="#86cfa9">
    <rect x="3" y="13" width="4.5" height="8" rx="1.6" /><rect x="9.75" y="8" width="4.5" height="13" rx="1.6" /><rect x="16.5" y="3" width="4.5" height="18" rx="1.6" />
  </svg>
)
const camadas = (lado: number) => (
  <svg width={lado * 0.52} height={lado * 0.52} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
    <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" /><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
  </svg>
)

export function manifestoDoPainel(app: string, loja: string | null) {
  if (!ehApp(app)) return naoEncontrado()
  const { nome, descricao, ...resto } = apps[app]
  // O financeiro instalado abre na empresa em que foi instalado; o painel, no Início.
  const inicio = app === 'financeiro' && loja && /^\d{1,9}$/.test(loja) ? `/admin/financeiro/lojas/${loja}` : '/admin'
  return manifesto({ id: app === 'financeiro' ? '/admin/financeiro' : '/admin', nome, curto: 'curto' in resto ? resto.curto : undefined, descricao, inicio, escopo: '/admin', cor: resto.fundo, icones: `/api/pwa/${app}` })
}

export function iconeDoPainel(app: string, tamanho: string) {
  if (!ehApp(app)) return naoEncontrado()
  const lado = Number(tamanho)
  return icone(tamanho, apps[app].fundo, app === 'financeiro' ? barras(lado) : camadas(lado))
}

/** Tags do app instalado nas telas do admin: o app do financeiro do cliente ou o painel. */
export function metadadosDoApp(segmentos: string[] = [], favicons: Metadata['icons']): Metadata {
  const [modulo, lista, loja] = segmentos
  const app: App = modulo === 'financeiro' && lista === 'lojas' && loja ? 'financeiro' : 'painel'
  const titulo = app === 'financeiro' ? apps.financeiro.nome : apps.painel.curto
  return {
    manifest: app === 'financeiro' ? `/api/pwa/financeiro?loja=${encodeURIComponent(loja)}` : '/api/pwa/painel',
    appleWebApp: { capable: true, title: titulo, statusBarStyle: 'default' },
    // O Payload manda os favicons como lista; o ícone da tela de início do iPhone vai junto.
    icons: { icon: Array.isArray(favicons) ? favicons : [], apple: `/api/pwa/${app}/180` },
  }
}

export async function manifestoDaLoja(slug: string) {
  const loja = await buscarLojaDaVitrine(slug)
  if (!loja) return naoEncontrado()
  const caminho = `/loja/${encodeURIComponent(loja.slug)}`
  return manifesto({
    id: caminho, nome: loja.nome, descricao: loja.descricao ?? undefined, inicio: caminho, escopo: caminho,
    cor: loja.cor || '#155e53', icones: `/api/pwa/loja/${encodeURIComponent(loja.slug)}`,
  })
}

/** Logotipo da loja (PNG ou JPEG) sobre a cor dela; sem logotipo, a inicial do nome. */
export async function iconeDaLoja(slug: string, tamanho: string) {
  const loja = await buscarLojaDaVitrine(slug)
  if (!loja || !tamanhos.includes(Number(tamanho))) return naoEncontrado()
  const lado = Number(tamanho)
  const logo = loja.logo ? await responderImagemDaLoja(loja.slug, 'logo') : null
  const tipo = logo?.ok ? logo.headers.get('Content-Type') : null
  const desenho = logo && (tipo === 'image/png' || tipo === 'image/jpeg')
    ? <img src={`data:${tipo};base64,${Buffer.from(await logo.arrayBuffer()).toString('base64')}`} width={lado * 0.66} height={lado * 0.66} style={{ borderRadius: lado * 0.12 }} />
    : <span style={{ color: '#ffffff', fontSize: lado * 0.5, fontWeight: 700 }}>{loja.nome.trim().charAt(0).toUpperCase() || 'L'}</span>
  return icone(tamanho, loja.cor || '#155e53', desenho)
}
