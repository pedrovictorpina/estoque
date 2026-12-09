import type { AdminViewServerProps, PayloadRequest } from 'payload'

import { abaDoModulo, CabecalhoDoModulo, Indicadores, PrecisamDeAtencao, type Pendencia } from '../../clientes/AbasDoModulo'
import { lojasComContas, normalizarBusca } from '../../clientes/contas'
import GradeDeClientes, { type CartaoDeCliente } from '../../clientes/GradeDeClientes'
import { parametroDaBusca } from '../../clientes/ModeloDoPainel'
import { formatarPreco } from '../../lojas/moeda'
import { usaLoja } from '../../lojas/modulos'
import AbaDePlanos from '../../planos/AbaDePlanos'
import { resumoDaCobranca, valorMensal, type Cobranca, type PlanoResumo } from '../../planos/cobranca'
import { planosPorId } from '../../planos/servidor'

const numero = new Intl.NumberFormat('pt-BR')
const contar = (n: number, singular: string, plural: string) => `${numero.format(n)} ${n === 1 ? singular : plural}`
const rota = '/admin/estoque'

/** Lojas que usam o módulo, com os números de produtos de cada uma. */
async function clientesDoEstoque(req: PayloadRequest) {
  const lojas = (await lojasComContas(req)).filter(({ loja }) => usaLoja(loja))
  return Promise.all(lojas.map(async (cliente) => {
    const onde = { tenant: { equals: cliente.loja.id } }
    const [{ totalDocs: produtos }, { totalDocs: publicados }, { totalDocs: esgotados }, { totalDocs: baixos }] = await Promise.all([
      req.payload.count({ collection: 'products', overrideAccess: true, req, where: onde }),
      req.payload.count({ collection: 'products', overrideAccess: true, req, where: { ...onde, publicado: { equals: true } } }),
      req.payload.count({ collection: 'products', overrideAccess: true, req, where: { ...onde, estoque: { equals: 0 } } }),
      req.payload.count({ collection: 'products', overrideAccess: true, req, where: { ...onde, estoque: { greater_than: 0, less_than_equal: 5 } } }),
    ])
    return { ...cliente, produtos, publicados, esgotados, baixos }
  }))
}
type ClienteDoEstoque = Awaited<ReturnType<typeof clientesDoEstoque>>[number]

const cobrancaDe = ({ loja }: ClienteDoEstoque) => loja.cobrancaEstoque as Cobranca | undefined

async function VisaoGeral({ req, clientes, planos }: { req: PayloadRequest; clientes: ClienteDoEstoque[]; planos: Map<number, PlanoResumo> }) {
  const somar = (campo: 'produtos' | 'publicados' | 'esgotados' | 'baixos') => clientes.reduce((soma, c) => soma + c[campo], 0)
  const desde = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const ids = clientes.map(({ loja }) => loja.id)
  const { totalDocs: movimentos } = ids.length
    ? await req.payload.count({ collection: 'movimentacoes-estoque', overrideAccess: true, req, where: { tenant: { in: ids }, createdAt: { greater_than_equal: desde } } })
    : { totalDocs: 0 }
  const publicadas = clientes.filter(({ loja }) => loja.vitrineAtiva).length

  const pendencias: Pendencia[] = clientes.flatMap((cliente) => {
    const { loja, conta, produtos, esgotados } = cliente
    const href = `${rota}/clientes/${loja.id}`
    return [
      valorMensal(cobrancaDe(cliente), planos) === null && 'Plano ou valor não definido',
      !conta && 'Sem conta de cliente para entrar no painel',
      !produtos && 'Nenhum produto cadastrado',
      produtos > 0 && !loja.vitrineAtiva && 'Vitrine ainda não publicada',
      esgotados > 0 && contar(esgotados, 'produto esgotado', 'produtos esgotados'),
    ].filter((motivo): motivo is string => Boolean(motivo)).map((motivo) => ({ id: loja.id, nome: loja.nome, motivo, href }))
  })

  return (
    <>
      <Indicadores itens={[
        { rotulo: 'Clientes', valor: numero.format(clientes.length), detalhe: `${contar(publicadas, 'vitrine publicada', 'vitrines publicadas')}` },
        { rotulo: 'Produtos cadastrados', valor: numero.format(somar('produtos')), detalhe: `${numero.format(somar('publicados'))} publicados na vitrine` },
        { rotulo: 'Esgotados', valor: numero.format(somar('esgotados')), detalhe: `${numero.format(somar('baixos'))} com estoque baixo (1 a 5)`, tom: somar('esgotados') ? 'alerta' : undefined },
        { rotulo: 'Movimentações em 30 dias', valor: numero.format(movimentos), detalhe: 'Entradas, saídas e ajustes de todos os clientes' },
      ]} />
      <PrecisamDeAtencao itens={pendencias} todos={`${rota}?aba=clientes`} vazio="Todos os clientes estão com a loja em dia." />
    </>
  )
}

function Clientes({ props, clientes, planos }: { props: AdminViewServerProps; clientes: ClienteDoEstoque[]; planos: Map<number, PlanoResumo> }) {
  const busca = parametroDaBusca(props, 'cliente')
  const termo = normalizarBusca(busca)
  const cartoes: CartaoDeCliente[] = clientes
    .filter(({ loja, conta }) => !termo || normalizarBusca(`${loja.nome} ${loja.slug} ${conta?.email ?? ''}`).includes(termo))
    .map((cliente) => ({ ...cliente, plano: resumoDaCobranca(cobrancaDe(cliente), planos, formatarPreco) }))
    .map(({ loja, conta, imagem, produtos, esgotados, plano }) => ({
      id: loja.id, nome: loja.nome, email: conta?.email, imagem,
      href: `${rota}/clientes/${loja.id}`,
      selos: [loja.vitrineAtiva ? { texto: 'Vitrine publicada', tom: 'ok' as const } : { texto: 'Vitrine não publicada' }],
      detalhe: [plano, contar(produtos, 'produto', 'produtos'), esgotados ? contar(esgotados, 'esgotado', 'esgotados') : null].filter(Boolean).join(' · '),
    }))
  return (
    <GradeDeClientes rota={rota} manter={{ aba: 'clientes' }} clientes={cartoes} visao={parametroDaBusca(props, 'visao')} busca={busca}
      vazio={clientes.length ? 'Nenhum cliente corresponde à busca.' : 'Nenhum cliente usa a loja ainda.'} />
  )
}

/** /admin/estoque para o Dev: visão geral do módulo e a lista de clientes. */
export default async function ClientesDoEstoque({ props }: { props: AdminViewServerProps }) {
  const { req } = props.initPageResult
  const aba = abaDoModulo(props)
  const [clientes, planos] = await Promise.all([clientesDoEstoque(req), planosPorId(req.payload, req)])
  return (
    <>
      <CabecalhoDoModulo titulo="Estoque" rota={rota} aba={aba}
        descricao="Lojas e controle de estoque dos seus clientes." />
      {aba === 'visao' && <VisaoGeral req={req} clientes={clientes} planos={planos} />}
      {aba === 'clientes' && <Clientes props={props} clientes={clientes} planos={planos} />}
      {aba === 'planos' && <AbaDePlanos req={req} modulo="estoque" rota={rota} cobrancas={clientes.map(cobrancaDe)} />}
    </>
  )
}
