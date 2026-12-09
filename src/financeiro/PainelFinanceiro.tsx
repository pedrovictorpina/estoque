import { redirect } from 'next/navigation'
import type { AdminViewServerProps, PayloadRequest } from 'payload'

import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import { abaDoModulo, CabecalhoDoModulo, Indicadores, PrecisamDeAtencao, Secao, type Pendencia } from '../clientes/AbasDoModulo'
import { lojasComContas, normalizarBusca } from '../clientes/contas'
import GradeDeClientes, { type CartaoDeCliente, type Selo } from '../clientes/GradeDeClientes'
import { ModeloDoPainel, parametroDaBusca } from '../clientes/ModeloDoPainel'
import { isDev } from '../lojas/collections'
import { formatarPreco } from '../lojas/moeda'
import { lojasComModulo } from '../lojas/modulos'
import { idDoPlano, resumoDaCobranca, valorMensal, type PlanoResumo } from '../planos/cobranca'
import AbaDePlanos from '../planos/AbaDePlanos'
import { planosDoModulo, planosPorId } from '../planos/servidor'
import { situacaoDoFinanceiro, type Financeiro, type SituacaoFinanceiro } from './assinatura'
import styles from './financeiro.module.css'

export const selosDaSituacao: Record<SituacaoFinanceiro, Selo> = {
  ativo: { texto: 'Ativo', tom: 'ok' },
  vencendo: { texto: 'Vence em até 7 dias', tom: 'alerta' },
  expirado: { texto: 'Prazo encerrado', tom: 'erro' },
  inativo: { texto: 'Desativado' },
}
const filtros = [
  { valor: '', rotulo: 'Usam o financeiro' },
  { valor: 'vencendo', rotulo: 'Vencendo em 7 dias' },
  { valor: 'expirado', rotulo: 'Prazo encerrado' },
  { valor: 'todos', rotulo: 'Todos os clientes' },
]
const rota = '/admin/financeiro'
const numero = new Intl.NumberFormat('pt-BR')
const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })

async function clientesDoFinanceiro(req: PayloadRequest, somente?: number[]) {
  return (await lojasComContas(req))
    .filter(({ loja }) => !somente || somente.includes(loja.id))
    .map((cliente) => {
      const financeiro = cliente.loja.financeiro as Financeiro | undefined
      return { ...cliente, financeiro, situacao: situacaoDoFinanceiro(financeiro) }
    })
}
type ClienteDoFinanceiro = Awaited<ReturnType<typeof clientesDoFinanceiro>>[number]
const liberado = ({ situacao }: { situacao: SituacaoFinanceiro }) => situacao === 'ativo' || situacao === 'vencendo'

/** /admin/financeiro — o Dev vê o módulo e os clientes; o cliente vai direto ao aplicativo. */
export default async function PainelFinanceiro(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Ffinanceiro')

  if (!isDev(req.user)) {
    const lojas = await lojasComModulo(req.payload, req.user, 'financeiro', req)
    if (lojas !== 'todas' && lojas.length === 1) redirect(`${rota}/lojas/${lojas[0]}`)
    const clientes = await clientesDoFinanceiro(req, lojas === 'todas' ? undefined : lojas)
    return (
      <ModeloDoPainel props={props}>
        <CabecalhoDoModulo titulo="Financeiro" rota={rota} descricao="Escolha a empresa para abrir o financeiro." />
        <Clientes props={props} clientes={clientes} dev={false} />
      </ModeloDoPainel>
    )
  }

  const aba = abaDoModulo(props)
  const [clientes, planos] = await Promise.all([clientesDoFinanceiro(req), planosPorId(req.payload, req)])
  return (
    <ModeloDoPainel props={props}>
      <CabecalhoDoModulo titulo="Financeiro" rota={rota} aba={aba} descricao="Aplicativo de contas a pagar e a receber dos seus clientes." />
      {aba === 'visao' && <VisaoGeral req={req} clientes={clientes} planos={planos} />}
      {aba === 'clientes' && <Clientes props={props} clientes={clientes} planos={planos} dev />}
      {aba === 'planos' && <AbaDePlanos req={req} modulo="financeiro" rota={rota} cobrancas={clientes.filter(liberado).map(({ financeiro }) => financeiro)} />}
    </ModeloDoPainel>
  )
}

