import type { CollectionConfig } from 'payload'

import { funcionarioComAcesso } from '../acessos/autenticacao'

export const MovimentacoesEstoque: CollectionConfig = {
  slug: 'movimentacoes-estoque',
  dbName: 'movimentacoes_estoque',
  labels: { singular: 'Movimentação de estoque', plural: 'Movimentações de estoque' },
  admin: { hidden: true },
  indexes: [{ fields: ['tenant', 'ocorridoEm'] }, { fields: ['produtoId', 'tenant', 'tipo'] }],
  access: {
    read: async ({ req }) => {
      if (req.user?.collection !== 'users' || !await funcionarioComAcesso(req)) return false
      if (req.user.role === 'dev') return true
      const lojas = (req.user.tenants ?? []).flatMap(({ tenant }) => {
        const id = typeof tenant === 'object' ? tenant?.id : tenant
        return typeof id === 'number' ? [id] : []
      })
      return { tenant: { in: lojas } }
    },
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'tenant', type: 'relationship', relationTo: 'tenants', required: true },
    { name: 'produtoId', type: 'number', required: true, label: 'Código interno do produto' },
    { name: 'produtoNome', type: 'text', required: true, label: 'Produto' },
    { name: 'sku', type: 'text', label: 'SKU' },
    { name: 'tipo', type: 'select', required: true, options: [
      { label: 'Saldo inicial', value: 'inicial' },
      { label: 'Entrada', value: 'entrada' },
      { label: 'Saída', value: 'saida' },
      { label: 'Ajuste', value: 'ajuste' },
    ] },
    { name: 'quantidade', type: 'number', required: true },
    { name: 'saldoAnterior', type: 'number', required: true },
    { name: 'saldoNovo', type: 'number', required: true },
    { name: 'ocorridoEm', type: 'date', required: true },
    { name: 'operador', type: 'email', required: true },
    { name: 'motivo', type: 'text', required: true, maxLength: 250 },
  ],
}
