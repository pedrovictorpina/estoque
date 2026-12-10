import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { hojeEmBrasilia } from '../acessos/datas'
import CompartilharLink from '../clientes/CompartilharLink'
import ContaEAcesso from '../clientes/ContaEAcesso'
import { OpcoesDoCliente } from '../clientes/GradeDeClientes'
import { idDaRota, ModeloDoPainel } from '../clientes/ModeloDoPainel'
import { isDev } from '../acessos/papeis'
import { clienteDaLoja } from '../clientes/contas'
import { formatarPreco } from '../lojas/moeda'
import { idDoPlano, valorMensal } from '../planos/cobranca'
import EditorDeCobranca from '../planos/EditorDeCobranca'
import { planosDoModulo, planosPorId } from '../planos/servidor'
import { situacaoDoFinanceiro, type Financeiro } from './assinatura'
import { inicioDoDiaBrasilia, meioDia } from './datas'
import { selosDaSituacao } from './PainelFinanceiro'

const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
const formatarDia = (data?: string | null) => data ? dia.format(new Date(data.length === 10 ? meioDia(data) : data)) : '—'

/** /admin/financeiro/clientes/:id — opções do financeiro de um cliente, só para o Dev. */
export default async function OpcoesFinanceiro(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login')
  if (!isDev(req.user)) notFound()
  const id = idDaRota(props)
  const cliente = id ? await clienteDaLoja(req, id) : undefined
  if (!cliente) notFound()
  const { loja, conta, imagem } = cliente
  const financeiro = loja.financeiro as Financeiro | undefined
  const situacao = situacaoDoFinanceiro(financeiro)
  const planos = await planosPorId(req.payload, req)
  const mensalidade = valorMensal(financeiro, planos)

  const onde = { tenant: { equals: loja.id } }
  const [{ totalDocs: lancamentos }, { docs: [ultimo] }, { totalDocs: atrasados }] = await Promise.all([
    req.payload.count({ collection: 'lancamentos-financeiros', overrideAccess: true, req, where: onde }),
    req.payload.find({ collection: 'lancamentos-financeiros', depth: 0, limit: 1, pagination: false, sort: '-updatedAt', overrideAccess: true, req, select: { updatedAt: true }, where: onde }),
    req.payload.count({ collection: 'lancamentos-financeiros', overrideAccess: true, req, where: { ...onde, pagoEm: { exists: false }, vencimento: { less_than: inicioDoDiaBrasilia(hojeEmBrasilia()) } } }),
  ])

  // Quem abrir sem estar conectado passa pelo login e volta direto ao aplicativo.
  const origem = URL.parse(req.payload.config.serverURL ?? '')
  const link = origem && ['https:', 'http:'].includes(origem.protocol) ? new URL(`/admin/financeiro/lojas/${loja.id}`, origem.origin) : null
  const liberado = situacao === 'ativo' || situacao === 'vencendo'

  return (
    <ModeloDoPainel props={props}>
      <OpcoesDoCliente
        voltar={{ href: '/admin/financeiro?aba=clientes', texto: 'Clientes do financeiro' }}
        nome={loja.nome} email={conta?.email} imagem={imagem}
        selos={[selosDaSituacao[situacao], ...(loja.usaLoja === false ? [{ texto: 'Só financeiro' }] : [{ texto: 'Usa também a loja' }])]}
        dados={[
          { rotulo: 'Plano', valor: planos.get(idDoPlano(financeiro) ?? -1)?.nome ?? '—' },
          { rotulo: 'Mensalidade', valor: financeiro?.tipoDeValor === 'cortesia' ? 'Cortesia' : mensalidade === null ? '—' : formatarPreco(mensalidade) },
          { rotulo: 'Liberado até', valor: financeiro?.ativo ? (financeiro.ate ? formatarDia(financeiro.ate) : 'Sem prazo') : '—' },
          { rotulo: 'Ativado em', valor: formatarDia(financeiro?.ativadoEm) },
          { rotulo: 'Lançamentos', valor: String(lancamentos) },
          { rotulo: 'Contas em atraso', valor: String(atrasados) },
          { rotulo: 'Último uso', valor: formatarDia(ultimo?.updatedAt) },
        ]}
        opcoes={[
          { href: `/admin/financeiro/lojas/${loja.id}`, titulo: 'Entrar no financeiro do cliente', texto: 'Veja e use o aplicativo financeiro como o cliente vê.', principal: true },
          { href: `/admin/collections/tenants/${loja.id}`, titulo: situacao === 'inativo' ? 'Liberar financeiro' : 'Liberação e prazo', texto: 'Na ficha da empresa, aba Plano.' },
          ...(conta ? [{ href: `/admin/collections/users/${conta.id}`, titulo: 'Ficha completa da conta', texto: 'Lojas vinculadas e demais dados do usuário.' }] : []),
          ...(loja.usaLoja !== false ? [{ href: `/admin/estoque/clientes/${loja.id}`, titulo: 'Loja e estoque do cliente', texto: 'Opções da loja desta empresa.' }] : []),
        ]}
      >
        <EditorDeCobranca lojaId={loja.id} campo="financeiro" planos={planosDoModulo(planos, 'financeiro')}
          inicial={{ plano: idDoPlano(financeiro), tipo: financeiro?.tipoDeValor, desconto: financeiro?.descontoPercentual, valor: financeiro?.mensalidadeCentavos }} />
        <ContaEAcesso cliente={cliente} modulo="financeiro" />
        {link && (
          <CompartilharLink
            titulo="Link do financeiro para o cliente"
            descricao={conta ? `O cliente entra com o e-mail ${conta.email} e a senha dele e já cai no financeiro de ${loja.nome}.` : `Crie uma conta de cliente vinculada a ${loja.nome} para que alguém possa entrar por este link.`}
            url={link.href}
            local={['localhost', '127.0.0.1', '[::1]'].includes(link.hostname)}
            mensagemDoCompartilhamento={`Acesse o financeiro de ${loja.nome}. Entre com seu e-mail e senha.`}
            aviso={liberado ? undefined : 'O financeiro deste cliente não está liberado. O link só funciona depois que você liberar ou renovar o prazo.'}
          />
        )}
      </OpcoesDoCliente>
    </ModeloDoPainel>
  )
}
