import { manifestoDoPainel } from '@/ui/pwa'

export async function GET(request: Request, { params }: { params: Promise<{ app: string }> }) {
  return manifestoDoPainel((await params).app, new URL(request.url).searchParams.get('loja'))
}
