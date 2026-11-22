import * as XLSX from 'xlsx'

import { centavosDoPrecoColado, formatarPreco } from '@/lojas/moeda'
import { normalizarSku, skuValido } from '@/estoque/movimentacoes'

import { validarArquivoExcel } from './arquivo'
import { ErroPlanilha, maximoLinhas, type ErroDeLinha, type LinhaDeImportacao } from './contrato'

const colunas = ['Código (SKU)', 'Nome', 'Descrição', 'Preço', 'Estoque', 'Publicado']
const formatoReal = '"R$" #,##0.00'

function texto(valor: unknown) {
  return typeof valor === 'string' ? valor.trim() : ''
}

function centavos(valor: unknown) {
  if (typeof valor !== 'number') return centavosDoPrecoColado(texto(valor))

  const arredondado = Math.round(valor * 100)
  return valor >= 0 && Number.isSafeInteger(arredondado) && arredondado / 100 === valor ? arredondado : null
}

function unidades(valor: unknown) {
  if (valor == null || typeof valor === 'string' && !texto(valor)) return undefined
  const numero = typeof valor === 'number' ? valor : /^\d+$/.test(texto(valor)) ? Number(valor) : NaN
  return Number.isSafeInteger(numero) && numero >= 0 ? numero : null
}

function publicacao(valor: unknown) {
  if (valor == null || typeof valor === 'string' && !texto(valor)) return undefined
  if (typeof valor === 'boolean') return valor
  const opcao = texto(valor).toLocaleLowerCase('pt-BR')
  if (opcao === 'sim') return true
  return ['não', 'nao'].includes(opcao) ? false : null
}

function codigo(celula: XLSX.CellObject | undefined) {
  if (typeof celula?.v === 'number') {
    const exibido = celula.w ?? ''
    return /^0\d+$/.test(exibido) && Number.isSafeInteger(celula.v) && Number(exibido) === celula.v
      ? normalizarSku(exibido)
      : ''
  }
  return normalizarSku(texto(celula?.v))
}

export function lerLinhas(bytes: Buffer) {
  validarArquivoExcel(bytes)
  let livro: XLSX.WorkBook
  try {
    livro = XLSX.read(bytes, { type: 'buffer', cellFormula: true, cellText: true, sheetRows: maximoLinhas + 2 })
  } catch {
    throw new ErroPlanilha(400, 'Não foi possível ler a planilha. Baixe o modelo e tente novamente.')
  }

  const folha = livro.Sheets.Produtos ?? livro.Sheets[livro.SheetNames[0]]
  if (!folha?.['!ref']) throw new ErroPlanilha(400, 'A planilha não contém uma tabela de produtos.')
  const intervalo = XLSX.utils.decode_range(folha['!fullref'] ?? folha['!ref'])
  if (intervalo.e.r > maximoLinhas || intervalo.e.c > 30) {
    throw new ErroPlanilha(400, `Use o modelo com até ${maximoLinhas} linhas de produtos.`)
  }

  const celula = (r: number, c: number): XLSX.CellObject | undefined => folha[XLSX.utils.encode_cell({ r, c })]
  if (Array.from({ length: intervalo.e.c + 1 }, (_, c) => celula(0, c)).some((c) => c?.f || c?.F)) {
    throw new ErroPlanilha(400, 'Use títulos de coluna sem fórmulas.')
  }
  const cabecalho = Array.from({ length: intervalo.e.c + 1 }, (_, c) => texto(celula(0, c)?.v))
  const posicoes = colunas.map((coluna) => cabecalho.indexOf(coluna))
  if (posicoes.some((posicao) => posicao < 0) || cabecalho.filter(Boolean).length !== colunas.length) {
    throw new ErroPlanilha(400, 'Use os títulos das colunas do modelo que você baixou.')
  }

  const linhas: LinhaDeImportacao[] = []
  const erros: ErroDeLinha[] = []
  const codigos = new Set<string>()
  for (let r = 1; r <= intervalo.e.r; r++) {
    const entradas = posicoes.map((c) => celula(r, c))
    const [, nomeBruto, descricaoBruta, precoBruto, estoqueBruto, publicadoBruto] = entradas.map((c) => c?.v)
    if (entradas.some((c) => c?.f || c?.F || c?.t === 'e')) {
      erros.push({ linha: r + 1, mensagem: 'Copie e cole os valores no lugar de fórmulas ou erros do Excel.' })
      continue
    }
    if (entradas.every((c) => c?.v == null || typeof c.v === 'string' && !texto(c.v))) continue

    const candidatoSku = codigo(entradas[0])
    const sku = skuValido(candidatoSku) ? candidatoSku : ''
    const nome = texto(nomeBruto)
    const descricao = texto(descricaoBruta)
    const precoCentavos = centavos(precoBruto)
    const estoque = unidades(estoqueBruto)
    const publicado = publicacao(publicadoBruto)
    const linha = r + 1

    if (!sku) erros.push({ linha, mensagem: 'Informe um código válido na coluna Código (SKU), formatada como texto.' })
    else if (codigos.has(sku)) erros.push({ linha, mensagem: `O código ${sku} aparece mais de uma vez na planilha.` })
    else codigos.add(sku)
    if (!nome || nome.length > 120) erros.push({ linha, mensagem: 'Informe um nome de até 120 caracteres.' })
    if (descricao.length > 1000 || descricaoBruta != null && typeof descricaoBruta !== 'string') erros.push({ linha, mensagem: 'Informe uma descrição de até 1.000 caracteres.' })
    if (precoCentavos === null) erros.push({ linha, mensagem: 'Informe um preço em reais, com até duas casas decimais.' })
    if (estoque === null) erros.push({ linha, mensagem: 'Informe um estoque em unidades inteiras, maior ou igual a zero.' })
    if (publicado === null) erros.push({ linha, mensagem: 'Na coluna Publicado, use Sim ou Não.' })
    if (sku && nome && precoCentavos !== null && estoque !== null && publicado !== null) {
      linhas.push({ linha, sku, nome, descricao, precoCentavos, estoque, publicado })
    }
  }

  if (!linhas.length && !erros.length) erros.push({ linha: 2, mensagem: 'Preencha pelo menos uma linha de produto.' })
  return { linhas, erros }
}

