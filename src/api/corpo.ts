import { ErroHttp } from './erros'

/** Lê o corpo JSON em stream e para assim que passar de `maxBytes`, sem guardar o resto na memória. Erros saem como ErroHttp (415, 413, 400). */
export async function lerJsonComLimite(request: Request, maxBytes: number): Promise<unknown> {
  const tipo = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (tipo !== 'application/json' || !request.body) throw new ErroHttp(415, 'Envie os dados em JSON.')
  // Corpo declarado grande demais nem começa a ser lido.
  if (Number(request.headers.get('content-length')) > maxBytes) throw new ErroHttp(413, 'O pedido passou do tamanho permitido.')

  const leitor = request.body.getReader()
  const partes: Uint8Array[] = []
  let bytes = 0
  while (true) {
    const { value, done } = await leitor.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > maxBytes) {
      await leitor.cancel()
      throw new ErroHttp(413, 'O pedido passou do tamanho permitido.')
    }
    partes.push(value)
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'))
  } catch {
    throw new ErroHttp(400, 'Envie os dados no formato esperado.')
  }
}
