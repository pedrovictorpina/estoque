/** Versão do build no ar; o AvisoDeAtualizacao das páginas abertas compara com a sua. */
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json({ versao: process.env.NEXT_PUBLIC_VERSAO }, { headers: { 'Cache-Control': 'no-store' } })
}
