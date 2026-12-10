import { APIError } from 'payload'

import { resposta, responderFalha } from '@/api/erros'
import { contextoDaRota } from '@/api/rota'
import { obterRelatorio } from '@/estoque/painel/dados'
import { lerFormulario } from '@/estoque/planilhas/arquivo'
import { ErroPlanilha, maximoArquivo } from '@/estoque/planilhas/contrato'
import { aplicarImportacao, baixarCatalogo, exigeConta, idDaLoja, preverImportacao } from '@/estoque/planilhas/server'
import { montarRelatorio, respostaExcel } from '@/estoque/planilhas/workbook'

function falha(erro: unknown) {
  if (erro instanceof APIError && erro.isPublic) {
    return resposta({ message: erro.message }, erro.status)
  }
  if (erro instanceof Error && 'status' in erro && typeof erro.status === 'number' && [400, 401, 403, 404, 409, 413].includes(erro.status)) {
    return resposta({ message: erro.message }, erro.status)
  }
  return responderFalha(erro, 'api/estoque/planilha', 'Não foi possível concluir a operação da planilha. Tente novamente.')
}

async function contexto(request: Request) {
  const { payload, req, user } = await contextoDaRota(request, {
    origem: request.method === 'POST' ? 'Abra o painel pelo endereço configurado para importar uma planilha.' : undefined,
  })
  exigeConta(req, user)
  return { payload, req, user }
}

export async function GET(request: Request) {
  try {
    const { payload, req, user } = await contexto(request)
    const busca = new URL(request.url).searchParams
    const tipo = busca.get('tipo')
    const loja = busca.get('loja')
    if (tipo === 'relatorio') {
      const relatorio = await obterRelatorio(payload, user, {
        loja: loja ?? '', inicio: busca.get('inicio') ?? '', fim: busca.get('fim') ?? '',
      })
      return respostaExcel(montarRelatorio(relatorio), 'relatorio-de-estoque')
    }
    if (tipo !== 'modelo' && tipo !== 'catalogo') throw new ErroPlanilha(400, 'Selecione o tipo de planilha.')
    return await baixarCatalogo(req, idDaLoja(loja), tipo === 'modelo')
  } catch (erro) {
    return falha(erro)
  }
}

export async function POST(request: Request) {
  try {
    const { req } = await contexto(request)
    const formulario = await lerFormulario(request)
    const arquivo = formulario.get('arquivo')
    if (!(arquivo instanceof File) || !/\.xlsx$/i.test(arquivo.name) || arquivo.size === 0) {
      throw new ErroPlanilha(400, 'Selecione uma planilha Excel no formato .xlsx.')
    }
    if (arquivo.size > maximoArquivo) throw new ErroPlanilha(413, 'A planilha pode ter até 2 MB.')
    const loja = idDaLoja(formulario.get('loja'))
    const quantidade = formulario.get('alterarEstoque')
    if (quantidade !== 'true' && quantidade !== 'false') throw new ErroPlanilha(400, 'Informe se a planilha altera o estoque.')
    const alterarEstoque = quantidade === 'true'
    const planilha = Buffer.from(await arquivo.arrayBuffer())
    const acao = formulario.get('acao')
    if (acao === 'prever') return resposta(await preverImportacao(req, loja, alterarEstoque, planilha))
    if (acao === 'aplicar') return resposta(await aplicarImportacao(req, loja, alterarEstoque, planilha, formulario.get('revisao')))
    throw new ErroPlanilha(400, 'Selecione a operação de importação.')
  } catch (erro) {
    return falha(erro)
  }
}
