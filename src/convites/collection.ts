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
  ],
}
