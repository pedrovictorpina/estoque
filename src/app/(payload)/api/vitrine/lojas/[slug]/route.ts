import { resposta, responderFalha } from '@/api/erros'
import { buscarVitrine } from '@/lojas/vitrine'

export const dynamic = 'force-dynamic'

/** Catálogo de uma loja publicada; os filtros são validados em `buscarVitrine`. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params
    const busca = new URL(req.url).searchParams
    const numero = (nome: string, padrao: number) => (/^\d+$/.test(busca.get(nome) ?? '') ? Number(busca.get(nome)) : padrao)
    const vitrine = await buscarVitrine(slug, numero('pagina', 1), numero('itens', 10), {
      busca: busca.get('busca') ?? '', categoria: busca.get('categoria') ?? '', ordem: busca.get('ordem') ?? '',
    })
    return vitrine ? resposta(vitrine) : resposta({ message: 'Loja indisponível.' }, 404)
  } catch (erro) {
    return responderFalha(erro, 'vitrine/loja')
  }
}
