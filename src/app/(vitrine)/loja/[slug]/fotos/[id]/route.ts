import config from '@payload-config'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { getPayload } from 'payload'

import { pastaDasFotos, tiposDeFoto } from '@/lojas/fotos-storage'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params
  const fotoId = Number(id)
  const naoEncontrada = () => new Response(null, { status: 404 })
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(fotoId) || fotoId < 1) return naoEncontrada()

  const payload = await getPayload({ config })
  const { docs: [loja] } = await payload.find({
    collection: 'tenants', depth: 0, limit: 1, overrideAccess: true, select: {},
    where: { slug: { equals: slug }, vitrineAtiva: { equals: true } },
  })
  if (!loja) return naoEncontrada()

  const { totalDocs } = await payload.count({
    collection: 'products', overrideAccess: true,
    where: { tenant: { equals: loja.id }, publicado: { equals: true }, fotos: { equals: fotoId } },
  })
  if (!totalDocs) return naoEncontrada()

  const { docs: [foto] } = await payload.find({
    collection: 'fotos-produtos', depth: 0, limit: 1, overrideAccess: true,
    select: { filename: true, mimeType: true }, where: { id: { equals: fotoId }, tenant: { equals: loja.id } },
  })
  if (!foto?.filename || basename(foto.filename) !== foto.filename || !foto.mimeType || !tiposDeFoto.includes(foto.mimeType)) {
    return naoEncontrada()
  }

  try {
    const imagem = await readFile(join(pastaDasFotos(), foto.filename))
    return new Response(new Uint8Array(imagem), {
      headers: { 'Content-Type': foto.mimeType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return naoEncontrada()
    throw error
  }
}
