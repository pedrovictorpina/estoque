import { cookies } from 'next/headers'
import { createLocalReq, type Payload, type PayloadRequest } from 'payload'

import { contasAguardando } from '../clientes/contas'
import { buscaDoPainel } from '../clientes/inicio-dados'
import { isDev } from '../lojas/collections'
import MenuDoPainel from './MenuDoPainel'

/** Navegação do Dev: menu lateral no computador e barra de abas no celular. O cliente segue com o cabeçalho e o MinhasLojas. */
export default async function NavegacaoDoPainel({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (!isDev(user)) return null
  const recolhido = (await cookies()).get('menu-recolhido')?.value === '1'
  const req = await createLocalReq({ user: user ?? undefined }, payload)
  const [busca, aguardando] = await Promise.all([buscaDoPainel(payload, user), contasAguardando(req)])
  return <MenuDoPainel busca={busca} recolhidoInicial={recolhido} aprovacoes={aguardando.length} />
}
