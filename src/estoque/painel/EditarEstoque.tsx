'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import Esqueleto from '@/ui/Esqueleto'

import styles from './painel.module.css'

const operacoes = { entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste' } as const
type Operacao = keyof typeof operacoes

export default function EditarEstoque({ produtoId }: { produtoId: number }) {
  const router = useRouter()
  const [tipo, setTipo] = useState<Operacao | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [status, setStatus] = useState('')

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!tipo || salvando) return
    const fluxo = new FormData(evento.currentTarget)
    setSalvando(true)
    setErro('')
    try {
      const resposta = await fetch('/api/estoque/movimentacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ produtoId, tipo, quantidade: Number(fluxo.get('quantidade')), motivo: String(fluxo.get('motivo')).trim() }),
      })
      if (!resposta.ok) {
        const dados: unknown = await resposta.json().catch(() => null)
        if (dados && typeof dados === 'object' && 'message' in dados && typeof dados.message === 'string') throw new Error(dados.message)
        throw new Error('Não foi possível registrar a movimentação.')
      }
      setTipo(null)
      setStatus('Movimentação registrada.')
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível registrar a movimentação.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className={styles.editar}>
      <div className={styles.acoes} role="group" aria-label="Movimentar estoque">
        {Object.entries(operacoes).map(([valor, rotulo]) => (
          <button type="button" key={valor} aria-pressed={tipo === valor} disabled={salvando} onClick={() => {
            setTipo(tipo === valor ? null : valor as Operacao)
            setStatus('')
            setErro('')
          }}>{rotulo}</button>
        ))}
      </div>
      {tipo && (
        <form key={tipo} onSubmit={salvar} className={styles.movimentar}>
          <label>{tipo === 'ajuste' ? 'Novo saldo' : 'Quantidade'}<input name="quantidade" type="number" min={tipo === 'ajuste' ? 0 : 1} step="1" inputMode="numeric" required /></label>
          <label>Motivo<input name="motivo" maxLength={250} required /></label>
          <button type="submit" className={styles.primario} disabled={salvando}>{salvando ? 'Registrando…' : 'Confirmar movimentação'}</button>
          {erro && <p role="alert" className={styles.erro}>{erro}</p>}
        </form>
      )}
      {status && <p role="status">{status}</p>}
      {salvando && <Esqueleto mensagem="Registrando movimentação…" />}
    </div>
  )
}
