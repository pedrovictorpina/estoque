import { tenantsArrayField } from '@payloadcms/plugin-multi-tenant/fields'
import { randomUUID } from 'node:crypto'

import { Forbidden, ValidationError, type Access, type CollectionBeforeValidateHook, type CollectionConfig, type Field, type PayloadRequest } from 'payload'

import { pastaDasFotos, tiposDeFoto } from './fotos-storage'

import { filtrarSessoesBloqueadas, funcionarioComAcesso, verificarLogin, verificarRenovacaoDaSessao } from '../acessos/autenticacao'
import { esquecerAoSair, esquecerAoTrocarSenha, estrategiaAcessoLembrado, lembrarAoEntrar, senhaPropriaCriada } from '../acessos/lembrar-acesso'
import { camposDeCobranca } from '../planos/cobranca'
import { campoFinanceiro, registrarAtivacao } from '../financeiro/assinatura'
import { acessoDoModulo, exigirModulo, podeCriarNoModulo } from './modulos'
import { auditarAlteracaoDeProduto, auditarExclusaoDeProduto, definirSkuDoProduto, skuValido, travarOperacaoDoProduto } from '../estoque/movimentacoes'

const colunasProdutos = ['nome', 'sku', 'precoCentavos', 'estoque', 'publicado']

export function isDev(user: PayloadRequest['user']): boolean {
  return user?.collection === 'users' && user.role === 'dev'
}

const devOnly = ({ req }: { req: PayloadRequest }): boolean => isDev(req.user)
const staffOnly: Access = ({ req }) => funcionarioComAcesso(req)
const ownAccountOrDev: Access = async ({ req }) => {
  if (isDev(req.user)) return true
  if (req.user?.collection !== 'users' || !await funcionarioComAcesso(req)) return false
  return { id: { equals: req.user.id } }
}

// Produtos, categorias e imagens só existem para clientes com o módulo de loja.
const acessoDaLoja = { create: podeCriarNoModulo('loja'), read: acessoDoModulo('loja'), update: acessoDoModulo('loja'), delete: acessoDoModulo('loja') }
const comLoja = (data: Partial<{ usaLoja: boolean | null }> | undefined) => data?.usaLoja !== false

