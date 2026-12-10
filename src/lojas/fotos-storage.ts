import { GetObjectCommand, NoSuchKey, S3Client } from '@aws-sdk/client-s3'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

export const tiposDeFoto = ['image/jpeg', 'image/png', 'image/webp']

/** Bucket do Neon quando as variáveis AWS_* existem (produção); senão as fotos ficam no disco. */
export const bucketDasFotos = process.env.AWS_ENDPOINT_URL_S3 ? 'fotos-produtos' : undefined

export function pastaDasFotos() {
  return resolve(/* turbopackIgnore: true */ process.env.PRODUCT_MEDIA_DIR || '.local/fotos-produtos')
}

let cliente: S3Client | undefined

/** Lê o arquivo de uma foto já validada; `undefined` quando ele não existe. */
export async function lerFoto(nome: string): Promise<Uint8Array | undefined> {
  if (bucketDasFotos) {
    cliente ??= new S3Client({ forcePathStyle: true })
    try {
      const resposta = await cliente.send(new GetObjectCommand({ Bucket: bucketDasFotos, Key: nome }))
      return await resposta.Body?.transformToByteArray()
    } catch (error) {
      if (error instanceof NoSuchKey) return undefined
      throw error
    }
  }
  try {
    return new Uint8Array(await readFile(join(pastaDasFotos(), nome)))
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}
