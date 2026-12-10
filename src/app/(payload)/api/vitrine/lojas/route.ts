import { responderFalha } from '@/api/erros'
import { listarLojasPublicadas } from '@/lojas/vitrine'

// Dados públicos da vitrine para o app Nuxt (web/): só lojas publicadas e campos públicos.
const cachePublico = { 'Cache-Control': 'public, max-age=60' }

export async function GET() {
  try {
    return Response.json({ lojas: await listarLojasPublicadas() }, { headers: cachePublico })
  } catch (erro) {
    return responderFalha(erro, 'vitrine/lojas')
  }
}
