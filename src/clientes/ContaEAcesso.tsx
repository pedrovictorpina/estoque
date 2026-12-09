import Link from 'next/link'

import { estadoDoAcesso } from '../acessos/datas'
import EditorDeAcesso from '../acessos/ui/EditorDeAcesso'
import ContaDoCliente from './ContaDoCliente'
import type { lojasComContas } from './contas'
import styles from './clientes.module.css'

type Conta = Awaited<ReturnType<typeof lojasComContas>>[number]['conta']

/** E-mail, senha e acesso ao painel da conta vinculada à empresa. */
export default function ContaEAcesso({ conta }: { conta: Conta }) {
  if (!conta) {
    return (
      <section className={styles.conta}>
        <h2 className={styles.subtitulo}>Conta do cliente</h2>
        <p className={styles.ajuda}>Nenhuma conta está vinculada a esta empresa, então ninguém consegue entrar no painel dela.</p>
        <div className={styles.acoes}><Link className={styles.primario} href="/admin/collections/users/create">Criar conta do cliente</Link></div>
      </section>
    )
  }
  return (
    <>
      <ContaDoCliente id={conta.id} email={conta.email} emailSolicitado={conta.emailSolicitado ?? null} />
      <EditorDeAcesso id={String(conta.id)} inicial={estadoDoAcesso(conta)} />
    </>
  )
}
