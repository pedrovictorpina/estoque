/** Erro com status e mensagem que pode ir para o usuário. Sem dependências: também é importado por código do navegador. */
export class ErroHttp extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export function resposta(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** ErroHttp devolve a própria mensagem; o resto fica no log e o usuário recebe só `mensagem`, com 500. */
export function responderFalha(erro: unknown, rota: string, mensagem = 'Não foi possível concluir a operação. Tente novamente.') {
  if (erro instanceof ErroHttp) return resposta({ message: erro.message }, erro.status)
  console.error(`[${rota}]`, erro)
  return resposta({ message: mensagem }, 500)
}
