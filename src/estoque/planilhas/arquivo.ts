import { inflateRawSync } from 'node:zlib'

import { ErroPlanilha, maximoArquivo } from './contrato'

const limiteInterno = 12 * 1024 * 1024

export async function lerFormulario(request: Request) {
  const tipo = request.headers.get('content-type')
  if (!tipo?.startsWith('multipart/form-data;') || !request.body) {
    throw new ErroPlanilha(400, 'Envie a planilha no formulário de importação.')
  }

  const leitor = request.body.getReader()
  const blocos: Uint8Array[] = []
  let tamanho = 0
  while (true) {
    const bloco = await leitor.read()
    if (bloco.done) break
    tamanho += bloco.value.byteLength
    if (tamanho > maximoArquivo + 16 * 1024) {
      await leitor.cancel()
      throw new ErroPlanilha(413, 'A planilha pode ter até 2 MB.')
    }
    blocos.push(bloco.value)
  }

  const bytes = new Uint8Array(Buffer.concat(blocos))
  try {
    return await new Response(bytes, { headers: { 'Content-Type': tipo } }).formData()
  } catch {
    throw new ErroPlanilha(400, 'O arquivo recebido não é válido.')
  }
}

export function validarArquivoExcel(bytes: Buffer) {
  if (bytes.length > maximoArquivo) throw new ErroPlanilha(413, 'A planilha pode ter até 2 MB.')

  const invalido = () => new ErroPlanilha(400, 'O arquivo .xlsx está inválido ou excede os limites de importação.')
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) throw invalido()

  try {
    let fim = bytes.length - 22
    const inicioDaBusca = Math.max(0, fim - 65535)
    while (fim >= inicioDaBusca && (bytes.readUInt32LE(fim) !== 0x06054b50 ||
      fim + 22 + bytes.readUInt16LE(fim + 20) !== bytes.length)) fim--
    if (fim < inicioDaBusca) throw invalido()

    const quantidade = bytes.readUInt16LE(fim + 10)
    const tamanhoDoDiretorio = bytes.readUInt32LE(fim + 12)
    const diretorio = bytes.readUInt32LE(fim + 16)
    if (bytes.readUInt32LE(fim + 4) !== 0 || quantidade !== bytes.readUInt16LE(fim + 8) ||
      quantidade < 1 || quantidade > 128 || diretorio + tamanhoDoDiretorio !== fim) throw invalido()

    let posicao = diretorio
    let total = 0
    const nomes = new Set<string>()
    for (let indice = 0; indice < quantidade; indice++) {
      if (posicao + 46 > fim || bytes.readUInt32LE(posicao) !== 0x02014b50) throw invalido()
      const flags = bytes.readUInt16LE(posicao + 8)
      const metodo = bytes.readUInt16LE(posicao + 10)
      const tamanhoCompactado = bytes.readUInt32LE(posicao + 20)
      const tamanhoOriginal = bytes.readUInt32LE(posicao + 24)
      const tamanhoNome = bytes.readUInt16LE(posicao + 28)
      const extra = bytes.readUInt16LE(posicao + 30)
      const comentario = bytes.readUInt16LE(posicao + 32)
      const local = bytes.readUInt32LE(posicao + 42)
      const nome = bytes.toString('utf8', posicao + 46, posicao + 46 + tamanhoNome)
      posicao += 46 + tamanhoNome + extra + comentario

      total += tamanhoOriginal
      if (posicao > fim || !nome || nomes.has(nome) || nome.includes('\\') || nome.startsWith('/') ||
        nome.split('/').includes('..') || (flags & 1) || (metodo !== 0 && metodo !== 8) ||
        total > limiteInterno || local + 30 > diretorio || bytes.readUInt32LE(local) !== 0x04034b50 ||
        bytes.readUInt16LE(local + 6) !== flags || bytes.readUInt16LE(local + 8) !== metodo) throw invalido()

      const nomeLocal = bytes.readUInt16LE(local + 26)
      const inicio = local + 30 + nomeLocal + bytes.readUInt16LE(local + 28)
      const tamanhoLocal = bytes.readUInt32LE(local + 18)
      const originalLocal = bytes.readUInt32LE(local + 22)
      if (nomeLocal !== tamanhoNome || inicio + tamanhoCompactado > diretorio ||
        (tamanhoLocal !== tamanhoCompactado && !(flags & 8 && tamanhoLocal === 0)) ||
        (originalLocal !== tamanhoOriginal && !(flags & 8 && originalLocal === 0)) ||
        bytes.toString('utf8', local + 30, local + 30 + nomeLocal) !== nome) throw invalido()

      const compactado = bytes.subarray(inicio, inicio + tamanhoCompactado)
      const conteudo = metodo === 0 ? compactado : inflateRawSync(compactado, { maxOutputLength: Math.max(1, tamanhoOriginal) })
      if (conteudo.length !== tamanhoOriginal || /(?:vbaProject\.bin|^xl\/embeddings\/)/i.test(nome) ||
        (/\.(?:xml|rels)$/i.test(nome) && /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(conteudo.toString('utf8')))) throw invalido()

      nomes.add(nome)
    }

    if (posicao !== fim || !nomes.has('[Content_Types].xml') || !nomes.has('xl/workbook.xml')) throw invalido()
  } catch {
    throw invalido()
  }
}
