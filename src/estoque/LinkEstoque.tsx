import Link from 'next/link'
import type { PayloadRequest } from 'payload'

export default function LinkEstoque({ user }: { user?: PayloadRequest['user'] }) {
  if (user?.collection !== 'users') return null
  return <Link className="nav__link" href="/admin/estoque" style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>Estoque</Link>
}
