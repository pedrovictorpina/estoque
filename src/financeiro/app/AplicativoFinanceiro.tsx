import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { hojeEmBrasilia } from '../../acessos/datas'
import { AvisoVisaoDoCliente } from '../../clientes/GradeDeClientes'
import { idDaRota, ModeloDoPainel, parametroDaBusca } from '../../clientes/ModeloDoPainel'
import { isDev } from '../../acessos/papeis'
import { conviteAbertoDaLoja } from '../../convites/server'
import { lojasComModulo } from '../../lojas/modulos'
import type { Financeiro } from '../assinatura'
import { pessoasDaLoja } from '../casal'
import type { Casal } from '../casal-comum'
import Ajustes from './Ajustes'
import Assistente from './Assistente'
import { assistenteConfigurado } from './assistente-servidor'
import { abasDoApp, MenuDoApp, type Retorno, Topo } from './Comuns'
import { mesValido } from './dados'
import { Inicio } from './Inicio'
import { periodosDaPlanilha, Planilha } from './Planilha'
import { cookieDasPreferencias, lerPreferencias } from './preferencias'
import { ProvedorDoCasal } from './ContextoDoCasal'
import TrocaDeTela from './TrocaDeTela'
import styles from './aplicativo.module.css'

/** /admin/financeiro/lojas/:id — o aplicativo financeiro como o cliente usa: menu lateral no computador, abas no rodapé no celular. */
export default async function AplicativoFinanceiro(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Ffinanceiro')
  const loja = idDaRota(props)
  const liberadas = await lojasComModulo(req.payload, req.user, 'financeiro', req)
  if (!loja || (liberadas !== 'todas' && !liberadas.includes(loja))) notFound()
  const empresa = await req.payload.findByID({ collection: 'tenants', id: loja, depth: 0, overrideAccess: true, req, disableErrors: true, select: { nome: true, financeiro: true } })
  if (!empresa) notFound()

  const hoje = hojeEmBrasilia()
  const aba = abasDoApp.find(({ id }) => id === parametroDaBusca(props, 'aba'))?.id ?? 'inicio'
  const pedido = parametroDaBusca(props, 'mes')
  const mes = mesValido(pedido) ? pedido : hoje.slice(0, 7)
  const periodo = periodosDaPlanilha.find((opcao) => String(opcao) === parametroDaBusca(props, 'periodo')) ?? 3
  const preferencias = lerPreferencias((await cookies()).get(cookieDasPreferencias)?.value)
  const base = `/admin/financeiro/lojas/${loja}`
  const dev = isDev(req.user)
  // O cliente recebe só o link do financeiro e não sai dele; só o Dev volta, para as opções do cliente.
  const voltar: Retorno | undefined = dev ? { href: `/admin/financeiro/clientes/${loja}`, texto: 'Opções do cliente' } : undefined
  // Casal: as duas contas da loja; o Dev olha de fora (eu = null).
  const pessoas = (empresa.financeiro as Financeiro | undefined)?.perfil === 'casal' ? await pessoasDaLoja(req.payload, loja, req) : null
  const casal: Casal | null = pessoas && { eu: pessoas.some(({ id }) => id === req.user?.id) ? req.user.id : null, pessoas }
  const conta = !dev && aba === 'ajustes'
    ? await req.payload.findByID({ collection: 'users', id: req.user.id, depth: 0, overrideAccess: true, req, select: { email: true, emailSolicitado: true } })
    : null

  const convite = casal?.eu != null && aba === 'ajustes' ? await conviteAbertoDaLoja(req.payload, loja) : null

  return (
    <ModeloDoPainel props={props}>
      <ProvedorDoCasal casal={casal}>
      <div className={`${styles.app} ${styles.acento}`} data-visual={preferencias.visual} data-acento={preferencias.acento} data-aba={aba}>
        <MenuDoApp base={base} atual={aba} mes={mes !== hoje.slice(0, 7) ? mes : undefined} empresa={empresa.nome} voltar={voltar} />
        <TrocaDeTela>
          {voltar && <AvisoVisaoDoCliente nome={empresa.nome} voltar={voltar.href} />}
          {aba === 'inicio' && (
            <Inicio req={req} loja={loja} empresa={empresa.nome} mes={mes} tipo={parametroDaBusca(props, 'tipo')} base={base} preferencias={preferencias} casal={casal} />
          )}
          {aba === 'assistente' && (
            <>
              <Topo titulo="Assistente" empresa={empresa.nome} />
              <Assistente loja={loja} hoje={hoje} configurado={assistenteConfigurado()} />
            </>
          )}
          {aba === 'planilha' && <Planilha req={req} loja={loja} empresa={empresa.nome} mes={mes} periodo={periodo} base={base} casal={casal} />}
          {aba === 'ajustes' && (
            <>
              <Topo titulo="Ajustes" empresa={empresa.nome} />
              <Ajustes inicial={preferencias} conta={conta ? { email: conta.email, emailSolicitado: conta.emailSolicitado } : null}
                casal={casal?.eu != null ? { loja, casal, convite } : null} />
            </>
          )}
        </TrocaDeTela>
      </div>
      </ProvedorDoCasal>
    </ModeloDoPainel>
  )
}
