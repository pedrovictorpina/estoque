/** Combinações locais, sem dependência de serviços externos de fontes. */
export const fontesDaLoja = {
  classica: { titulo: 'Georgia, serif', corpo: 'system-ui, sans-serif' },
  moderna: { titulo: 'Arial, Helvetica, sans-serif', corpo: 'Arial, Helvetica, sans-serif' },
  editorial: { titulo: 'Baskerville, "Palatino Linotype", Georgia, serif', corpo: 'Arial, Helvetica, sans-serif' },
  acolhedora: { titulo: '"Trebuchet MS", sans-serif', corpo: '"Trebuchet MS", sans-serif' },
  contemporanea: { titulo: '"Arial Narrow", Arial, sans-serif', corpo: 'system-ui, sans-serif' },
} as const

export type FonteDaLoja = keyof typeof fontesDaLoja

export function obterFontes(fonte?: string | null) {
  return fontesDaLoja[fonte as FonteDaLoja] ?? fontesDaLoja.classica
}
