import { estadoDoAcesso } from '../acessos/datas'
import EditorDeAcesso from '../acessos/ui/EditorDeAcesso'
import CompartilharPrimeiroAcesso from './CompartilharPrimeiroAcesso'
import ContaDoCliente from './ContaDoCliente'
import type { clienteDaLoja } from './contas'

type Cliente = NonNullable<Awaited<ReturnType<typeof clienteDaLoja>>>

/** Primeiro acesso, e-mail, senha e acesso ao painel da conta vinculada à empresa. */
export default function ContaEAcesso({ cliente: { loja, conta }, modulo }: { cliente: Cliente; modulo: 'estoque' | 'financeiro' }) {
  // O primeiro acesso fica sempre na mesma posição: criar a conta não apaga a mensagem recém-gerada.
  return (
    <>
      <CompartilharPrimeiroAcesso loja={{ id: loja.id, nome: loja.nome }} modulo={modulo}
        conta={conta && { id: conta.id, email: conta.email, trocarSenha: conta.trocarSenha }} />
      {conta && <ContaDoCliente id={conta.id} email={conta.email} emailSolicitado={conta.emailSolicitado ?? null} />}
      {conta && <EditorDeAcesso id={String(conta.id)} inicial={estadoDoAcesso(conta)} />}
    </>
  )
}
