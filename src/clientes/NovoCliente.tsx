import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isDev } from '../lojas/collections'
import { planosDoModulo, planosPorId } from '../planos/servidor'
import FormularioNovoCliente from './FormularioNovoCliente'
import { Voltar } from './GradeDeClientes'
import { ModeloDoPainel, parametroDaBusca } from './ModeloDoPainel'
import styles from './clientes.module.css'

/** /admin/clientes/novo — o Dev cadastra a empresa, os módulos com plano e valor e o login do cliente. */
export default async function NovoCliente(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  if (!req.user) redirect('/admin/login')
  if (!isDev(req.user)) notFound()
  const planos = await planosPorId(req.payload, req)
  const modulo = parametroDaBusca(props, 'modulo') === 'estoque' ? 'estoque' : 'financeiro'

  return (
    <ModeloDoPainel props={props}>
      <Voltar />
      <header className={styles.cabecalho}>
        <div>
          <h1>Novo cliente</h1>
          <p>Cadastre a empresa, escolha o que ela usa e já envie o primeiro acesso.</p>
        </div>
      </header>
      <FormularioNovoCliente origem={modulo} planosEstoque={planosDoModulo(planos, 'estoque')} planosFinanceiro={planosDoModulo(planos, 'financeiro')} />
    </ModeloDoPainel>
  )
}
