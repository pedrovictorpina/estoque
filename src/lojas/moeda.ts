const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarPreco(centavos: number) {
  return real.format(`${centavos}e-2` as `${number}`)
}

export function centavosDosDigitos(digitos: string) {
  if (!digitos) return null
  const valor = Number(digitos)
  return Number.isSafeInteger(valor) ? valor : null
}

export function centavosDoPrecoColado(texto: string) {
  const valor = texto.trim().replace(/^R\$\s*/i, '')
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(valor)) return null
  const [inteiro, fracao = ''] = valor.split(',')
  return centavosDosDigitos(`${inteiro.replaceAll('.', '')}${fracao.padEnd(2, '0')}`)
}
