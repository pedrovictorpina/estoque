import type { PayloadRequest } from 'payload'

/** Dev é o papel da plataforma: vê e altera todas as lojas. */
export function isDev(user: PayloadRequest['user']): boolean {
  return user?.collection === 'users' && user.role === 'dev'
}

export const devOnly = ({ req }: { req: PayloadRequest }): boolean => isDev(req.user)
