import { iconeDaLoja } from '@/ui/pwa'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; tamanho: string }> }) {
  const { slug, tamanho } = await params
  return iconeDaLoja(slug, tamanho)
}
