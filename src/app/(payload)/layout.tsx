import config from '@payload-config'
import '@payloadcms/next/css'
import '@/ui/interface.css'
import '@/ui/ios-escuro.css'
import '@/ui/tema-painel.css'
import '@/ui/sistema-painel.css'
import '@/ui/dialogos-painel.css'
import '@/ui/tabelas-painel.css'
import '@/ui/login-painel.css'
import '@/ui/vidro.css'
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts'
import type { Viewport } from 'next'
import type { ServerFunctionClient } from 'payload'
import type { ReactNode } from 'react'

import AvisoDeAtualizacao from '@/ui/AvisoDeAtualizacao'
import LuzDoVidro from '@/ui/LuzDoVidro'
import MarcaNasTelasDeSenha from '@/ui/MarcaNasTelasDeSenha'
import SenhasDoPainel from '@/ui/SenhasDoPainel'
import TemaDoPainel from '@/ui/TemaDoPainel'
import VersaoDoSistema from '@/ui/VersaoDoSistema'

import { importMap } from './admin/importMap'

export const viewport: Viewport = {
  viewportFit: 'cover',
  // Telas de aplicativo: sem pinça nem zoom automático ao tocar num campo, que desalinhavam o menu e a navegação.
  maximumScale: 1,
  userScalable: false,
}

const serverFunction: ServerFunctionClient = async (args) => {
  'use server'
  return handleServerFunctions({ ...args, config, importMap })
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      {children}
      <VersaoDoSistema nome="Estoque" />
      <SenhasDoPainel />
      <TemaDoPainel />
      <MarcaNasTelasDeSenha />
      <LuzDoVidro />
      <AvisoDeAtualizacao />
    </RootLayout>
  )
}
