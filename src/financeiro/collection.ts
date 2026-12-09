import type { CollectionConfig } from 'payload'

import { acessoDoModulo, exigirModulo, podeCriarNoModulo } from '../lojas/modulos'

export const LancamentosFinanceiros: CollectionConfig = {
  slug: 'lancamentos-financeiros',
  dbName: 'lancamentos_financeiros',
  labels: { singular: 'Lançamento', plural: 'Lançamentos' },
  admin: {
    // Fica fora do menu: o cliente usa o aplicativo em /admin/financeiro.
    group: false,
    useAsTitle: 'descricao',
    defaultColumns: ['descricao', 'tipo', 'valorCentavos', 'vencimento', 'pagoEm'],
    description: 'Contas a pagar e a receber da loja.',
  },
  defaultSort: 'vencimento',
  indexes: [{ fields: ['tenant', 'vencimento'] }],
  access: {
    read: acessoDoModulo('financeiro'),
    create: podeCriarNoModulo('financeiro'),
    update: acessoDoModulo('financeiro'),
    delete: acessoDoModulo('financeiro'),
  },
  hooks: { beforeChange: [exigirModulo('financeiro')] },
  fields: [
    {
      name: 'tipo', label: 'Tipo', type: 'select', required: true, defaultValue: 'receber',
      options: [
        { label: 'A receber', value: 'receber' },
        { label: 'A pagar', value: 'pagar' },
      ],
    },
    { name: 'descricao', label: 'Descrição', type: 'text', required: true, maxLength: 160 },
    {
      name: 'valorCentavos', label: 'Valor', type: 'number', required: true, min: 0,
      admin: { components: { Field: '/lojas/CampoPreco', Cell: '/lojas/CelulaPreco' } },
      validate: (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) || 'Informe um valor maior que zero.',
    },
    {
      name: 'vencimento', label: 'Vencimento', type: 'date', required: true, index: true,
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } },
    },
    {
      name: 'pagoEm', label: 'Pago em', type: 'date',
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' }, description: 'Deixe vazio enquanto estiver em aberto.' },
    },
    { name: 'observacao', label: 'Observação', type: 'textarea', maxLength: 500 },
  ],
}
