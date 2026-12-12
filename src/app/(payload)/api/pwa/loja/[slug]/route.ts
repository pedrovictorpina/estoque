import { manifestoDaLoja } from '@/ui/pwa'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return manifestoDaLoja((await params).slug)
}
