import { resposta, responderFalha } from '@/api/erros'
import { buscarProdutoPublico } from '@/lojas/vitrine'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const { slug, id } = await params
    const resultado = await buscarProdutoPublico(slug, id)
    return resultado ? resposta(resultado) : resposta({ message: 'Produto indisponível.' }, 404)
  } catch (erro) {
    return responderFalha(erro, 'vitrine/produto')
  }
}