type Catalogo = { sku?: string | null; nome: string; descricao?: string | null; precoCentavos: number; estoque: number; publicado?: boolean | null }

function folhaCatalogo(produtos: Catalogo[]) {
  const folha = XLSX.utils.aoa_to_sheet([colunas, ...produtos.map((produto) => [
    produto.sku ?? '', produto.nome, produto.descricao ?? '',
    produto.precoCentavos <= 999999999999999 ? produto.precoCentavos / 100 : formatarPreco(produto.precoCentavos),
    produto.estoque, produto.publicado ? 'Sim' : 'Não',
  ])])
  folha['!cols'] = [22, 32, 50, 16, 12, 14].map((wch) => ({ wch }))
  if (!produtos.length) {
    for (let r = 1; r <= maximoLinhas; r++) {
      folha[XLSX.utils.encode_cell({ r, c: 0 })] = { t: 's', v: '', z: '@' }
      folha[XLSX.utils.encode_cell({ r, c: 3 })] = { t: 's', v: '', z: formatoReal }
    }
    folha['!ref'] = `A1:F${maximoLinhas + 1}`
  }
  folha['!autofilter'] = { ref: folha['!ref']! }
  for (let r = 1; r <= produtos.length; r++) {
    const sku = folha[XLSX.utils.encode_cell({ r, c: 0 })]
    const preco = folha[XLSX.utils.encode_cell({ r, c: 3 })]
    if (sku) sku.z = '@'
    if (preco?.t === 'n') preco.z = formatoReal
  }
  return folha
}

export function montarCatalogo(produtos: Catalogo[]) {
  const livro = XLSX.utils.book_new(folhaCatalogo(produtos), 'Produtos')
  const orientacoes = XLSX.utils.aoa_to_sheet([
    ['Como importar os produtos'],
    ['Na aba Produtos, mantenha os títulos das colunas e use um código único para cada produto.'],
    ['Formate a coluna Código (SKU) como texto, principalmente para códigos com zeros à esquerda.'],
    ['Preço é o valor em reais. Exemplo: 49,90. Não use fórmulas.'],
    ['Use Sim ou Não em Publicado. Deixe em branco para manter o estado atual de um produto existente.'],
    ['A coluna Estoque é um saldo absoluto e só é aplicada quando você ativa o ajuste na importação.'],
    [`Cada importação aceita até ${maximoLinhas} produtos.`],
  ])
  orientacoes['!cols'] = [{ wch: 105 }]
  XLSX.utils.book_append_sheet(livro, orientacoes, 'Orientações')
  return livro
}

type Relatorio = Awaited<ReturnType<typeof import('../painel/dados').obterRelatorio>>
const dataHora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
const titulos: Record<string, string> = { inicial: 'Saldo inicial', entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste' }

export function montarRelatorio(relatorio: Relatorio) {
  const { lojas, inicio, fim, coberturaDesde, resumo, movimentos } = relatorio
  const resumoXlsx = XLSX.utils.aoa_to_sheet([
    ['Relatório de estoque', lojas.map(({ nome }) => nome).join(', ')],
    ['Início do período', inicio], ['Fim do período', fim], ['Histórico disponível desde', coberturaDesde ?? 'Sem registros'],
    ['Saldo inicial', resumo.saldoInicial], ['Saldos cadastrados no período', resumo.saldoCadastrado],
    ['Entradas', resumo.entradas], ['Saídas', resumo.saidas],
    ['Ajustes', resumo.ajustes], ['Saldo final', resumo.saldoFinal],
  ])
  resumoXlsx['!cols'] = [{ wch: 29 }, { wch: 60 }]
  const detalhe = XLSX.utils.aoa_to_sheet([
    ['Data e hora (Brasília)', 'Loja', 'Código (SKU)', 'Produto', 'Movimentação', 'Quantidade', 'Saldo anterior', 'Saldo novo', 'Responsável', 'Motivo'],
    ...movimentos.map((item) => [dataHora.format(new Date(item.ocorridoEm)), item.loja, item.sku ?? '', item.produtoNome,
      titulos[item.tipo] ?? item.tipo, item.quantidade, item.saldoAnterior, item.saldoNovo, item.operador, item.motivo ?? '']),
  ])
  detalhe['!cols'] = [24, 26, 22, 30, 19, 14, 16, 14, 32, 45].map((wch) => ({ wch }))
  detalhe['!autofilter'] = { ref: detalhe['!ref']! }
  const livro = XLSX.utils.book_new(resumoXlsx, 'Resumo')
  XLSX.utils.book_append_sheet(livro, detalhe, 'Movimentações')
  return livro
}

export function respostaExcel(livro: XLSX.WorkBook, nome: string) {
  const bytes: ArrayBuffer = XLSX.write(livro, { bookType: 'xlsx', type: 'array', compression: true })
  return new Response(bytes, { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${nome}.xlsx"`,
    'Cache-Control': 'no-store',
  } })
}