const lojasDoUsuario = tenantsArrayField({ arrayFieldAccess: { create: devOnly, update: devOnly } })

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Usuário', plural: 'Usuários' },
  auth: { useSessions: true, strategies: [estrategiaAcessoLembrado] },
  forceSelect: { role: true, acessoLimitado: true, acessoSuspenso: true },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'createdAt', 'acessoAte'],
    components: {
      beforeList: ['/lojas/ConviteListaUsuarios'],
      beforeListTable: ['/acessos/ui/FiltroDeAcesso'],
    },
  },
  access: {
    admin: ({ req }) => funcionarioComAcesso(req),
    create: devOnly,
    read: ownAccountOrDev,
    update: ownAccountOrDev,
    delete: devOnly,
    unlock: devOnly,
  },
  hooks: {
    beforeLogin: [verificarLogin],
    afterLogin: [lembrarAoEntrar],
    afterLogout: [esquecerAoSair],
    beforeChange: [esquecerAoTrocarSenha, senhaPropriaCriada],
    afterRead: [filtrarSessoesBloqueadas],
    refresh: [verificarRenovacaoDaSessao],
    beforeValidate: [
      ({ operation, req }) => {
        // O cadastro público do primeiro usuário do Payload ignora a access rule de create.
        if (operation === 'create' && req.payloadAPI !== 'local' && !isDev(req.user)) {
          throw new Forbidden(req.t)
        }
      },
    ],
  },
  fields: [
    {
      // Resumos dos cookies de "Manter conectado"; nunca expostos pela API.
      name: 'acessosLembrados', type: 'array', admin: { hidden: true },
      access: { create: () => false, read: () => false, update: () => false },
      fields: [
        { name: 'hash', type: 'text', required: true },
        { name: 'expiraEm', type: 'date', required: true },
      ],
    },
    {
      name: 'lojasDoCliente',
      type: 'ui',
      admin: { components: { Field: '/lojas/DetalhesPainel#LojasDoCliente' } },
    },
    {
      name: 'controleDeAcesso',
      type: 'ui',
      admin: { components: { Field: '/acessos/ui/ControleDeAcesso' } },
    },
    {
      name: 'acessoLimitado', label: 'Limitar acesso ao painel', type: 'checkbox', defaultValue: false,
      access: { create: () => false, update: () => false, read: devOnly },
      admin: { condition: () => false },
    },
    {
      name: 'acessoAte', label: 'Acesso até', type: 'text', index: true,
      access: { create: () => false, update: () => false, read: devOnly },
      admin: { condition: () => false, components: { Cell: '/acessos/ui/CelulaAcesso' } },
    },
    {
      name: 'acessoSuspenso', label: 'Acesso suspenso', type: 'checkbox', defaultValue: false,
      access: { create: () => false, update: () => false, read: devOnly },
      admin: { condition: () => false },
    },
    {
      // Senha inicial criada pelo Dev: o cliente cria a dele no primeiro acesso (/admin/primeiro-acesso).
      name: 'trocarSenha', label: 'Precisa criar a própria senha', type: 'checkbox', defaultValue: false,
      // O cliente só desmarca junto com uma senha nova (ver senhaPropriaCriada).
      access: { create: devOnly, update: ({ req, data, siblingData }) => isDev(req.user) || (siblingData?.trocarSenha === false && Boolean(data?.password)) },
      admin: { condition: () => false },
    },
    {
      // Pedido de troca de e-mail feito pelo próprio cliente no app financeiro; o Dev confirma.
      name: 'emailSolicitado', label: 'Novo e-mail pedido pelo cliente', type: 'email',
      access: { create: () => false, update: devOnly, read: devOnly },
      admin: { condition: () => false },
    },
    {
      name: 'role',
      label: 'Papel',
      type: 'select',
      required: true,
      defaultValue: 'admin',
      options: [
        { label: 'Admin da loja', value: 'admin' },
        { label: 'Dev da plataforma', value: 'dev' },
      ],
      access: { create: devOnly, update: devOnly },
    },
    {
      ...lojasDoUsuario,
      label: 'Lojas vinculadas à conta',
      labels: { singular: 'Loja', plural: 'Lojas' },
      fields: lojasDoUsuario.fields.map((field) =>
        field.type === 'relationship' ? { ...field, label: 'Loja' } : field,
      ),
    },
  ],
}

function validarImagemDaLoja(semLoja: string, invalida: string, quadrada: boolean) {
  return async (value: unknown, { id, req }: { id?: number | string; req: PayloadRequest }) => {
    if (value == null) return true
    const fotoId = idDoVinculo(value)
    const lojaId = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id
    if (!fotoId || !Number.isSafeInteger(fotoId) || !lojaId || !Number.isSafeInteger(lojaId)) return semLoja

    const { docs: [foto] } = await req.payload.find({
      collection: 'fotos-produtos', depth: 0, limit: 1, overrideAccess: true, req,
      select: { width: true, height: true },
      where: { id: { equals: fotoId }, tenant: { equals: lojaId } },
    })
    return Boolean(foto?.width && foto.width > 0 && (!quadrada || foto.width === foto.height)) || invalida
  }
}

