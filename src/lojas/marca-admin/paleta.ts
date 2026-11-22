export type CoresDaLoja = { principal: string; secundaria: string }
import type { FonteDaLoja } from '../fontes'

export const paletas: (CoresDaLoja & { nome: string; descricao: string; fonte: FonteDaLoja })[] = [
  { nome: 'Joalheria', descricao: 'Elegante e atemporal', principal: '#171717', secundaria: '#B8860B', fonte: 'editorial' },
  { nome: 'Verde natural', descricao: 'Orgânico e acolhedor', principal: '#155E53', secundaria: '#A77331', fonte: 'acolhedora' },
  { nome: 'Azul clássico', descricao: 'Sofisticado e discreto', principal: '#233B63', secundaria: '#B4774B', fonte: 'classica' },
  { nome: 'Areia e terracota', descricao: 'Artesanal e caloroso', principal: '#914C38', secundaria: '#D3A86A', fonte: 'acolhedora' },
  { nome: 'Rosa e ameixa', descricao: 'Delicado e marcante', principal: '#793F5E', secundaria: '#C8878F', fonte: 'editorial' },
  { nome: 'Marinho e cobre', descricao: 'Urbano e refinado', principal: '#253B55', secundaria: '#B46D4F', fonte: 'contemporanea' },
  { nome: 'Floresta e sálvia', descricao: 'Fresco e equilibrado', principal: '#315B45', secundaria: '#9FAF80', fonte: 'moderna' },
  { nome: 'Grafite e coral', descricao: 'Atual e vibrante', principal: '#313942', secundaria: '#D96459', fonte: 'moderna' },
  { nome: 'Vinho e champagne', descricao: 'Intenso e elegante', principal: '#683747', secundaria: '#C6A87D', fonte: 'editorial' },
  { nome: 'Oceano e areia', descricao: 'Leve e descontraído', principal: '#1E6975', secundaria: '#D7B57E', fonte: 'contemporanea' },
  { nome: 'Café e creme', descricao: 'Clássico e aconchegante', principal: '#604A3D', secundaria: '#C49B78', fonte: 'classica' },
  { nome: 'Lavanda e oliva', descricao: 'Suave e criativo', principal: '#6C5B7B', secundaria: '#8B9866', fonte: 'acolhedora' },
]

type Amostra = { rgb: [number, number, number]; total: number }

function hex(rgb: number[]) {
  return '#' + rgb.map((canal) => Math.round(canal).toString(16).padStart(2, '0')).join('').toUpperCase()
}

export function extrairCores(pixels: Uint8ClampedArray): CoresDaLoja | null {
  const grupos = new Map<number, Amostra>()
  for (let inicio = 0; inicio < pixels.length; inicio += 4) {
    if (pixels[inicio + 3] < 128) continue
    const [r, g, b] = [pixels[inicio], pixels[inicio + 1], pixels[inicio + 2]]
    const chave = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)
    const grupo = grupos.get(chave) ?? { rgb: [0, 0, 0], total: 0 }
    grupo.rgb[0] += r
    grupo.rgb[1] += g
    grupo.rgb[2] += b
    grupo.total += 1
    grupos.set(chave, grupo)
  }

  const amostras = [...grupos.values()].sort((a, b) => b.total - a.total)
    .map(({ rgb, total }) => rgb.map((canal) => canal / total))
  const semFundoClaro = amostras.filter((rgb) => Math.min(...rgb) < 230)
  const cores = semFundoClaro.length ? semFundoClaro : amostras
  const principal = cores[0]
  if (!principal) return null
  const secundaria = cores.slice(1).find((rgb) => rgb.some((canal, i) => Math.abs(canal - principal[i]) > 52))
  return {
    principal: hex(principal),
    secundaria: secundaria ? hex(secundaria) : Math.max(...principal) > 125 ? '#171717' : '#FFFFFF',
  }
}
