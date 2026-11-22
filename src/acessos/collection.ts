import type { CollectionConfig } from 'payload'

export const HistoricoAcessos: CollectionConfig = {
  slug: 'historico-acessos',
  admin: { hidden: true },
  access: {
    create: () => false,
    read: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'usuarioId', type: 'number', required: true, index: true },
    { name: 'operador', type: 'email', required: true },
    { name: 'anterior', type: 'json', required: true },
    { name: 'novo', type: 'json', required: true },
    { name: 'motivo', type: 'textarea', maxLength: 500 },
  ],
}
