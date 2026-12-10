import config from '@payload-config'
import { basename } from 'node:path'
import { getPayload } from 'payload'

import { lerFoto, tiposDeFoto } from '@/lojas/fotos-storage'

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params
  const fotoId = Number(id)
  const naoEncontrada = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(fotoId) || fotoId < 1) return naoEncontrada()

  const payload = await getPayload({ config })
  const { docs: [loja] } = await payload.find({
    collection: 'tenants', depth: 0, limit: 1, overrideAccess: true, select: {},
    where: { slug: { equals: slug }, vitrineAtiva: { equals: true }, usaLoja: { not_equals: false } },
  })
  if (!loja) return naoEncontrada()

  const { totalDocs } = await payload.count({
    collection: 'products', overrideAccess: true,
    where: { tenant: { equals: loja.id }, publicado: { equals: true }, fotos: { equals: fotoId } },
  })
  if (!totalDocs) return naoEncontrada()

  const { docs: [foto] } = await payload.find({
    collection: 'fotos-produtos', depth: 0, limit: 1, overrideAccess: true,
    select: { filename: true, mimeType: true, sizes: { card: { filename: true } } }, where: { id: { equals: fotoId }, tenant: { equals: loja.id } },
  })
  if (!foto?.filename || basename(foto.filename) !== foto.filename || !foto.mimeType || !tiposDeFoto.includes(foto.mimeType)) {
    return naoEncontrada()
  }

  // O cartão é webp, como o original; fotos enviadas antes do tamanho existir caem no original.
  const cartao = new URL(request.url).searchParams.get('tamanho') === 'card' ? foto.sizes?.card?.filename : undefined
  const arquivo = cartao && basename(cartao) === cartao ? cartao : foto.filename
  const imagem = await lerFoto(arquivo)
  if (!imagem) return naoEncontrada()
  return new Response(new Uint8Array(imagem), {
    headers: {
      'Content-Type': foto.mimeType,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
