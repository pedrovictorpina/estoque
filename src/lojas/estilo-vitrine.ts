export const estilosDeVitrine = [
  { value: 'editorial', label: 'Editorial · fotos maiores e capa em destaque' },
  { value: 'grade', label: 'Grade · mais produtos lado a lado' },
  { value: 'lista', label: 'Lista · fotos e informações lado a lado' },
] as const

export function estiloDaVitrine(valor: unknown) {
  return estilosDeVitrine.find(({ value }) => value === valor)?.value ?? 'editorial'
}
