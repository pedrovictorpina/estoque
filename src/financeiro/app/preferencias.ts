/** Preferências visuais do app financeiro, guardadas num cookie do aparelho para o servidor já desenhar a tela certa. */
export const cookieDasPreferencias = 'financeiro-preferencias'

export const blocosDoInicio = [
  { id: 'resumo', nome: 'Resumo do mês' },
  { id: 'planejamento', nome: 'Planejamento do Meu Mês' },
  { id: 'fluxo', nome: 'Entradas e saídas' },
  { id: 'saldo', nome: 'Resultado acumulado' },
  { id: 'gastos', nome: 'Para onde vai o dinheiro' },
  { id: 'contas', nome: 'Contas do mês' },
] as const

export const acentos = [
  { id: 'verde', nome: 'Verde' },
  { id: 'azul', nome: 'Azul' },
  { id: 'roxo', nome: 'Roxo' },
  { id: 'laranja', nome: 'Laranja' },
  { id: 'rosa', nome: 'Rosa' },
  { id: 'grafite', nome: 'Grafite' },
] as const

export type BlocoDoInicio = (typeof blocosDoInicio)[number]['id']
export type Acento = (typeof acentos)[number]['id']
export type Preferencias = { visual: 'padrao' | 'ios'; acento: Acento; ocultos: BlocoDoInicio[] }

export const preferenciasPadrao: Preferencias = { visual: 'ios', acento: 'roxo', ocultos: [] }

export function lerPreferencias(texto: string | undefined): Preferencias {
  let bruto: unknown
  try { bruto = JSON.parse(decodeURIComponent(texto ?? '')) } catch { return preferenciasPadrao }
  const dados = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  return {
    visual: dados.visual === 'padrao' ? 'padrao' : preferenciasPadrao.visual,
    acento: acentos.find(({ id }) => id === dados.acento)?.id ?? preferenciasPadrao.acento,
    ocultos: Array.isArray(dados.ocultos) ? blocosDoInicio.map(({ id }) => id).filter((id) => dados.ocultos instanceof Array && dados.ocultos.includes(id)) : [],
  }
}
