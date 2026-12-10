import { pathToFileURL } from 'node:url'

import nextEnv from '@next/env'
import type { Payload } from 'payload'

import { hojeEmBrasilia } from '../acessos/datas'
import { gerarSenha } from '../clientes/senha-inicial'
import { criarPlanosSugeridos, planosDoModulo, planosPorId } from '../planos/servidor'
import { clienteFinanceiro, type Conta, lancamentosDoCliente, prepararClienteFinanceiro } from './seed-financeiro'

/**
 * Clientes de apresentação para mostrar o sistema: a Loja Modelo (vitrine publicada, produtos com 6 meses de
 * movimentações e financeiro de 6 meses atrás a 18 à frente) e o Café Ponto, só do financeiro (o do seed:financeiro).
 * Idempotente: refaz só os dados desses dois clientes e redefine a senha das duas contas (a mesma).
 * Uso: `npm run seed:apresentacao` (banco do .env) ou `npm run seed:apresentacao -- --producao` (banco do .env.neon).
 * A senha vem de APRESENTACAO_SENHA (8 caracteres ou mais); sem ela, uma é gerada e mostrada só neste terminal.
 */
export const apresentacao = { email: 'apresentacao@estoque.test', slug: 'loja-modelo', nome: 'Loja Modelo' }

const contas: Conta[] = [
  { tipo: 'receber', descricao: 'Vendas na loja', dia: 15, base: 2_350_000, variacao: 0.14 },
  { tipo: 'receber', descricao: 'Vendas pela vitrine online', dia: 25, base: 860_000, variacao: 0.25 },
  { tipo: 'receber', descricao: 'Encomendas de empresas', dia: 20, base: 380_000, variacao: 0.4 },
  { tipo: 'pagar', descricao: 'Aluguel da loja', dia: 5, base: 520_000 },
  { tipo: 'pagar', descricao: 'Folha de pagamento', dia: 5, base: 1_150_000 },
  { tipo: 'pagar', descricao: 'Compra de mercadorias', dia: 10, base: 980_000, variacao: 0.2 },
  { tipo: 'pagar', descricao: 'Energia elétrica', dia: 12, base: 64_000, variacao: 0.2 },
  { tipo: 'pagar', descricao: 'Internet e telefone', dia: 18, base: 18_990 },
  { tipo: 'pagar', descricao: 'Simples Nacional (DAS)', dia: 20, base: 260_000, variacao: 0.1 },
]

// Saldo final de cada produto: quase todos com folga, dois baixos e um esgotado, para o painel ter o que mostrar.
const catalogo: { categoria: string; nome: string; descricao: string; precoCentavos: number; saldoFinal: number }[] = [
  { categoria: 'Cozinha', nome: 'Caneca Esmaltada', descricao: 'Caneca de cerâmica esmaltada, 300 ml.', precoCentavos: 4_900, saldoFinal: 26 },
  { categoria: 'Cozinha', nome: 'Jogo de Xícaras (4 un.)', descricao: 'Quatro xícaras de café com pires.', precoCentavos: 12_900, saldoFinal: 9 },
  { categoria: 'Cozinha', nome: 'Tábua de Madeira', descricao: 'Tábua de servir em madeira de reflorestamento.', precoCentavos: 8_900, saldoFinal: 14 },
  { categoria: 'Cozinha', nome: 'Pote Hermético', descricao: 'Pote de vidro com tampa de bambu, 1 litro.', precoCentavos: 3_990, saldoFinal: 2 },
  { categoria: 'Decoração', nome: 'Vaso de Cerâmica', descricao: 'Vaso torneado à mão para flores secas.', precoCentavos: 11_900, saldoFinal: 0 },
  { categoria: 'Decoração', nome: 'Vela Aromática', descricao: 'Vela de soja com aroma de capim-limão, 40 horas.', precoCentavos: 5_900, saldoFinal: 31 },
  { categoria: 'Decoração', nome: 'Quadro Botânico', descricao: 'Impressão A3 em papel algodão, com moldura.', precoCentavos: 15_900, saldoFinal: 7 },
  { categoria: 'Têxtil', nome: 'Manta de Algodão', descricao: 'Manta tecida com franjas, 1,30 × 1,70 m.', precoCentavos: 18_900, saldoFinal: 11 },
  { categoria: 'Têxtil', nome: 'Almofada Linho', descricao: 'Capa de linho com enchimento, 45 × 45 cm.', precoCentavos: 9_900, saldoFinal: 3 },
  { categoria: 'Têxtil', nome: 'Pano de Prato (3 un.)', descricao: 'Três panos de algodão estampados.', precoCentavos: 4_500, saldoFinal: 40 },
]

