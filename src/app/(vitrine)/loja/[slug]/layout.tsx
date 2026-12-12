import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { buscarLojaDaVitrine } from '@/lojas/vitrine'

type Props = { children: ReactNode; params: Promise<{ slug: string }> }

// Cada loja publicada vira um app instalável (o mesmo manifesto que a vitrine Nuxt usa, em src/ui/pwa.tsx).
export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const loja = await buscarLojaDaVitrine((await params).slug)
  if (!loja) return {}
  const caminho = `/api/pwa/loja/${encodeURIComponent(loja.slug)}`
  return { manifest: caminho, icons: { apple: `${caminho}/180` }, appleWebApp: { capable: true, title: loja.nome } }
}

export default function LayoutDaLoja({ children }: Props) {
  return children
}
