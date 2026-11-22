export const maximoArquivo = 2 * 1024 * 1024
export const maximoLinhas = 500

export type LinhaDeImportacao = {
  linha: number
  sku: string
  nome: string
  descricao: string
  precoCentavos: number
  estoque: number | undefined
  publicado: boolean | undefined
}

export type ErroDeLinha = { linha: number; mensagem: string }

export type PreviaDaPlanilha = {
  revisao: string | null
  erros: ErroDeLinha[]
  itens: {
    linha: number
    sku: string
    nome: string
    acao: 'criar' | 'atualizar' | 'manter'
    dadosMudam: boolean
    estoqueAnterior: number | null
    estoqueNovo: number
  }[]
}

export class ErroPlanilha extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}
