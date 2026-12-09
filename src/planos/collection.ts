import type { Access, CollectionConfig } from 'payload'

import { isDev } from '../lojas/collections'

const somenteDev: Access = ({ req }) => isDev(req.user)

/** Planos que a plataforma vende em cada módulo. Só o Dev vê e edita (aba Planos de Estoque e Financeiro). */
export const Planos: CollectionConfig = {
  slug: 'planos',
  labels: { singular: 'Plano', plural: 'Planos' },
  access: { read: somenteDev, create: somenteDev, update: somenteDev, delete: somenteDev },
  admin: { group: false, useAsTitle: 'nome', defaultColumns: ['nome', 'modulo', 'precoCentavos'] },
  defaultSort: 'ordem',
  fields: [
    {
      name: 'modulo', label: 'Módulo', type: 'select', required: true,
      options: [{ label: 'Loja e estoque', value: 'estoque' }, { label: 'Financeiro', value: 'financeiro' }],
    },
    { name: 'nome', label: 'Nome', type: 'text', required: true, maxLength: 60 },
    {
      name: 'precoCentavos', label: 'Preço por mês', type: 'number', required: true, min: 0,
      admin: { components: { Field: '/lojas/CampoPreco' } },
      validate: (value: unknown) => (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) || 'Informe um preço válido.',
    },
    { name: 'descricao', label: 'Para quem é', type: 'text', maxLength: 140 },
    {
      name: 'recursos', label: 'O que inclui', type: 'array', labels: { singular: 'Recurso', plural: 'Recursos' },
      fields: [{ name: 'texto', label: 'Recurso', type: 'text', required: true, maxLength: 120 }],
    },
    {
      name: 'ordem', label: 'Ordem', type: 'number', defaultValue: 0,
      admin: { position: 'sidebar', description: 'Menor aparece primeiro.' },
    },
  ],
}
