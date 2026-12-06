import type { FonteDaLoja } from './fontes'

export const modelosDaVitrine = [
  { value: 'ios27', label: 'iOS 27 · vidro e cantos suaves' },
  { value: 'atelier', label: 'Ateliê · cerâmica e terracota', cor: '#A65238', secundaria: '#E3B578', fonte: 'acolhedora' },
  { value: 'botanica', label: 'Botânica · verde e sálvia', cor: '#356447', secundaria: '#A7BD79', fonte: 'contemporanea' },
  { value: 'oceano', label: 'Oceano · azul profundo e água', cor: '#176784', secundaria: '#58C4CA', fonte: 'moderna' },
  { value: 'aurora', label: 'Aurora · violeta e rosa', cor: '#6741AE', secundaria: '#EA85BA', fonte: 'moderna' },
  { value: 'cafe', label: 'Café · marrom e creme', cor: '#6F4834', secundaria: '#CEAB81', fonte: 'classica' },
  { value: 'galeria', label: 'Galeria · preto e branco', cor: '#2B2D36', secundaria: '#B8BAC3', fonte: 'editorial' },
  { value: 'joia', label: 'Joia · ameixa e dourado', cor: '#50334D', secundaria: '#BA914B', fonte: 'editorial' },
  { value: 'citrus', label: 'Cítrus · laranja e lima', cor: '#C15A24', secundaria: '#A5C645', fonte: 'acolhedora' },
  { value: 'urbano', label: 'Urbano · grafite e coral', cor: '#3C485B', secundaria: '#FA795F', fonte: 'moderna' },
] as const satisfies readonly { value: string; label: string; cor?: string; secundaria?: string; fonte?: FonteDaLoja }[]

export function modeloDaVitrine(valor: unknown) {
  return modelosDaVitrine.find((modelo) => modelo.value === valor) ?? modelosDaVitrine[0]
}

export function identidadeDaVitrine(valor: unknown, personalizar: unknown, cor?: string | null, secundaria?: string | null, fonte?: string | null) {
  const modelo = modeloDaVitrine(valor)
  return 'cor' in modelo && personalizar !== true
    ? { modelo: modelo.value, cor: modelo.cor, secundaria: modelo.secundaria, fonte: modelo.fonte }
    : { modelo: modelo.value, cor, secundaria, fonte }
}
