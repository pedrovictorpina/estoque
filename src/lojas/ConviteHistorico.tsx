'use client'

import { useEffect, useId, useState } from 'react'

import { dataDoConvite, situacoesDosConvites, type ConviteResumo, type SituacaoConvite } from '@/convites/gestao'
import Esqueleto from '@/ui/Esqueleto'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'

import styles from './convite-cliente.module.css'

type Lista = { convites: ConviteResumo[]; hasNextPage: boolean }

export default function ConviteHistorico({ novoConviteId, onIndisponivel }: {
  novoConviteId?: number
  onIndisponivel: (id: number) => void
}) {
  const filtroId = useId()
  const [situacao, setSituacao] = useState<SituacaoConvite | ''>('')
  const [pagina, setPagina] = useState(1)
  const [atualizacao, setAtualizacao] = useState(0)
  const [lista, setLista] = useState<Lista>()
  const [consultando, setConsultando] = useState(true)
  const [confirmando, setConfirmando] = useState<number>()
  const [revogando, setRevogando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (novoConviteId === undefined) return
    setSituacao('')
    setPagina(1)
    setConfirmando(undefined)
  }, [novoConviteId])

  useEffect(() => {
    const abort = new AbortController()
    const parametros = new URLSearchParams({ page: String(pagina) })
    if (situacao) parametros.set('situacao', situacao)
    setConsultando(true)
    setErro('')
    fetch(`/api/convites?${parametros}`, { signal: abort.signal })
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error('Não foi possível carregar os convites.')
        const dados: Lista = await resposta.json()
        if (!abort.signal.aborted) setLista(dados)
      })
      .catch(() => {
        if (abort.signal.aborted) return
        setLista(undefined)
        setErro('Não foi possível carregar os convites.')
      })
      .finally(() => {
        if (!abort.signal.aborted) setConsultando(false)
      })
    return () => abort.abort()
  }, [atualizacao, novoConviteId, pagina, situacao])

  async function revogar(id: number) {
    setRevogando(true)
    setMensagem('')
    setErro('')
    try {
      const resposta = await fetch(`/api/convites?id=${id}`, { method: 'PATCH' })
      if (resposta.status === 409) {
        setConfirmando(undefined)
        setMensagem('Este convite não está mais pendente.')
        onIndisponivel(id)
        setAtualizacao((valor) => valor + 1)
        return
      }
      if (!resposta.ok) throw new Error('Não foi possível revogar o convite.')
      setConfirmando(undefined)
      setMensagem('Convite revogado.')
      onIndisponivel(id)
      setAtualizacao((valor) => valor + 1)
    } catch {
      setErro('Não foi possível revogar o convite. Tente novamente.')
    } finally {
      setRevogando(false)
    }
  }

  return (
    <section className={styles.historico} aria-labelledby={`${filtroId}-titulo`} aria-busy={consultando}>
      <h2 id={`${filtroId}-titulo`}>Convites de cadastro</h2>
      <div className={styles.actions}>
        <div className={styles.filtro}>
          <label htmlFor={filtroId}>Situação do convite</label>
          <SeletorPersonalizado id={filtroId} rotulo="Situação do convite" valor={situacao} disabled={revogando} aoAlterar={(valor) => {
            setSituacao(valor as SituacaoConvite | '')
            setPagina(1)
            setConfirmando(undefined)
          }} opcoes={[{ valor: '', rotulo: 'Todas' }, ...Object.entries(situacoesDosConvites).map(([valor, rotulo]) => ({ valor, rotulo }))]} />
        </div>
        <button type="button" className={styles.button} disabled={consultando || revogando}
          onClick={() => setAtualizacao((valor) => valor + 1)}>Atualizar</button>
      </div>
      {consultando ? <Esqueleto mensagem="Carregando convites…" /> : <p role="status">{mensagem}</p>}
      {erro && <p role="alert">{erro}</p>}
      {!consultando && lista && (
        <>
          {lista.convites.length === 0 ? <p>Nenhum convite encontrado.</p> : (
            <ul className={styles.convites} role="list">
              {lista.convites.map((convite) => (
                <li className={styles.registro} key={convite.id}>
                  <div>
                    <strong>Convite nº {convite.id}</strong>
                    <span className={styles.situacao}>{situacoesDosConvites[convite.situacao]}</span>
                    <div>Criado em <time dateTime={convite.createdAt}>{dataDoConvite.format(Date.parse(convite.createdAt))}</time></div>
                    <div>Válido até <time dateTime={convite.expiresAt}>{dataDoConvite.format(Date.parse(convite.expiresAt))}</time></div>
                  </div>
                  {convite.situacao === 'pendente' && (
                    <div>
                      {confirmando === convite.id && <p className={styles.confirmacao}>Revogar este convite?</p>}
                      <div className={styles.actions}>
                        <button type="button" className={styles.button} disabled={revogando}
                          aria-label={confirmando === convite.id ? 'Cancelar revogação' : `Revogar convite nº ${convite.id}`}
                          onClick={() => setConfirmando(confirmando === convite.id ? undefined : convite.id)}>
                          {confirmando === convite.id ? 'Cancelar' : 'Revogar'}
                        </button>
                        {confirmando === convite.id && <button type="button" className={styles.button} disabled={revogando}
                          onClick={() => revogar(convite.id)}>Confirmar revogação</button>}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {(pagina > 1 || lista.hasNextPage) && (
            <nav className={styles.actions} aria-label="Páginas dos convites">
              <button type="button" className={styles.button} disabled={pagina === 1 || revogando}
                onClick={() => { setConfirmando(undefined); setPagina(pagina - 1) }}>Anterior</button>
              <span>Página {pagina}</span>
              <button type="button" className={styles.button} disabled={!lista.hasNextPage || revogando}
                onClick={() => { setConfirmando(undefined); setPagina(pagina + 1) }}>Próxima</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
