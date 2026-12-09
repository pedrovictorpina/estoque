'use client'

import { useAuth } from '@payloadcms/ui'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

import type { User } from '@/payload-types'
import { rotaDoPrimeiroAcesso } from './destino'

const livres = [rotaDoPrimeiroAcesso, '/admin/logout', '/admin/login']

/** Quem entrou com a senha inicial do Dev cria a própria antes de usar qualquer tela do painel. */
export default function ExigirSenhaNova({ children }: { children: ReactNode }) {
  const { user } = useAuth<User>()
  const caminho = usePathname()
  const busca = useSearchParams()
  const router = useRouter()
  const precisa = Boolean(user?.trocarSenha) && !livres.some((rota) => caminho.startsWith(rota))

  useEffect(() => {
    if (!precisa) return
    const atual = `${caminho}${busca.size ? `?${busca}` : ''}`
    router.replace(`${rotaDoPrimeiroAcesso}?voltar=${encodeURIComponent(atual)}`)
  }, [precisa, caminho, busca, router])

  return precisa ? null : children
}
