import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { ErroPainelEstoque, obterRelatorio } from '@/estoque/painel/dados'
import { renderizarRelatorioPng } from '@/estoque/painel/png'

export async function GET(request: Request) {
  try {
    const payload = await getPayload({ config })
    const headers = new Headers(request.headers)
    headers.set('DisableAutologin', 'true')
    const req = await createLocalReq({ req: { headers, method: request.method } }, payload)
    const { user } = await payload.auth({ headers, req })
    if (!user) throw new ErroPainelEstoque(401, 'Entre no painel para consultar o estoque.')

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
    const tratado = erro instanceof ErroPainelEstoque
    return Response.json({ message: tratado ? erro.message : 'Não foi possível gerar o relatório.' }, {
      status: tratado ? erro.status : 500, headers: { 'Cache-Control': 'no-store' },
    })
  }
}
