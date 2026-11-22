'use client'

import { useAuth } from '@payloadcms/ui'
import type { User } from '@/payload-types'

import styles from './perfil-no-cabecalho.module.css'

export default function PerfilNoCabecalho() {
  const { user } = useAuth<User>()
  if (!user || (user.role !== 'dev' && user.role !== 'admin')) return null

  return <span className={styles.perfil}>Perfil {user.role === 'dev' ? 'Dev' : 'Dono da loja'}</span>
}