// Variação estável, para que cada execução gere o mesmo histórico.
function sorte(semente: number) {
  const x = Math.sin(semente * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

type Movimento = { tipo: 'inicial' | 'entrada' | 'saida'; quantidade: number; ocorridoEm: string; motivo: string }

/** Histórico semanal dos últimos 6 meses que termina exatamente no saldo final do produto. */
export function historicoDoProduto(indice: number, saldoFinal: number, hoje = hojeEmBrasilia()) {
  const fim = new Date(`${hoje}T12:00:00.000Z`)
  const inicio = new Date(fim)
  inicio.setUTCMonth(inicio.getUTCMonth() - 6)
  const semanas = Math.floor((fim.getTime() - inicio.getTime()) / (7 * 86_400_000))
  // Vendas e reposições a cada semana; o saldo inicial é o que fecha a conta no saldo final.
  const passos = Array.from({ length: semanas }, (_, semana) => {
    const quando = new Date(inicio.getTime() + (semana + 1) * 7 * 86_400_000 + Math.floor(sorte(indice * 97 + semana) * 5) * 3_600_000)
    const reposicao = semana % 4 === 3 && !(saldoFinal === 0 && semana >= semanas - 4)
    return reposicao
      ? { tipo: 'entrada' as const, quantidade: 8 + Math.floor(sorte(indice * 31 + semana) * 10), ocorridoEm: quando.toISOString(), motivo: 'Compra do fornecedor' }
      : { tipo: 'saida' as const, quantidade: 1 + Math.floor(sorte(indice * 53 + semana) * 4), ocorridoEm: quando.toISOString(), motivo: 'Venda' }
  })
  const variacao = passos.reduce((total, p) => total + (p.tipo === 'entrada' ? p.quantidade : -p.quantidade), 0)
  let saldo = saldoFinal - variacao
  // Nunca fica negativo: se a conta não fecha, o saldo inicial sobe e uma saída final acerta o fim.
  const minimo = passos.reduce((m, p) => {
    const atual = m.atual + (p.tipo === 'entrada' ? p.quantidade : -p.quantidade)
    return { atual, menor: Math.min(m.menor, atual) }
  }, { atual: 0, menor: 0 }).menor
  const folga = Math.max(0, -(saldo + minimo))
  saldo += folga
  const inicial: Movimento = { tipo: 'inicial', quantidade: saldo, ocorridoEm: inicio.toISOString(), motivo: 'Registro do saldo inicial' }
  const ajuste: Movimento[] = folga
    ? [{ tipo: 'saida', quantidade: folga, ocorridoEm: new Date(fim.getTime() - 3_600_000).toISOString(), motivo: 'Venda' }]
    : []
  return [inicial, ...passos, ...ajuste]
}

export async function prepararApresentacao(payload: Payload, senha: string) {
  await criarPlanosSugeridos(payload)
  const planos = await planosPorId(payload)
  const plano = (modulo: 'estoque' | 'financeiro') => planosDoModulo(planos, modulo).find(({ nome }) => nome === 'Profissional')?.id ?? null
  const cortesia = (modulo: 'estoque' | 'financeiro') => ({ planoContratado: plano(modulo), tipoDeValor: 'cortesia' as const, descontoPercentual: null, mensalidadeCentavos: null })

  const dadosDaLoja = {
    nome: apresentacao.nome, slug: apresentacao.slug, descricao: 'Casa, cozinha e presentes. Loja de demonstração do Estoque.',
    cor: '#2f6b52', tema: 'claro' as const, vitrineAtiva: true, usaLoja: true,
    // Cortesia: a loja de apresentação não entra na receita do painel do Dev.
    cobrancaEstoque: cortesia('estoque'),
    financeiro: { ativo: true, ate: null, ...cortesia('financeiro') },
  }
  const existente = await payload.find({ collection: 'tenants', where: { slug: { equals: apresentacao.slug } }, limit: 1, depth: 0 })
  const loja = existente.docs[0]
    ? await payload.update({ collection: 'tenants', id: existente.docs[0].id, data: dadosDaLoja, depth: 0 })
    : await payload.create({ collection: 'tenants', data: dadosDaLoja, depth: 0 })

  const conta = await payload.find({ collection: 'users', where: { email: { equals: apresentacao.email } }, limit: 1, depth: 0 })
  if (conta.docs[0]) {
    await payload.update({ collection: 'users', id: conta.docs[0].id, data: { password: senha, role: 'admin', tenants: [{ tenant: loja.id }], trocarSenha: false }, depth: 0 })
  } else {
    await payload.create({ collection: 'users', data: { email: apresentacao.email, password: senha, role: 'admin', tenants: [{ tenant: loja.id }] }, depth: 0 })
  }

  // Refaz o catálogo e o histórico só desta loja.
  const daLoja = { tenant: { equals: loja.id } }
  await payload.delete({ collection: 'products', where: daLoja })
  await payload.delete({ collection: 'categorias', where: daLoja })
  await payload.delete({ collection: 'movimentacoes-estoque', where: daLoja })
  const categorias = new Map<string, number>()
  for (const nome of new Set(catalogo.map((p) => p.categoria))) {
    categorias.set(nome, (await payload.create({ collection: 'categorias', data: { nome, tenant: loja.id }, depth: 0 })).id)
  }
  let movimentos = 0
  for (const [indice, item] of catalogo.entries()) {
    const produto = await payload.create({
      collection: 'products', depth: 0,
      data: { nome: item.nome, descricao: item.descricao, precoCentavos: item.precoCentavos, estoque: item.saldoFinal, publicado: true, categoria: categorias.get(item.categoria), tenant: loja.id },
    })
    // O cadastro grava um saldo inicial com a data de hoje; o histórico de 6 meses fica no lugar dele.
    await payload.delete({ collection: 'movimentacoes-estoque', where: { tenant: { equals: loja.id }, produtoId: { equals: produto.id } } })
    let saldo = 0
    for (const m of historicoDoProduto(indice, item.saldoFinal)) {
      const novo = m.tipo === 'inicial' ? m.quantidade : saldo + (m.tipo === 'entrada' ? m.quantidade : -m.quantidade)
      await payload.create({
        collection: 'movimentacoes-estoque', depth: 0,
        data: { tenant: loja.id, produtoId: produto.id, produtoNome: produto.nome, sku: produto.sku, tipo: m.tipo, saldoAnterior: saldo, saldoNovo: novo, quantidade: novo - saldo, ocorridoEm: m.ocorridoEm, operador: apresentacao.email, motivo: m.motivo },
      })
      saldo = novo
      movimentos++
    }
    if (saldo !== item.saldoFinal) throw new Error(`O histórico de ${item.nome} não fecha no saldo final.`)
  }

  await payload.delete({ collection: 'lancamentos-financeiros', where: daLoja })
  const lancamentos = lancamentosDoCliente(hojeEmBrasilia(), contas)
  for (const lancamento of lancamentos) {
    await payload.create({ collection: 'lancamentos-financeiros', data: { ...lancamento, tenant: loja.id }, depth: 0 })
  }
  return { produtos: catalogo.length, movimentos, lancamentos: lancamentos.length }
}

/** Café Ponto, só do financeiro: os dados do seed:financeiro, em cortesia e com a senha da apresentação. */
export async function prepararFinanceiroDeApresentacao(payload: Payload, senha: string) {
  const lancamentos = await prepararClienteFinanceiro(payload, senha)
  const [loja] = (await payload.find({ collection: 'tenants', where: { slug: { equals: clienteFinanceiro.slug } }, limit: 1, depth: 0 })).docs
  const plano = planosDoModulo(await planosPorId(payload), 'financeiro').find(({ nome }) => nome === 'Profissional')?.id ?? null
  await payload.update({ collection: 'tenants', id: loja.id, depth: 0, data: { financeiro: { ativo: true, ate: null, planoContratado: plano, tipoDeValor: 'cortesia', descontoPercentual: null, mensalidadeCentavos: null } } })
  const [conta] = (await payload.find({ collection: 'users', where: { email: { equals: clienteFinanceiro.email } }, limit: 1, depth: 0 })).docs
  await payload.update({ collection: 'users', id: conta.id, depth: 0, data: { password: senha, role: 'admin', tenants: [{ tenant: loja.id }], trocarSenha: false } })
  return lancamentos
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const producao = process.argv.includes('--producao')
  if (producao) {
    // O banco do .env.neon entra primeiro; o schema de produção vem só das migrações, sem push.
    process.loadEnvFile('.env.neon')
    Object.assign(process.env, { NODE_ENV: 'production' })
  }
  nextEnv.loadEnvConfig(process.cwd(), !producao)
  const senha = process.env.APRESENTACAO_SENHA ?? gerarSenha()
  const executar = async () => {
    if (senha.length < 8) throw new Error('APRESENTACAO_SENHA precisa de 8 caracteres ou mais.')
    if (!process.env.DATABASE_URL || !process.env.PAYLOAD_SECRET) throw new Error('Defina DATABASE_URL e PAYLOAD_SECRET.')
    const { getPayload } = await import('payload')
    const { default: config } = await import('../payload.config')
    const payload = await getPayload({ config })
    try {
      const total = await prepararApresentacao(payload, senha)
      const doCafe = await prepararFinanceiroDeApresentacao(payload, senha)
      console.log(`\nClientes de apresentação prontos${producao ? ' em PRODUÇÃO' : ''}:`)
      console.log(`- ${apresentacao.nome} (loja e financeiro): ${total.produtos} produtos, ${total.movimentos} movimentações e ${total.lancamentos} lançamentos. Vitrine: /loja/${apresentacao.slug}. Login: ${apresentacao.email}`)
      console.log(`- Café Ponto (só financeiro): ${doCafe} lançamentos. Login: ${clienteFinanceiro.email}`)
      console.log(`Senha das duas contas: ${senha}\n`)
    } finally {
      await payload.destroy()
    }
  }
  // shortcut: o adaptador mantém uma conexão aberta após destroy(), remova quando ele encerrar o pool.
  executar().then(
    () => process.exit(0),
    (error: unknown) => process.stderr.write(
      `${error instanceof Error ? error.message : 'Falha ao preparar a loja de apresentação.'}\n`,
      () => process.exit(1),
    ),
  )
}
