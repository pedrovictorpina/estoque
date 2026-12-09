import { responderImagemDaLoja } from '@/lojas/imagem-da-loja'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return responderImagemDaLoja((await params).slug, 'imagemDeFundo')
}
