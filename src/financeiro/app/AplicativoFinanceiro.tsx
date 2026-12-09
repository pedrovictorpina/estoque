import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { hojeEmBrasilia } from '../../acessos/datas'
import { AvisoVisaoDoCliente, Voltar } from '../../clientes/GradeDeClientes'
import { idDaRota, ModeloDoPainel, parametroDaBusca } from '../../clientes/ModeloDoPainel'
import { isDev } from '../../lojas/collections'
import { lojasComModulo } from '../../lojas/modulos'
import Ajustes from './Ajustes'
import Assistente from './Assistente'
import { assistenteConfigurado } from './assistente-servidor'
import { abasDoApp, enderecoDoApp, MenuDoApp, Topo } from './Comuns'
import { mesValido } from './dados'
import { Inicio } from './Inicio'
import { periodosDaPlanilha, Planilha } from './Planilha'
import { cookieDasPreferencias, lerPreferencias } from './preferencias'
import styles from './aplicativo.module.css'

/** /admin/financeiro/lojas/:id — o aplicativo financeiro como o cliente usa, com as abas no rodapé. */
export default async function AplicativoFinanceiro(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Ffinanceiro')
  const loja = idDaRota(props)
  const liberadas = await lojasComModulo(req.payload, req.user, 'financeiro', req)
  if (!loja || (liberadas !== 'todas' && !liberadas.includes(loja))) notFound()
  const empresa = await req.payload.findByID({ collection: 'tenants', id: loja, depth: 0, overrideAccess: true, req, disableErrors: true, select: { nome: true } })
  if (!empresa) notFound()

  const hoje = hojeEmBrasilia()
  const aba = abasDoApp.find(({ id }) => id === parametroDaBusca(props, 'aba'))?.id ?? 'inicio'
  const pedido = parametroDaBusca(props, 'mes')
  const mes = mesValido(pedido) ? pedido : hoje.slice(0, 7)
  const periodo = periodosDaPlanilha.find((opcao) => String(opcao) === parametroDaBusca(props, 'periodo')) ?? 3
  const preferencias = lerPreferencias((await cookies()).get(cookieDasPreferencias)?.value)
  const base = `/admin/financeiro/lojas/${loja}`
  const dev = isDev(req.user)
  const conta = !dev && aba === 'ajustes'
    ? await req.payload.findByID({ collection: 'users', id: req.user.id, depth: 0, overrideAccess: true, req, select: { email: true, emailSolicitado: true } })
    : null

  return (
    <ModeloDoPainel props={props}>
      <div className={`${styles.app} ${styles.acento}`} data-visual={preferencias.visual} data-acento={preferencias.acento} data-aba={aba}>
        {dev ? <AvisoVisaoDoCliente nome={empresa.nome} voltar={`/admin/financeiro/clientes/${loja}`} /> : <Voltar />}
        {aba === 'inicio' && (
          <Inicio req={req} loja={loja} empresa={empresa.nome} mes={mes} tipo={parametroDaBusca(props, 'tipo')} base={base} preferencias={preferencias} />
        )}
        {aba === 'assistente' && (
          <>
            <Topo titulo="Assistente" empresa={empresa.nome} />
            <Assistente loja={loja} hoje={hoje} configurado={assistenteConfigurado()} />
          </>
        )}
        {aba === 'planilha' && <Planilha req={req} loja={loja} empresa={empresa.nome} mes={mes} periodo={periodo} base={base} />}
        {aba === 'ajustes' && (
          <>
            <Topo titulo="Ajustes" empresa={empresa.nome} />
            <Ajustes inicial={preferencias} conta={conta ? { email: conta.email, emailSolicitado: conta.emailSolicitado } : null} />
          </>
        )}
        {preferencias.visual === 'meu-mes' && aba !== 'inicio' && <div className={styles.utilitarios}>
          <Link className={styles.ajustesAtalho} href={enderecoDoApp(base, { aba: aba === 'ajustes' ? undefined : 'ajustes', mes })}>{aba === 'ajustes' ? 'Voltar ao Meu Mês' : 'Ajustes'}</Link>
        </div>}
        <MenuDoApp simplificado={preferencias.visual === 'meu-mes'} base={base} atual={aba} mes={mes !== hoje.slice(0, 7) ? mes : undefined} />
      </div>
    </ModeloDoPainel>
  )
}
