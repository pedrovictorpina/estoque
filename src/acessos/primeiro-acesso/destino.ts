export const rotaDoPrimeiroAcesso = '/admin/primeiro-acesso'

/** Só volta para telas do painel: evita que o parâmetro leve o cliente para outro site. */
export function destinoSeguro(valor: unknown) {
  return typeof valor === 'string' && /^\/admin(\/|\?|$)/.test(valor) && !valor.startsWith(rotaDoPrimeiroAcesso) ? valor : '/admin'
}
