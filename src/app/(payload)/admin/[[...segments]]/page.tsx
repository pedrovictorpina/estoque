import config from '@payload-config'
import { generatePageMetadata, RootPage } from '@payloadcms/next/views'

import { importMap } from '../importMap'

type AdminProps = {
  params: Promise<{ segments: string[] }>
  searchParams: Promise<Record<string, string | string[]>>
}

export function generateMetadata({ params, searchParams }: AdminProps) {
  return generatePageMetadata({ config, params, searchParams })
}

export default function Admin({ params, searchParams }: AdminProps) {
  return RootPage({ config, params, searchParams, importMap })
}
