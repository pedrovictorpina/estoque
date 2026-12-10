import { postgresAdapter } from '@payloadcms/db-postgres'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { s3Storage } from '@payloadcms/storage-s3'
import { pt } from '@payloadcms/translations/languages/pt'
import { resolve } from 'node:path'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { HistoricoAcessos } from './acessos/collection'
import { Convites } from './convites/collection'
import { inviteOrigins } from './convites/server'
import { MovimentacoesEstoque } from './estoque/collection'
import { LancamentosFinanceiros } from './financeiro/collection'
import { Categorias, FotosProdutos, Products, Tenants, Users } from './lojas/collections'
import { isDev } from './acessos/papeis'
import { bucketDasFotos } from './lojas/fotos-storage'
import { textosDoPainel } from './painel-idioma'
import { Planos } from './planos/collection'

const conexaoDoBanco = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || ''
const bancoLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(conexaoDoBanco)

// No Render, sem domínio próprio, vale o endereço .onrender.com do serviço.
const serverURL = process.env.NEXT_PUBLIC_SERVER_URL || process.env.RENDER_EXTERNAL_URL

export default buildConfig({
  admin: {
    user: Users.slug,
    // O padrão do Payload ("MMMM do yyyy, h:mm a") sai como "dezembro 10º 2026, 12:58 PM".
    dateFormat: "d 'de' MMMM 'de' yyyy, HH:mm",
    // Os cartões de coleções só servem ao Dev; o cliente usa o MinhasLojas.
    dashboard: {
      widgets: [],
      defaultLayout: ({ req }) => (isDev(req.user) ? [{ widgetSlug: 'collections', width: 'full' }] : []),
    },
    components: {
      beforeLogin: ['/ui/MarcaDoPainel#CabecalhoDoLogin', '/ui/OpcoesDoLogin'],
      graphics: { Logo: '/ui/MarcaDoPainel#LogoDoPainel', Icon: '/ui/MarcaDoPainel#IconeDoPainel' },
      actions: ['/ui/PerfilNoCabecalho'],
      beforeDashboard: ['/clientes/InicioDoDev', '/lojas/PainelClientes', '/lojas/MinhasLojas'],
      Nav: '/ui/NavegacaoDoPainel',
      providers: ['/acessos/primeiro-acesso/ExigirSenhaNova'],
      views: {
        estoque: { Component: '/estoque/painel/PainelEstoque', path: '/estoque', exact: true },
        estoqueCliente: { Component: '/estoque/painel/OpcoesEstoque', path: '/estoque/clientes/:id', exact: true },
        financeiro: { Component: '/financeiro/PainelFinanceiro', path: '/financeiro', exact: true },
        financeiroCliente: { Component: '/financeiro/OpcoesFinanceiro', path: '/financeiro/clientes/:id', exact: true },
        financeiroApp: { Component: '/financeiro/app/AplicativoFinanceiro', path: '/financeiro/lojas/:id', exact: true },
        novoCliente: { Component: '/clientes/NovoCliente', path: '/clientes/novo', exact: true },
        primeiroAcesso: { Component: '/acessos/primeiro-acesso/PrimeiroAcesso', path: '/primeiro-acesso', exact: true },
      },
    },
    importMap: {
      baseDir: resolve('src'),
    },
  },
  collections: [Users, Tenants, Products, Categorias, FotosProdutos, Convites, HistoricoAcessos, MovimentacoesEstoque, LancamentosFinanceiros, Planos],
  // Com o Nuxt na frente, NEXT_PUBLIC_SERVER_URL é o endereço dele; o do próprio serviço continua aceito.
  csrf: [...new Set([...inviteOrigins(serverURL), ...inviteOrigins(process.env.RENDER_EXTERNAL_URL)])],
  db: postgresAdapter({
    // No Render, DATABASE_URL pode ser a conexão -pooler do Neon: as migrações rodam no build, pela direta (ver render.yaml).
    pool: { connectionString: conexaoDoBanco },
    // O push do Payload altera o schema sem migração: só no banco local, nunca no Neon (ex.: npm run dev:prod).
    push: bancoLocal,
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
    // Com o bucket do Neon (variáveis AWS_* do `neon env pull`), as fotos saem do disco; sem ele, ficam em PRODUCT_MEDIA_DIR.
    s3Storage({
      enabled: Boolean(bucketDasFotos),
      alwaysInsertFields: true, // a coluna _objectKey existe com ou sem bucket: o schema e as migrações não mudam por ambiente
      collections: { 'fotos-produtos': true },
      bucket: bucketDasFotos ?? '',
      config: { forcePathStyle: true },
    }),
    multiTenantPlugin({
      collections: {
        'lancamentos-financeiros': {},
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
