// Sem letras e números parecidos (l, 1, O, 0) para o cliente não errar ao digitar.
const caracteres = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#%*?'

/** Senha aleatória forte; serve no navegador e no servidor. */
export function gerarSenha(tamanho = 14) {
  const sorteio = crypto.getRandomValues(new Uint32Array(tamanho))
  return Array.from(sorteio, (n) => caracteres[n % caracteres.length]).join('')
}

export type PrimeiroAcesso = { loja: string; modulo: 'estoque' | 'financeiro'; link: string; email: string; senha: string }

/** Texto pronto para o WhatsApp ou o e-mail do cliente no primeiro acesso. */
export function mensagemDePrimeiroAcesso({ loja, modulo, link, email, senha }: PrimeiroAcesso) {
  const onde = modulo === 'financeiro' ? `seu aplicativo financeiro de ${loja}` : `o painel da loja ${loja}`
  return [
    `Olá! Seu acesso a ${onde} está pronto.`,
    '',
    `Faça seu primeiro acesso: ${link}`,
    `E-mail: ${email}`,
    `Senha inicial: ${senha}`,
    '',
    'Ao entrar, você vai criar uma senha nova, do seu conhecimento. A senha inicial deixa de valer depois disso.',
  ].join('\n')
}
