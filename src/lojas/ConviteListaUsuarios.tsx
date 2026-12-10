import type { BeforeListServerProps } from 'payload'

import { isDev } from '../acessos/papeis'
import ConviteCliente from './ConviteCliente'
import styles from './convite-cliente.module.css'

export default function ConviteListaUsuarios({ user }: BeforeListServerProps) {
  if (!user || !isDev(user)) return null

  return (
    <div className={styles.listAction}>
      <ConviteCliente gerenciar />
    </div>
  )
}
