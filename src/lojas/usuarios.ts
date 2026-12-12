import { tenantsArrayField } from '@payloadcms/plugin-multi-tenant/fields'
import { Forbidden, type Access, type CollectionBeforeChangeHook, type CollectionConfig } from 'payload'

import { filtrarSessoesBloqueadas, funcionarioComAcesso, verificarLogin, verificarRenovacaoDaSessao } from '../acessos/autenticacao'
import { esquecerAoSair, esquecerAoTrocarSenha, estrategiaAcessoLembrado, lembrarAoEntrar, senhaPropriaCriada } from '../acessos/lembrar-acesso'
import { devOnly, isDev } from '../acessos/papeis'

const ownAccountOrDev: Access = async ({ req }) => {
  if (isDev(req.user)) return true
  if (req.user?.collection !== 'users' || !await funcionarioComAcesso(req)) return false
  return { id: { equals: req.user.id } }
}

// O cliente troca a senha só por api/minha-conta (exige a atual) e o e-mail só pelo Dev; a REST não pula isso.
const protegerCredenciais: CollectionBeforeChangeHook = ({ data, operation, originalDoc, req }) => {
  if (operation !== 'update' || isDev(req.user)) return data
  const servidor = req.payloadAPI === 'local'
  const mudaEmail = typeof data?.email === 'string' && data.email.trim().toLowerCase() !== originalDoc?.email
  // Sem usuário na API local são scripts do servidor (seed, criar-dev), que não passam por access.
  if ((mudaEmail && !(servidor && !req.user)) || (data?.password && !servidor)) throw new Forbidden(req.t)
  return data
}

const lojasDoUsuario = tenantsArrayField({ arrayFieldAccess: { create: devOnly, update: devOnly } })

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Usuário', plural: 'Usuários' },
  auth: {
    useSessions: true,
    strategies: [estrategiaAcessoLembrado],
    cookies: { secure: process.env.NODE_ENV === 'production', sameSite: 'Lax' },
  },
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
    // O link de redefinição só sai de api/contas/[id] (Dev, API local); o "esqueci a senha" público fica fechado.
    beforeOperation: [({ operation, req }) => {
      if (operation === 'forgotPassword' && req.payloadAPI !== 'local') throw new Forbidden(req.t)
    }],
    beforeLogin: [verificarLogin],
    afterLogin: [lembrarAoEntrar],
    afterLogout: [esquecerAoSair],
    beforeChange: [protegerCredenciais, esquecerAoTrocarSenha, senhaPropriaCriada],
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
      // Como aparece para o par no financeiro do casal; o cliente troca em Ajustes (api/minha-conta).
      name: 'nome', label: 'Nome', type: 'text', maxLength: 60,
      access: { create: devOnly, update: devOnly },
    },
    {
      // Casal: "valor" faz o par ver os lançamentos pessoais desta conta sem nome nem observação (ver financeiro/casal.ts).
      name: 'privacidadeFinanceiro', label: 'O par vê dos meus lançamentos pessoais', type: 'select', defaultValue: 'tudo',
      options: [{ label: 'Tudo', value: 'tudo' }, { label: 'Só o valor', value: 'valor' }],
      access: { create: devOnly, update: devOnly },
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
      // O cliente já vê as lojas no bloco "Lojas vinculadas" acima e não pode mudar este campo.
      admin: { ...lojasDoUsuario.admin, condition: (_dados, _irmaos, { user }) => isDev(user) },
      labels: { singular: 'Loja', plural: 'Lojas' },
      fields: lojasDoUsuario.fields.map((field) =>
        field.type === 'relationship' ? { ...field, label: 'Loja' } : field,
      ),
    },
    {
      // O cliente troca a senha na própria conta por api/minha-conta; a troca nativa do Payload é só do Dev.
      name: 'trocarSenhaNaConta',
      type: 'ui',
      admin: {
        components: { Field: '/acessos/TrocarSenhaNaConta' },
        condition: (data, _irmaos, { user }) => !isDev(user) && data?.id === user?.id,
      },
    },
  ],
}