const camposDaLoja: Field[] = [
    { name: 'nome', label: 'Nome', type: 'text', required: true, maxLength: 100 },
    {
      name: 'slug',
      label: 'Endereço da vitrine',
      type: 'text',
      required: true,
      unique: true,
      maxLength: 80,
      admin: { description: 'Personalize o final do link da loja. Ao mudar o endereço, links antigos deixam de funcionar.' },
      validate: (value: unknown) =>
        (typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) ||
        'Use até 80 caracteres, com letras minúsculas, números e hífens entre as palavras.',
    },
    { name: 'descricao', label: 'Descrição', type: 'textarea', maxLength: 500 },
    {
      name: 'logo', label: 'Logotipo da loja', type: 'upload', relationTo: 'fotos-produtos',
      admin: { components: { Field: '/lojas/marca-admin/CampoLogo' } },
      validate: validarImagemDaLoja('Envie um logotipo quadrado para esta loja depois de salvá-la.', 'Escolha um logotipo quadrado da própria loja.', true),
    },
    {
      name: 'imagemDeFundo', label: 'Imagem de fundo', type: 'upload', relationTo: 'fotos-produtos',
      admin: { components: { Field: '/lojas/marca-admin/CampoImagemDeFundo' } },
      validate: validarImagemDaLoja('Envie a imagem de fundo depois de salvar a loja.', 'Escolha uma imagem da própria loja.', false),
    },
    {
      name: 'logoUrl',
      label: 'URL do logotipo',
      type: 'text',
      maxLength: 2048,
      validate: (value: unknown) => {
        if (value == null || value === '') return true
        const url = typeof value === 'string' && value.length <= 2048 ? URL.parse(value) : null
        return (
          (url?.protocol === 'https:' && !url.username && !url.password) ||
          'Informe uma URL HTTPS válida para o logotipo.'
        )
      },
    },
    {
      name: 'cor',
      label: 'Cor da loja',
      type: 'text',
      required: true,
      defaultValue: '#155e53',
      admin: { components: { Field: '/lojas/marca-admin/CampoCor' } },
      validate: (value: unknown) =>
        (typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)) ||
        'Informe a cor em hexadecimal, por exemplo #155e53.',
    },
    {
      name: 'corSecundaria', label: 'Cor secundária', type: 'text',
      admin: { components: { Field: '/lojas/marca-admin/CampoCor' } },
      validate: (value: unknown) =>
        value == null || value === '' || (typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)) ||
        'Informe a cor secundária em hexadecimal, por exemplo #B8860B.',
    },
    {
      name: 'camposPaleta', type: 'ui',
      admin: { components: { Field: '/lojas/marca-admin/CamposPaleta' } },
    },
    {
      name: 'tema',
      label: 'Tema',
      type: 'select',
      required: true,
      defaultValue: 'automatico',
      options: [
        { label: 'Claro', value: 'claro' },
        { label: 'Escuro', value: 'escuro' },
        { label: 'Automático', value: 'automatico' },
      ],
    },
    {
      name: 'vitrineAtiva',
      label: 'Vitrine ativa',
      type: 'checkbox',
      defaultValue: false,
    },
]

// Os agrupamentos são apenas visuais: todos os campos continuam no nível da loja,
// preservando os caminhos usados pelo formulário, pela prévia e pela vitrine.
const [nomeLoja, enderecoLoja, descricaoLoja, logotipoLoja, imagemDeFundo, urlLogotipo,
  corPrincipal, corSecundaria, paletasDaLoja, modoDaLoja, lojaAtiva] = camposDaLoja

const dadosOrganizados: Field[] = [
  {
    type: 'collapsible', label: 'Informações da loja', admin: { initCollapsed: false },
    fields: [nomeLoja, descricaoLoja],
  },
  {
    type: 'collapsible', label: 'Logotipo', admin: { initCollapsed: false, condition: comLoja },
    fields: [logotipoLoja, urlLogotipo],
  },
  {
    type: 'collapsible', label: 'Aparência da loja', admin: { initCollapsed: false, condition: comLoja },
    fields: [
      paletasDaLoja, corPrincipal, corSecundaria, imagemDeFundo,
      {
        name: 'fonteDaLoja', label: 'Estilo das fontes', type: 'select', defaultValue: 'classica',
        options: [
          { label: 'Clássica', value: 'classica' },
          { label: 'Moderna', value: 'moderna' },
          { label: 'Editorial', value: 'editorial' },
          { label: 'Acolhedora', value: 'acolhedora' },
          { label: 'Contemporânea', value: 'contemporanea' },
        ],
        admin: { description: 'Escolha uma combinação de fontes para os títulos e textos da loja.' },
      },
      modoDaLoja,
    ],
  },
  {
    type: 'collapsible', label: 'Endereço e publicação', admin: { initCollapsed: false, condition: comLoja },
    fields: [enderecoLoja, lojaAtiva],
  },
]

