import type { UIFieldServerProps } from 'payload'

import { isDev } from '../../lojas/collections'
import { estadoDoAcesso } from '../datas'
import EditorDeAcesso from './EditorDeAcesso'

export default function ControleDeAcesso({ data, id, req }: UIFieldServerProps) {
  if (id == null || !isDev(req.user) || data.role !== 'admin') return null

  return <EditorDeAcesso id={String(id)} inicial={estadoDoAcesso(data)} />
}
