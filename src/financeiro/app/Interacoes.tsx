'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { privadoPraMim } from '../casal-comum'
import { meioDia } from '../datas'
import { useCasal } from './ContextoDoCasal'
import type { Lancamento, Situacao } from './dados'
import FormularioLancamento, { salvarLancamento } from './FormularioLancamento'
import styles from './aplicativo.module.css'

/** Folha modal: sobe de baixo no celular e aparece centralizada no computador. */
export function Folha({ titulo, aberta, aoFechar, children }: { titulo: string; aberta: boolean; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialogo = ref.current
    if (aberta && dialogo && !dialogo.open) dialogo.showModal()
    if (!aberta && dialogo?.open) dialogo.close()
  }, [aberta])
  return (
    <dialog ref={ref} className={styles.folha} aria-labelledby={id} onClose={aoFechar}
      onClick={(evento) => { if (evento.target === ref.current) aoFechar() }}>
      {aberta && (
        <div className={styles.folhaConteudo}>
          <header>
            <h2 id={id}>{titulo}</h2>
            <button type="button" className={styles.fechar} aria-label="Fechar" onClick={aoFechar}><span aria-hidden="true">×</span></button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  )
}

/** "Novo lançamento": botão no topo no computador e botão flutuante no celular. */
export function NovoLancamento({ loja, vencimentoPadrao, atalho }: {
  loja: number; vencimentoPadrao: string; atalho?: Lancamento['tipo']
}) {
  const [aberto, setAberto] = useState(false)
  const rotulo = atalho === 'receber' ? 'Receita' : atalho === 'pagar' ? 'Despesa' : 'Novo lançamento'
  return (
    <>
      <button className={atalho ? styles.atalho : styles.novo} type="button" aria-label={atalho ? `Adicionar ${rotulo.toLowerCase()}` : undefined} onClick={() => setAberto(true)}>
        {atalho ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12h8" />{atalho === 'receber' && <path d="M12 8v8" />}</svg>
          : <span aria-hidden="true">+</span>}
        <span className={atalho ? undefined : styles.textoDoNovo}>{rotulo}</span>
      </button>
      <Folha titulo={atalho ? `Adicionar ${rotulo.toLowerCase()}` : rotulo} aberta={aberto} aoFechar={() => setAberto(false)}>
        <FormularioLancamento loja={loja} aoConcluir={() => setAberto(false)}
          inicial={{ tipo: atalho ?? 'pagar', descricao: '', valorCentavos: null, vencimento: vencimentoPadrao, pagoEm: '', observacao: '' }} />
      </Folha>
    </>
  )
}

function useExecutar() {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  async function executar(acao: () => Promise<void>) {
    setOcupado(true)
    setErro('')
    try {
      await acao()
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir. Tente de novo.')
    } finally {
      setOcupado(false)
    }
  }
  return { ocupado, erro, executar }
}

/** Círculo de baixa, como numa lista de lembretes: toque para marcar pago/recebido ou reabrir. */
export function AlternarPagamento({ lancamento, situacao, hoje }: { lancamento: Lancamento; situacao: Situacao; hoje: string }) {
  const { ocupado, erro, executar } = useExecutar()
  // Lançamento pessoal do par com "só o valor": o servidor recusa a baixa, então o círculo só mostra a situação.
  const bloqueado = privadoPraMim(useCasal(), lancamento.dono)
  const pago = situacao === 'pago'
  const verbo = lancamento.tipo === 'receber' ? 'recebido' : 'pago'
  return (
    <span className={styles.baixa}>
      <button type="button" className={styles.circulo} data-marcado={pago || undefined} aria-pressed={pago} disabled={ocupado || bloqueado}
        aria-label={pago ? `Reabrir ${lancamento.descricao}` : `Marcar ${lancamento.descricao} como ${verbo}`}
        title={pago ? 'Reabrir' : `Marcar ${verbo}`}
        onClick={() => executar(() => salvarLancamento(lancamento.id, { pagoEm: pago ? null : meioDia(hoje) }))}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 12.5 3.2 3.2L17 9" /></svg>
      </button>
      {erro && <span className={styles.erroDaLinha} role="alert">{erro}</span>}
    </span>
  )
}

/** Menu ••• da conta: editar numa folha ou excluir com confirmação. */
export function MenuDoLancamento({ loja, lancamento }: { loja: number; lancamento: Lancamento }) {
  const { ocupado, erro, executar } = useExecutar()
  const [editando, setEditando] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  if (privadoPraMim(useCasal(), lancamento.dono)) return null
  return (
    <span className={styles.baixa}>
      <details ref={menu} className={styles.mais}>
        <summary aria-label={`Mais opções de ${lancamento.descricao}`}><span aria-hidden="true">•••</span></summary>
        <div>
          <button type="button" onClick={() => { menu.current?.removeAttribute('open'); setEditando(true) }}>Editar</button>
          <button type="button" data-perigo disabled={ocupado} onClick={() => {
            menu.current?.removeAttribute('open')
            if (window.confirm(`Excluir "${lancamento.descricao}"? Esta ação não pode ser desfeita.`)) void executar(() => salvarLancamento(lancamento.id, {}, 'DELETE'))
          }}>Excluir</button>
        </div>
      </details>
      {erro && <span className={styles.erroDaLinha} role="alert">{erro}</span>}
      <Folha titulo="Editar lançamento" aberta={editando} aoFechar={() => setEditando(false)}>
        <FormularioLancamento loja={loja} aoConcluir={() => setEditando(false)} inicial={{
          id: lancamento.id, tipo: lancamento.tipo, descricao: lancamento.descricao, valorCentavos: lancamento.valorCentavos,
          vencimento: lancamento.vencimento.slice(0, 10), pagoEm: lancamento.pagoEm?.slice(0, 10) ?? '', observacao: lancamento.observacao ?? '', dono: lancamento.dono ?? null,
        }} />
      </Folha>
    </span>
  )
}
