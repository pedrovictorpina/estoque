export const tiposDeLogotipo = ['image/jpeg', 'image/png', 'image/webp']

export function idDoLogotipo(value: unknown) {
  const id = value && typeof value === 'object' && 'id' in value ? value.id : value
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : null
}

export async function carregarLogotipo(id: number, signal?: AbortSignal) {
  const opcoes: RequestInit = { credentials: 'same-origin', redirect: 'error', signal }
  const resposta = await fetch(`/api/fotos-produtos/${id}?depth=0`, opcoes)
  if (!resposta.ok) throw new Error('Não foi possível encontrar o logotipo.')
  const { filename } = await resposta.json()
  if (typeof filename !== 'string' || ['.', '..'].includes(filename) || /[\\/]/.test(filename)) {
    throw new Error('O arquivo do logotipo é inválido.')
  }
  const imagem = await fetch(`/api/fotos-produtos/file/${encodeURIComponent(filename)}`, opcoes)
  if (!imagem.ok) throw new Error('Não foi possível abrir o logotipo.')
  const arquivo = await imagem.blob()
  if (!tiposDeLogotipo.includes(arquivo.type)) throw new Error('O arquivo do logotipo é inválido.')
  return arquivo
}
