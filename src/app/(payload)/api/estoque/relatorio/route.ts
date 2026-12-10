import { responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'
import { obterRelatorio } from '@/estoque/painel/dados'
import { renderizarRelatorioPng } from '@/estoque/painel/png'

export async function GET(request: Request) {
  try {
    const { payload, user } = await contextoDaRota(request, { exigeLogin: 'Entre no painel para consultar o estoque.' })

    const parametros = new URL(request.url).searchParams
    const relatorio = await obterRelatorio(payload, user, {
      loja: parametros.get('loja') ?? 'todas',
      inicio: parametros.get('inicio') ?? '',
      fim: parametros.get('fim') ?? '',
    })
    const png = await renderizarRelatorioPng(payload, user, relatorio)
    return new Response(new Uint8Array(png), {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="relatorio-estoque-${relatorio.inicio}.png"`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (erro) {
    return responderFalha(erro, 'api/estoque/relatorio', 'Não foi possível gerar o relatório.')
  }
}
