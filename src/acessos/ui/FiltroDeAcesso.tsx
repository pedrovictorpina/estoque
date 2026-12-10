import type { BeforeListTableServerProps } from 'payload'

import { isDev } from '../papeis'
import { hojeEmBrasilia } from '../datas'
import FiltroSituacao from './FiltroSituacao'

export default function FiltroDeAcesso({ user }: BeforeListTableServerProps) {
  return user && isDev(user) ? <FiltroSituacao hoje={hojeEmBrasilia()} /> : null
}