async function VisaoGeral({ req, clientes, planos }: { req: PayloadRequest; clientes: ClienteDoFinanceiro[]; planos: Map<number, PlanoResumo> }) {
  const ativos = clientes.filter(liberado)
  const receita = ativos.reduce((soma, { financeiro }) => soma + (valorMensal(financeiro, planos) ?? 0), 0)
  const contarSituacao = (situacao: SituacaoFinanceiro) => clientes.filter((c) => c.situacao === situacao).length
  const desde = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const { totalDocs: lancamentos } = await req.payload.count({
    collection: 'lancamentos-financeiros', overrideAccess: true, req, where: { createdAt: { greater_than_equal: desde } },
  })
  const porPlano = planosDoModulo(planos, 'financeiro').map(({ id, nome }) => ({ label: nome, total: ativos.filter(({ financeiro }) => idDoPlano(financeiro) === id).length }))
    .filter(({ total }) => total > 0)

  const pendencias: Pendencia[] = clientes.flatMap(({ loja, conta, situacao, financeiro }) => {
    const href = `${rota}/clientes/${loja.id}`
    const ate = financeiro?.ate ? dia.format(new Date(`${financeiro.ate}T12:00:00Z`)) : ''
    return [
      situacao === 'vencendo' && `Prazo vence em ${ate}`,
      situacao === 'expirado' && `Prazo encerrado em ${ate}`,
      liberado({ situacao }) && !conta && 'Sem conta de cliente para entrar',
      liberado({ situacao }) && valorMensal(financeiro, planos) === null && 'Plano ou valor não definido',
    ].filter((motivo): motivo is string => Boolean(motivo)).map((motivo) => ({ id: loja.id, nome: loja.nome, motivo, href }))
  })

  return (
    <>
      <Indicadores itens={[
        { rotulo: 'Clientes ativos', valor: numero.format(ativos.length), detalhe: `${numero.format(contarSituacao('inativo'))} sem o financeiro` },
        { rotulo: 'Receita mensal', valor: formatarPreco(receita), detalhe: 'Soma das mensalidades dos clientes ativos' },
        { rotulo: 'Prazos a renovar', valor: numero.format(contarSituacao('vencendo') + contarSituacao('expirado')), detalhe: `${numero.format(contarSituacao('expirado'))} já encerrados`, tom: contarSituacao('expirado') ? 'alerta' : undefined },
        { rotulo: 'Lançamentos em 30 dias', valor: numero.format(lancamentos), detalhe: 'Registrados por todos os clientes' },
      ]} />
      <PrecisamDeAtencao itens={pendencias} todos={`${rota}?aba=clientes`} vazio="Nenhum prazo ou cadastro pendente." />
      {porPlano.length > 0 && (
        <Secao titulo="Clientes por plano">
          <Indicadores itens={porPlano.map(({ label, total }) => ({ rotulo: label, valor: numero.format(total) }))} />
        </Secao>
      )}
    </>
  )
}

function Clientes({ props, clientes, planos, dev }: { props: AdminViewServerProps; clientes: ClienteDoFinanceiro[]; planos?: Map<number, PlanoResumo>; dev: boolean }) {
  const busca = parametroDaBusca(props, 'cliente')
  const filtro = filtros.some(({ valor }) => valor === parametroDaBusca(props, 'situacao')) ? parametroDaBusca(props, 'situacao') : ''
  const termo = normalizarBusca(busca)
  const usam = clientes.filter(({ situacao }) => situacao !== 'inativo')
  const porSituacao = filtro === 'todos' ? clientes : filtro ? clientes.filter(({ situacao }) => situacao === filtro) : usam
  const cartoes: CartaoDeCliente[] = porSituacao
    .filter(({ loja, conta }) => !termo || normalizarBusca(`${loja.nome} ${conta?.email ?? ''}`).includes(termo))
    .map(({ loja, conta, imagem, situacao, financeiro }) => {
      return {
        id: loja.id, nome: loja.nome, email: conta?.email, imagem,
        href: dev ? `${rota}/clientes/${loja.id}` : `${rota}/lojas/${loja.id}`,
        selos: [selosDaSituacao[situacao], ...(loja.usaLoja === false ? [{ texto: 'Só financeiro' }] : [])],
        detalhe: planos ? resumoDaCobranca(financeiro, planos, formatarPreco) : undefined,
      }
    })

  return (
    <GradeDeClientes rota={rota} manter={dev ? { aba: 'clientes' } : {}} clientes={cartoes} visao={parametroDaBusca(props, 'visao')} busca={busca}
      vazio={usam.length || filtro || busca ? 'Nenhum cliente corresponde aos filtros.' : 'Nenhum cliente usa o financeiro ainda. Libere na aba Plano da loja do cliente.'}
      filtros={dev && (
        <div className={styles.filtro}><label htmlFor="filtro-situacao-financeiro">Situação</label>
          <SeletorPersonalizado id="filtro-situacao-financeiro" rotulo="Situação" name="situacao" valorInicial={filtro} opcoes={filtros} />
        </div>
      )} />
  )
}
