import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import '@/ui/interface.css'
import '@/ui/ios-escuro.css'
import './vitrine.css'

export const metadata: Metadata = {
  title: { default: 'Lojas | Estoque', template: '%s | Estoque' },
}

export const viewport: Viewport = {
  viewportFit: 'cover',
  // Telas de aplicativo: sem pinça nem zoom automático ao tocar num campo, que desalinhavam o menu e a navegação.
  maximumScale: 1,
  userScalable: false,
}

export default function LayoutVitrine({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="corpo-vitrine">{children}</body>
    </html>
  )
}