export const Tenants: CollectionConfig = {
  slug: 'tenants',
  labels: { singular: 'Loja', plural: 'Lojas' },
  admin: {
    useAsTitle: 'nome',
    defaultColumns: ['nome', 'slug', 'vitrineAtiva'],
  },
  access: {
    create: devOnly,
    read: staffOnly,
    update: staffOnly,
    delete: () => false,
  },
  hooks: { beforeValidate: [enderecoSemVitrine], beforeChange: [registrarAtivacao] },
  fields: [{
    name: 'linkDaVitrine', type: 'ui',
    admin: { condition: comLoja, components: { Field: '/lojas/DetalhesPainel#LinkDaVitrine' } },
  }, {
    name: 'previaDaVitrine', type: 'ui',
    admin: { condition: comLoja, components: { Field: '/lojas/marca-admin/PreviaDaLoja' } },
  }, {
    type: 'tabs',
    tabs: [
      { label: 'Dados da loja', fields: dadosOrganizados },
      {
        label: 'Produtos',
        admin: { condition: comLoja },
        fields: [{
          name: 'planilhasProdutos', type: 'ui',
          admin: { components: { Field: '/lojas/PlanilhasProdutos' } },
        }, {
          name: 'produtos', type: 'join', collection: 'products', on: 'tenant', defaultSort: 'nome',
          admin: { allowCreate: true, defaultColumns: colunasProdutos },
        }],
      },
      {
        label: 'Categorias',
        admin: { condition: comLoja },
        fields: [{
          name: 'categorias', type: 'join', collection: 'categorias', on: 'tenant', defaultSort: 'nome',
          admin: { allowCreate: true, defaultColumns: ['nome'] },
        }],
      },
      {
        label: 'Plano',
        description: 'O que este cliente contratou. Só a plataforma vê esta aba.',
        admin: { condition: (_data, _irmaos, { user }) => isDev(user) },
        fields: [
          {
            name: 'usaLoja', label: 'Loja e estoque', type: 'checkbox', defaultValue: true,
            access: { create: devOnly, update: devOnly },
            admin: { description: 'Vitrine, produtos, categorias e controle de estoque. Desmarque para clientes que usam só o financeiro.' },
          },
          {
            name: 'cobrancaEstoque', label: 'Plano da loja e estoque', type: 'group',
            access: { read: devOnly, create: devOnly, update: devOnly },
            admin: { condition: comLoja },
            fields: camposDeCobranca('estoque'),
          },
          campoFinanceiro,
        ],
      },
    ],
  }],
}

// Clientes só do financeiro não escolhem endereço de vitrine; o campo continua obrigatório e único.
function enderecoSemVitrine({ data, originalDoc }: Parameters<CollectionBeforeValidateHook>[0]) {
  if (!data || data.usaLoja !== false || data.slug || originalDoc?.slug) return data
  const base = String(data.nome ?? 'cliente').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'cliente'
  return { ...data, slug: `${base}-${randomUUID().slice(0, 6)}` }
}

function validateNonNegativeInteger(value: unknown): true | string {
  return (
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) ||
    'Informe um número inteiro maior ou igual a zero.'
  )
}

function idDoVinculo(value: unknown): number | undefined {
  const id = value && typeof value === 'object' && 'id' in value ? value.id : value
  const numero = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id
  return typeof numero === 'number' && Number.isSafeInteger(numero) && numero > 0 ? numero : undefined
}

export const FotosProdutos: CollectionConfig = {
  slug: 'fotos-produtos',
  labels: { singular: 'Imagem da loja', plural: 'Imagens da loja' },
  admin: { group: false, useAsTitle: 'alt' },
  access: acessoDaLoja,
  hooks: { beforeChange: [exigirModulo('loja')] },
  upload: {
    staticDir: pastaDasFotos(),
    mimeTypes: tiposDeFoto,
    pasteURL: false,
    formatOptions: { format: 'webp', options: { quality: 82 } },
    resizeOptions: { width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true },
  },
  fields: [
    { name: 'alt', type: 'text', label: 'Descrição da imagem', required: true, maxLength: 160 },
  ],
}

export const Categorias: CollectionConfig = {
  slug: 'categorias',
  labels: { singular: 'Categoria', plural: 'Categorias' },
  admin: { group: false, useAsTitle: 'nome', defaultColumns: ['nome'] },
  access: acessoDaLoja,
  hooks: {
    beforeChange: [exigirModulo('loja')],
    beforeDelete: [async ({ id, req }) => {
      const { totalDocs } = await req.payload.count({
        collection: 'products', overrideAccess: true, req, where: { categoria: { equals: id } },
      })
      if (totalDocs > 0) {
        throw new ValidationError({ collection: 'categorias', errors: [{ path: 'nome', message: 'Esta categoria está vinculada a produtos. Altere a categoria deles antes de excluí-la.' }], req })
      }
    }],
  },
  fields: [{ name: 'nome', label: 'Nome', type: 'text', required: true, maxLength: 100 }],
}

