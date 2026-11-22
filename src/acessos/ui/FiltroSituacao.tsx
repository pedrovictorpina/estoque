'use client'

import { useListQuery } from '@payloadcms/ui'
import type { Where } from 'payload'
import { useId } from 'react'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'

import { somarDias } from '../datas'
import styles from './acessos.module.css'
import { textosSituacao } from './textos'

const contaCliente: Where = { role: { equals: 'admin' } }
const acessoComPrazo: Where = { acessoLimitado: { equals: true } }
const semPrazo: Where = { or: [{ acessoLimitado: { equals: false } }, { acessoLimitado: { exists: false } }] }
const semSuspensao: Where = { or: [{ acessoSuspenso: { equals: false } }, { acessoSuspenso: { exists: false } }] }

function filtrosPorSituacao(hoje: string): Record<keyof typeof textosSituacao, Where> {
  const limite = somarDias(hoje, 7)
  return {
    'sem-prazo': { and: [contaCliente, semSuspensao, semPrazo] },
    ativo: { and: [contaCliente, semSuspensao, acessoComPrazo, { acessoAte: { greater_than: limite } }] },
    vencendo: {
      and: [contaCliente, semSuspensao, acessoComPrazo, { acessoAte: { greater_than_equal: hoje, less_than_equal: limite } }],
    },
    expirado: {
      and: [contaCliente, semSuspensao, acessoComPrazo, { or: [{ acessoAte: { less_than: hoje } }, { acessoAte: { exists: false } }] }],
    },
    suspenso: { and: [contaCliente, { acessoSuspenso: { equals: true } }] },
  }
}

function compararFiltros(where?: Where) {
  return JSON.stringify(where, (_, valor) => typeof valor === 'boolean' ? String(valor) : valor)
}

export default function FiltroSituacao({ hoje }: { hoje: string }) {
  const id = useId()
  const { query, refineListData } = useListQuery()
  const filtros = filtrosPorSituacao(hoje)
  const selecionado = Object.entries(filtros).find(([, where]) => compararFiltros(where) === compararFiltros(query.where))?.[0]

  return (
    <div className={styles.filtro}>
      <label htmlFor={id}>Situação do acesso</label>
      <SeletorPersonalizado
        id={id}
        rotulo="Situação do acesso"
        valor={selecionado ?? ''}
        aoAlterar={(selecionado) => {
          const valor = selecionado as keyof typeof filtros | ''
          void refineListData({ where: valor ? filtros[valor] : {}, page: 1 })
        }}
        opcoes={[{ valor: '', rotulo: 'Todas as situações' }, ...Object.entries(textosSituacao).map(([valor, rotulo]) => ({ valor, rotulo }))]}
      />
    </div>
  )
}
