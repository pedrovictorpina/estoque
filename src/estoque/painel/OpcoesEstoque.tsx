import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { lojasComContas } from '../../clientes/contas'
import ContaEAcesso from '../../clientes/ContaEAcesso'
import { OpcoesDoCliente } from '../../clientes/GradeDeClientes'
import { idDaRota, ModeloDoPainel } from '../../clientes/ModeloDoPainel'
import { financeiroLiberado, type Financeiro } from '../../financeiro/assinatura'
import { isDev } from '../../lojas/collections'
import { formatarPreco } from '../../lojas/moeda'
import { usaLoja } from '../../lojas/modulos'
import { idDoPlano, valorMensal, type Cobranca } from '../../planos/cobranca'
import EditorDeCobranca from '../../planos/EditorDeCobranca'
import { planosDoModulo, planosPorId } from '../../planos/servidor'

const numero = new Intl.NumberFormat('pt-BR')

/** /admin/estoque/clientes/:id — opções de um cliente da loja, só para o Dev. */
export default async function OpcoesEstoque(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login')
  if (!isDev(req.user)) notFound()
  const id = idDaRota(props)
  const cliente = (await lojasComContas(req)).find(({ loja }) => loja.id === id)
  if (!cliente || !usaLoja(cliente.loja)) notFound()
  const { loja, conta, imagem } = cliente
  const cobranca = loja.cobrancaEstoque as Cobranca | undefined
  const planos = await planosPorId(req.payload, req)
  const mensalidade = valorMensal(cobranca, planos)

  const contar = (where: object) => req.payload.count({ collection: 'products', overrideAccess: true, req, where: { tenant: { equals: loja.id }, ...where } })
  const [{ totalDocs: produtos }, { totalDocs: publicados }, { totalDocs: esgotados }, { totalDocs: baixos }] = await Promise.all([
    contar({}), contar({ publicado: { equals: true } }), contar({ estoque: { equals: 0 } }),
    contar({ estoque: { greater_than: 0, less_than_equal: 5 } }),
  ])

  return (
    <ModeloDoPainel props={props}>
      <OpcoesDoCliente
        voltar={{ href: '/admin/estoque?aba=clientes', texto: 'Clientes do estoque' }}
        nome={loja.nome} email={conta?.email} imagem={imagem}
        selos={[
          loja.vitrineAtiva ? { texto: 'Vitrine publicada', tom: 'ok' } : { texto: 'Vitrine não publicada' },
          ...(financeiroLiberado(loja.financeiro as Financeiro) ? [{ texto: 'Usa o financeiro' }] : []),
        ]}
        dados={[
          { rotulo: 'Plano', valor: planos.get(idDoPlano(cobranca) ?? -1)?.nome ?? '—' },
          { rotulo: 'Mensalidade', valor: cobranca?.tipoDeValor === 'cortesia' ? 'Cortesia' : mensalidade === null ? '—' : formatarPreco(mensalidade) },
          { rotulo: 'Produtos', valor: numero.format(produtos) },
          { rotulo: 'Publicados na vitrine', valor: numero.format(publicados) },
          { rotulo: 'Estoque baixo (1 a 5)', valor: numero.format(baixos) },
          { rotulo: 'Esgotados', valor: numero.format(esgotados) },
        ]}
        opcoes={[
          { href: `/admin/estoque?loja=${loja.id}`, titulo: 'Entrar no painel do cliente', texto: 'Veja e use o estoque desta loja como o cliente vê.', principal: true },
          { href: `/admin/collections/tenants/${loja.id}`, titulo: 'Configurar loja', texto: 'Dados, aparência, produtos, categorias e plano.' },
          ...(conta ? [{ href: `/admin/collections/users/${conta.id}`, titulo: 'Ficha completa da conta', texto: 'Lojas vinculadas e demais dados do usuário.' }] : []),
          ...(loja.vitrineAtiva ? [{ href: `/loja/${loja.slug}`, titulo: 'Abrir vitrine', texto: `/loja/${loja.slug}`, externo: true }] : []),
          ...(financeiroLiberado(loja.financeiro as Financeiro) ? [{ href: `/admin/financeiro/clientes/${loja.id}`, titulo: 'Financeiro do cliente', texto: 'Opções do financeiro desta empresa.' }] : []),
        ]}
      >
        <EditorDeCobranca lojaId={loja.id} campo="cobrancaEstoque" planos={planosDoModulo(planos, 'estoque')}
          inicial={{ plano: idDoPlano(cobranca), tipo: cobranca?.tipoDeValor, desconto: cobranca?.descontoPercentual, valor: cobranca?.mensalidadeCentavos }} />
        <ContaEAcesso cliente={cliente} modulo="estoque" />
      </OpcoesDoCliente>
    </ModeloDoPainel>
  )
}
