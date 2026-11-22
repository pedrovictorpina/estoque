import { resolve } from 'node:path'

export const tiposDeFoto = ['image/jpeg', 'image/png', 'image/webp']

export function pastaDasFotos() {
  return resolve(/* turbopackIgnore: true */ process.env.PRODUCT_MEDIA_DIR || '.local/fotos-produtos')
}
