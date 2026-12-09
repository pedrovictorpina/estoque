'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import styles from '../clientes/clientes.module.css'
import type { PlanoResumo, TipoDeValor } from './cobranca'
import CamposDeCobranca, { cobrancaDoEstado, estadoInicial, pendenciaDaCobranca } from './CamposDeCobranca'
import proprios from './planos.module.css'

type Props = {
  lojaId: number
  /** Grupo da ficha da loja que guarda a cobrança do módulo. */
  campo: 'cobrancaEstoque' | 'financeiro'
  planos: PlanoResumo[]
  inicial: { plano?: number; tipo?: TipoDeValor | null; desconto?: number | null; valor?: number | null }
}

/** Plano e valor do cliente em um módulo, nas opções do cliente. Grava na ficha da loja pela REST, com o acesso do Dev. */
export default function EditorDeCobranca({ lojaId, campo, planos, inicial }: Props) {
  const router = useRouter()
  const base = useId()
  const [estado, setEstado] = useState(() => estadoInicial(inicial))
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const pendencia = pendenciaDaCobranca(estado)

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (pendencia) return
    setSalvando(true)
    setErro('')
    setMensagem('')
    try {
      const resposta = await fetch(`/api/tenants/${lojaId}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [campo]: cobrancaDoEstado(estado) }),
      })
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}))
        throw new Error(dados?.errors?.[0]?.message ?? 'Não foi possível salvar o plano.')
      }
      setMensagem('Plano e valor salvos.')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o plano.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className={`${styles.conta} ${proprios.editor}`} aria-labelledby={`${base}-titulo`}>
      <h2 id={`${base}-titulo`} className={styles.subtitulo}>Plano e valor</h2>
      <form className={proprios.cobranca} onSubmit={salvar}>
        <CamposDeCobranca id={base} planos={planos} estado={estado} aoAlterar={setEstado} />
        <div className={styles.acoes}>
          <button className={styles.primario} type="submit" disabled={salvando || Boolean(pendencia)}>{salvando ? 'Salvando…' : 'Salvar plano e valor'}</button>
        </div>
        {mensagem && <p className={styles.ajuda} role="status">{mensagem}</p>}
        {erro && <p className={styles.erroDaConta} role="alert">{erro}</p>}
      </form>
    </section>
  )
}
