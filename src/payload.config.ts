import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { pt } from '@payloadcms/translations/languages/pt'
import { resolve } from 'node:path'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { HistoricoAcessos } from './acessos/collection'
import { Convites } from './convites/collection'
import { inviteOrigins } from './convites/server'
import { MovimentacoesEstoque } from './estoque/collection'
import { Categorias, FotosProdutos, isDev, Products, Tenants, Users } from './lojas/collections'
import { textosDoPainel } from './painel-idioma'

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL

export default buildConfig({
  admin: {
    user: Users.slug,
    components: {
      beforeLogin: ['/ui/MarcaDoPainel#CabecalhoDoLogin', '/ui/OpcoesDoLogin'],
      graphics: { Logo: '/ui/MarcaDoPainel#LogoDoPainel', Icon: '/ui/MarcaDoPainel#IconeDoPainel' },
      actions: ['/ui/PerfilNoCabecalho'],
      beforeDashboard: ['/lojas/PainelClientes', '/lojas/MinhasLojas'],
      beforeNavLinks: ['/estoque/LinkEstoque'],
      views: { estoque: { Component: '/estoque/painel/PainelEstoque', path: '/estoque' } },
    },
    importMap: {
      baseDir: resolve('src'),
    },
  },
  collections: [Users, Tenants, Products, Categorias, FotosProdutos, Convites, HistoricoAcessos, MovimentacoesEstoque],
  csrf: inviteOrigins(serverURL),
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '' },
  }),
  i18n: {
    fallbackLanguage: 'pt',
    supportedLanguages: { pt },
    translations: { pt: textosDoPainel },
  },
  secret: process.env.PAYLOAD_SECRET || '',
  serverURL,
  sharp,
  upload: { limits: { fileSize: 20 * 1024 * 1024 } },
  typescript: {
    outputFile: resolve('src/payload-types.ts'),
  },
  plugins: [
    multiTenantPlugin({
      collections: {
        categorias: { tenantFieldOverrides: { access: { update: () => false } } },
        'fotos-produtos': { tenantFieldOverrides: { access: { update: () => false } } },
        products: {
          tenantFieldOverrides: {
            access: { update: ({ req }) => isDev(req.user) },
          },
        },
      },
      userHasAccessToAllTenants: isDev,
      i18n: {
        translations: {
          pt: {
            'assign-tenant-button-label': 'Vincular loja',
            'assign-tenant-modal-title': 'Vincular loja a “{{title}}”',
            'field-assignedTenant-label': 'Loja vinculada',
            'nav-tenantSelector-label': 'Filtrar por loja',
          },
        },
      },
      tenantsArrayField: { includeDefaultField: false },
      cleanupAfterTenantDelete: false,
    }),
  ],
})
