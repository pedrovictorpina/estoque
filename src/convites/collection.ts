import type { CollectionConfig } from 'payload'

export const Convites: CollectionConfig = {
  slug: 'convites',
  dbName: 'convites',
  admin: { hidden: true },
  access: {
    create: () => false,
    read: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'tokenHash', type: 'text', required: true, unique: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'redeemedAt', type: 'date' },
    { name: 'revokedAt', type: 'date' },
    // Convite do próprio cliente (casal): quem resgata já entra nesta loja. Vazio: convite do Dev, conta sem loja.
    { name: 'loja', type: 'relationship', relationTo: 'tenants' },
  ],
}
