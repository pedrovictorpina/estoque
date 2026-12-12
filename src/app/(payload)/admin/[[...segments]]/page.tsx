import config from '@payload-config'
import { generatePageMetadata, RootPage } from '@payloadcms/next/views'

import { metadadosDoApp } from '@/ui/pwa'

import { importMap } from '../importMap'

type AdminProps = {
  params: Promise<{ segments: string[] }>
  searchParams: Promise<Record<string, string | string[]>>
}

export async function generateMetadata({ params, searchParams }: AdminProps) {
  const [metadados, { segments }] = await Promise.all([generatePageMetadata({ config, params, searchParams }), params])
  return { ...metadados, ...metadadosDoApp(segments, metadados.icons) }
}

export default function Admin({ params, searchParams }: AdminProps) {
  return RootPage({ config, params, searchParams, importMap })
}
