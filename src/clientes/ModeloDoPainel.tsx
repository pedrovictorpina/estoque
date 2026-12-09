import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import styles from './clientes.module.css'

/** Moldura padrão das telas próprias do painel (menu lateral, cabeçalho e margens). */
export function ModeloDoPainel({ props, children, livre = false }: { props: AdminViewServerProps; children: ReactNode; livre?: boolean }) {
  const { initPageResult, searchParams } = props
  // Senha inicial do Dev: antes de qualquer tela, o cliente cria a dele (o ExigirSenhaNova cobre as telas do Payload).
  if (!livre && initPageResult.req.user?.trocarSenha) {
    const segmentos = props.params?.segments
    const busca = new URLSearchParams(Object.entries(searchParams ?? {}).flatMap(([chave, valor]) => [valor].flat().filter((v): v is string => typeof v === 'string').map((v) => [chave, v])))
    const aqui = `/admin/${[segmentos ?? []].flat().join('/')}${busca.size ? `?${busca}` : ''}`
    redirect(`/admin/primeiro-acesso?voltar=${encodeURIComponent(aqui)}`)
  }
  const { req, locale, permissions, visibleEntities } = initPageResult
  return (
    <DefaultTemplate i18n={req.i18n} locale={locale} params={props.params} payload={req.payload} permissions={permissions}
      req={req} searchParams={searchParams} user={props.user} visibleEntities={visibleEntities} viewActions={props.viewActions}>
      <Gutter className={styles.pagina}>{children}</Gutter>
    </DefaultTemplate>
  )
}

/** Último segmento numérico da rota, como o 13 de /admin/financeiro/clientes/13. */
export function idDaRota(props: AdminViewServerProps): number | undefined {
  const segmentos = props.params?.segments
  const ultimo = Array.isArray(segmentos) ? segmentos.at(-1) : segmentos
  const id = Number(ultimo)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

export function parametroDaBusca(props: AdminViewServerProps, nome: string): string {
  const valor = props.searchParams?.[nome]
  return typeof valor === 'string' ? valor.trim().slice(0, 100) : ''
}
