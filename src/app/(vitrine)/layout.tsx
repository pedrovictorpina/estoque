import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import './vitrine.css'

export const metadata: Metadata = {
  title: { default: 'Lojas | Estoque', template: '%s | Estoque' },
}

export const viewport: Viewport = {
  viewportFit: 'cover',
}

export default function LayoutVitrine({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="corpo-vitrine">{children}</body>
    </html>
  )
}
