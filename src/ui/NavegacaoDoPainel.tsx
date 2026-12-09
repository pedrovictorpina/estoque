import { cookies } from 'next/headers'
import type { Payload, PayloadRequest } from 'payload'

import { buscaDoPainel } from '../clientes/inicio-dados'
import { isDev } from '../lojas/collections'
import MenuDoPainel from './MenuDoPainel'

/** Navegação do Dev: menu lateral no computador e barra de abas no celular. O cliente segue com o cabeçalho e o MinhasLojas. */
export default async function NavegacaoDoPainel({ payload, user }: { payload: Payload; user: PayloadRequest['user'] }) {
  if (!isDev(user)) return null
  const recolhido = (await cookies()).get('menu-recolhido')?.value === '1'
  return <MenuDoPainel busca={await buscaDoPainel(payload, user)} recolhidoInicial={recolhido} />
}
