import config from '@payload-config'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { getPayload } from 'payload'

import { pastaDasFotos, tiposDeFoto } from './fotos-storage'

/** Serve o logotipo (sempre quadrado) ou a imagem de fundo de uma loja com vitrine ativa. */
export async function responderImagemDaLoja(slug: string, campo: 'logo' | 'imagemDeFundo') {
  const naoEncontrado = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  const payload = await getPayload({ config })
  const { docs: [loja] } = await payload.find({
    collection: 'tenants', depth: 0, limit: 1, overrideAccess: true,
    select: { [campo]: true }, where: { slug: { equals: slug }, vitrineAtiva: { equals: true } },
  })
  const fotoId = loja?.[campo]
  if (typeof fotoId !== 'number') return naoEncontrado()

  const { docs: [foto] } = await payload.find({
    collection: 'fotos-produtos', depth: 0, limit: 1, overrideAccess: true,
    select: { filename: true, mimeType: true, width: true, height: true },
    where: { id: { equals: fotoId }, tenant: { equals: loja.id } },
  })
  if (!foto?.filename || ['.', '..'].includes(foto.filename) || basename(foto.filename) !== foto.filename ||
      !foto.mimeType || !tiposDeFoto.includes(foto.mimeType) || !foto.width || foto.width < 1 ||
      (campo === 'logo' && foto.width !== foto.height)) {
    return naoEncontrado()
  }

  try {
    const imagem = await readFile(join(pastaDasFotos(), foto.filename))
    return new Response(new Uint8Array(imagem), {
      headers: { 'Cache-Control': 'no-store', 'Content-Type': foto.mimeType, 'X-Content-Type-Options': 'nosniff' },
    })
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return naoEncontrado()
    throw error
  }
}
