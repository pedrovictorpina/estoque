export type Quadrado = { x: number; y: number; lado: number }

export function limitarRecorte(largura: number, altura: number, { x, y, lado }: Quadrado): Quadrado {
  const tamanho = Math.max(1, Math.min(largura, altura, Math.round(lado)))
  return {
    lado: tamanho,
    x: Math.max(0, Math.min(largura - tamanho, Math.round(x))),
    y: Math.max(0, Math.min(altura - tamanho, Math.round(y))),
  }
}