export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Produto', plural: 'Produtos' },
  indexes: [{ fields: ['tenant', 'sku'], unique: true }],
  admin: {
    group: false,
    useAsTitle: 'nome',
    defaultColumns: colunasProdutos,
  },
  access: acessoDaLoja,
  hooks: {
    beforeOperation: [travarOperacaoDoProduto],
    beforeValidate: [definirSkuDoProduto],
    afterChange: [auditarAlteracaoDeProduto],
    beforeDelete: [auditarExclusaoDeProduto],
    beforeChange: [exigirModulo('loja'), async ({ data, originalDoc, req }) => {
      const categoria = data.categoria === undefined ? originalDoc?.categoria : data.categoria
      if (categoria != null) {
        const tenant = idDoVinculo(data.tenant ?? originalDoc?.tenant)
        const categoriaId = idDoVinculo(categoria)
        const { totalDocs } = tenant && categoriaId ? await req.payload.count({
          collection: 'categorias', overrideAccess: true, req,
          where: { id: { equals: categoriaId }, tenant: { equals: tenant } },
        }) : { totalDocs: 0 }
        if (totalDocs !== 1) {
          throw new ValidationError({ collection: 'products', errors: [{ path: 'categoria', message: 'Escolha uma categoria da mesma loja do produto.' }], req })
        }
      }
      const fotos = data.fotos === undefined ? originalDoc?.fotos : data.fotos
      if (!Array.isArray(fotos) || fotos.length === 0) return data

      const tenant = idDoVinculo(data.tenant ?? originalDoc?.tenant)
      const ids = [...new Set(fotos.map(idDoVinculo))]
      if (tenant && !ids.includes(undefined)) {
        const { totalDocs } = await req.payload.find({
          collection: 'fotos-produtos', limit: ids.length, depth: 0, select: { alt: true },
          where: { id: { in: ids }, tenant: { equals: tenant } }, overrideAccess: true, req,
        })
        if (totalDocs === ids.length) return data
      }

      throw new ValidationError({ collection: 'products', errors: [{ path: 'fotos', message: 'Escolha fotos da mesma loja do produto.' }], req })
    }],
  },
  fields: [
    { name: 'nome', label: 'Nome', type: 'text', required: true, maxLength: 120 },
    {
      name: 'sku', label: 'Código do produto (SKU)', type: 'text', maxLength: 64,
      validate: (valor: unknown) => !valor || (typeof valor === 'string' && skuValido(valor)) ||
        'Use até 64 caracteres: letras, números, pontos, traços ou sublinhados.',
      admin: { description: 'Identifica o produto na planilha. Se estiver em branco, o sistema gera um código.' },
    },
    { name: 'descricao', label: 'Descrição', type: 'textarea', maxLength: 1000 },
    {
      name: 'categoria', label: 'Categoria', type: 'relationship', relationTo: 'categorias',
      filterOptions: ({ data }) => {
        const tenant = idDoVinculo(data.tenant)
        return tenant ? { tenant: { equals: tenant } } : false
      },
      admin: { description: 'Organize os produtos usando as categorias desta loja.' },
    },
    {
      name: 'fotos', label: 'Fotos', type: 'upload', relationTo: 'fotos-produtos', hasMany: true, maxRows: 8,
      filterOptions: ({ data }) => {
        const tenant = idDoVinculo(data.tenant)
        return tenant ? { tenant: { equals: tenant } } : false
      },
      admin: { description: 'Adicione até 8 fotos em JPG, PNG ou WebP, com até 20 MB cada. Após enviar a foto, confirme que ela aparece neste campo e salve o produto. A primeira aparece na vitrine.' },
    },
    {
      name: 'precoCentavos',
      label: 'Preço',
      type: 'number',
      required: true,
      min: 0,
      validate: validateNonNegativeInteger,
      admin: {
        disableListFilter: true,
        components: { Field: '/lojas/CampoPreco', Cell: '/lojas/CelulaPreco' },
      },
    },
    {
      name: 'estoque',
      label: 'Estoque',
      type: 'number',
      required: true,
      defaultValue: 0,
      min: 0,
      validate: validateNonNegativeInteger,
    },
    {
      name: 'publicado', label: 'Publicado', type: 'checkbox', defaultValue: false,
      admin: { components: { Cell: '/lojas/CelulaPublicado' } },
    },
  ],
}
