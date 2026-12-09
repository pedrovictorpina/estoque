import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { ModeloDoPainel, parametroDaBusca } from '../../clientes/ModeloDoPainel'
import { destinoSeguro } from './destino'
import FormularioPrimeiroAcesso from './FormularioPrimeiroAcesso'

/** /admin/primeiro-acesso — o cliente troca a senha inicial que recebeu do Dev pela dele. */
export default function PrimeiroAcesso(props: AdminViewServerProps) {
  const { user } = props.initPageResult.req
  const voltar = destinoSeguro(parametroDaBusca(props, 'voltar'))
  if (!user) redirect('/admin/login')
  if (!user.trocarSenha) redirect(voltar)
  return (
    <ModeloDoPainel props={props} livre>
      <FormularioPrimeiroAcesso email={user.email} voltar={voltar} />
    </ModeloDoPainel>
  )
}
