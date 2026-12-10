import { notFound, redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isDev } from '../lojas/collections'
import { planosDoModulo, planosPorId } from '../planos/servidor'
import { contasAguardando } from './contas'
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
  // ?conta=<id>: liberar uma conta criada pelo convite, que ainda não tem empresa.
  const contaId = Number(parametroDaBusca(props, 'conta'))
  const conta = Number.isSafeInteger(contaId) && contaId > 0
    ? (await contasAguardando(req)).find(({ id }) => id === contaId)
    : undefined

  return (
    <ModeloDoPainel props={props}>
      <Voltar />
      <header className={styles.cabecalho}>
        <div>
          <h1>Novo cliente</h1>
          <p>{conta ? `Libere o acesso de ${conta.email}: cadastre a empresa e escolha o que ela usa.` : 'Cadastre a empresa, escolha o que ela usa e já envie o primeiro acesso.'}</p>
        </div>
      </header>
      <FormularioNovoCliente conta={conta && { id: conta.id, email: conta.email }} origem={modulo} planosEstoque={planosDoModulo(planos, 'estoque')} planosFinanceiro={planosDoModulo(planos, 'financeiro')} />
    </ModeloDoPainel>
  )
}
