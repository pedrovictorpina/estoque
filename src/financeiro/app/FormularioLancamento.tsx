'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import { centavosDoPrecoColado, centavosDosDigitos, formatarPreco } from '../../lojas/moeda'
import { meioDia } from '../datas'
import { useCasal } from './ContextoDoCasal'
import styles from './aplicativo.module.css'

export type DadosDoLancamento = {
  id?: number
  tipo: 'receber' | 'pagar'
  descricao: string
  valorCentavos: number | null
  vencimento: string
  pagoEm: string
  observacao: string
  /** Modo casal: null é Nosso. */
  dono?: number | null
}

export async function salvarLancamento(id: number | undefined, corpo: Record<string, unknown>, metodo: 'POST' | 'PATCH' | 'DELETE' = id ? 'PATCH' : 'POST') {
  const resposta = await fetch(`/api/lancamentos-financeiros${id ? `/${id}` : ''}`, {
    method: metodo,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: metodo === 'DELETE' ? undefined : JSON.stringify(corpo),
  })
  if (resposta.ok) return
  const erro = await resposta.json().catch(() => null) as { errors?: { message?: string; data?: { errors?: { message?: string }[] } }[] } | null
  const primeiro = erro?.errors?.[0]
  throw new Error(primeiro?.data?.errors?.[0]?.message ?? primeiro?.message ?? 'Não foi possível salvar. Tente de novo.')
}

/** Cria ou edita um lançamento direto no aplicativo, sem sair da tela do mês. */
export default function FormularioLancamento({ loja, inicial, aoConcluir }: {
  loja: number
  inicial: DadosDoLancamento
  aoConcluir: () => void
}) {
  const router = useRouter()
  const prefixo = useId()
  const casal = useCasal()
  const [dados, setDados] = useState(inicial)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const campo = <K extends keyof DadosDoLancamento>(nome: K, valor: DadosDoLancamento[K]) => setDados((atual) => ({ ...atual, [nome]: valor }))

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!dados.valorCentavos) return setErro('Informe um valor maior que zero.')
    setSalvando(true)
    setErro('')
    try {
      await salvarLancamento(dados.id, {
        tipo: dados.tipo,
        descricao: dados.descricao.trim(),
        valorCentavos: dados.valorCentavos,
        vencimento: meioDia(dados.vencimento),
        pagoEm: meioDia(dados.pagoEm),
        observacao: dados.observacao.trim() || null,
        ...(casal && { dono: dados.dono ?? null }),
        ...(!dados.id && { tenant: loja }),
      })
      aoConcluir()
      router.refresh()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form className={styles.formulario} onSubmit={enviar}>
      <fieldset className={styles.tipos}>
        <legend>Tipo</legend>
        {(['receber', 'pagar'] as const).map((tipo) => (
          <label key={tipo}>
            <input type="radio" name={`${prefixo}-tipo`} checked={dados.tipo === tipo} onChange={() => campo('tipo', tipo)} />
            {tipo === 'receber' ? 'A receber' : 'A pagar'}
          </label>
        ))}
      </fieldset>
      {casal && (
        <fieldset className={styles.tipos} data-colunas={Math.min(casal.pessoas.length + 1, 3)}>
          <legend>De quem é</legend>
          {[null, ...[...casal.pessoas].sort((a, b) => Number(b.id === casal.eu) - Number(a.id === casal.eu)).map(({ id }) => id)].map((id) => (
            <label key={id ?? 'nosso'}>
              <input type="radio" name={`${prefixo}-dono`} checked={(dados.dono ?? null) === id} onChange={() => campo('dono', id)} />
              {id === null ? 'Nosso' : id === casal.eu ? 'Meu' : casal.pessoas.find((pessoa) => pessoa.id === id)?.nome}
            </label>
          ))}
        </fieldset>
      )}
      <label className={styles.largo}>Descrição
        <input required maxLength={160} value={dados.descricao} onChange={(e) => campo('descricao', e.target.value)} placeholder="Ex.: Aluguel do ponto" />
      </label>
      <label>Valor
        <input required inputMode="numeric" autoComplete="off" placeholder={formatarPreco(0)}
          value={typeof dados.valorCentavos === 'number' ? formatarPreco(dados.valorCentavos) : ''}
          onChange={(e) => {
            const digitos = e.target.value.replace(/\D/g, '')
            const centavos = centavosDosDigitos(digitos)
            if (digitos && centavos === null) return
            campo('valorCentavos', centavos)
          }}
          onPaste={(e) => {
            e.preventDefault()
            const centavos = centavosDoPrecoColado(e.clipboardData.getData('text'))
            if (centavos !== null) campo('valorCentavos', centavos)
          }} />
      </label>
      <label>Vencimento
        <input required type="date" value={dados.vencimento} onChange={(e) => campo('vencimento', e.target.value)} />
      </label>
      <label>Pago em <small>(vazio se em aberto)</small>
        <input type="date" value={dados.pagoEm} onChange={(e) => campo('pagoEm', e.target.value)} />
      </label>
      <label className={styles.largo}>Observação
        <textarea maxLength={500} rows={2} value={dados.observacao} onChange={(e) => campo('observacao', e.target.value)} />
      </label>
      {erro && <p className={styles.erro} role="alert">{erro}</p>}
      <div className={styles.botoes}>
        <button className={styles.primario} type="submit" disabled={salvando}>{salvando ? 'Salvando…' : dados.id ? 'Salvar alterações' : 'Adicionar lançamento'}</button>
        <button className={styles.secundario} type="button" onClick={aoConcluir}>Cancelar</button>
      </div>
    </form>
  )
}
