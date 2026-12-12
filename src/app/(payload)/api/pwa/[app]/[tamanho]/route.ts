import { iconeDoPainel } from '@/ui/pwa'

export async function GET(_request: Request, { params }: { params: Promise<{ app: string; tamanho: string }> }) {
  const { app, tamanho } = await params
  return iconeDoPainel(app, tamanho)
}
