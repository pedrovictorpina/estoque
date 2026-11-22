'use client'

import Esqueleto from '@/ui/Esqueleto'

import { useEffect, useId, useRef, useState } from 'react'

import { estadoDoAcesso, renovarAte, situacaoDoAcesso, type EstadoAcesso } from '../datas'
import styles from './acessos.module.css'
import { formatarData, resumirEstado, textosSituacao } from './textos'

type Alteracao = {
  id: number | string
  createdAt: string
  operador: string
  anterior: EstadoAcesso
  novo: EstadoAcesso
  motivo?: string | null
}

const horarioDeBrasilia = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
})

export default function EditorDeAcesso({ id, inicial }: { id: string; inicial: EstadoAcesso }) {
  const tituloId = useId()
  const renovacaoId = useId()
  const [estado, setEstado] = useState(inicial)
  const [edicao, setEdicao] = useState(inicial)
  const [motivo, setMotivo] = useState('')
  const [confirmarRenovacao, setConfirmarRenovacao] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [historico, setHistorico] = useState<Alteracao[]>()
  const [erroHistorico, setErroHistorico] = useState(false)
  const [versaoHistorico, setVersaoHistorico] = useState(0)
  const botaoConfirmar = useRef<HTMLButtonElement>(null)
  const endpoint = `/api/acessos/${encodeURIComponent(id)}`
  const prazoEditado = edicao.acessoLimitado ? edicao.acessoAte : null
  const alterado = edicao.acessoLimitado !== estado.acessoLimitado || edicao.acessoSuspenso !== estado.acessoSuspenso ||
    (edicao.acessoLimitado && prazoEditado !== estado.acessoAte)
  const situacao = situacaoDoAcesso(estado)

  useEffect(() => {
    if (confirmarRenovacao) botaoConfirmar.current?.focus()
  }, [confirmarRenovacao])

  useEffect(() => {
    const cancelamento = new AbortController()
    async function carregar() {
      try {
        const resposta = await fetch(endpoint, { signal: cancelamento.signal })
        if (!resposta.ok) throw new Error()
        const dados: { historico: Alteracao[] } = await resposta.json()
        setHistorico(dados.historico)
        setErroHistorico(false)
      } catch {
        if (!cancelamento.signal.aborted) setErroHistorico(true)
      }
    }
    void carregar()
    return () => cancelamento.abort()
  }, [endpoint, versaoHistorico])

  async function salvar(acao: 'salvar' | 'renovar') {
    if (salvando) return
    setErro('')
    setAviso('')
    if (acao === 'salvar' && edicao.acessoLimitado && !edicao.acessoAte) {
      setErro('Escolha a data final de acesso.')
      return
    }

    setSalvando(true)
    try {
      const resposta = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(acao === 'salvar'
          ? { acao, ...edicao, acessoAte: prazoEditado, motivo }
          : { acao, motivo }),
      })
      const dados = await resposta.json()
      if (!resposta.ok) {
        setErro(typeof dados.message === 'string' ? dados.message : 'Não foi possível alterar o acesso.')
        return
      }

      const atualizado = estadoDoAcesso(dados)
      setEstado(atualizado)
      setEdicao(atualizado)
      setConfirmarRenovacao(false)
      setMotivo('')
      setAviso(acao === 'renovar' ? 'Acesso renovado.' : 'Alterações de acesso salvas.')
      setVersaoHistorico((atual) => atual + 1)
    } catch {
      setErro('Não foi possível alterar o acesso. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className={styles.painel} aria-labelledby={tituloId}>
      <header className={styles.cabecalho}>
        <h2 id={tituloId}>Acesso ao painel</h2>
        <span className={styles.situacao} data-situacao={situacao}>{textosSituacao[situacao]}</span>
      </header>
      <fieldset className={styles.campos} disabled={salvando || confirmarRenovacao}>
        <label className={styles.opcao}>
          <input
            type="checkbox"
            checked={edicao.acessoLimitado}
            onChange={(event) => setEdicao({ ...edicao, acessoLimitado: event.target.checked })}
          />
          Limitar acesso ao painel
        </label>
        {edicao.acessoLimitado && (
          <label className={styles.campo}>
            Acesso até
            <input
              type="date"
              aria-required="true"
              value={edicao.acessoAte ?? ''}
              onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }}
              onChange={(event) => setEdicao({ ...edicao, acessoAte: event.target.value || null })}
            />
            <small>O dia escolhido está incluído, no horário de Brasília.</small>
          </label>
        )}
        <label className={styles.opcao}>
          <input
            type="checkbox"
            checked={edicao.acessoSuspenso}
            onChange={(event) => setEdicao({ ...edicao, acessoSuspenso: event.target.checked })}
          />
          Suspender acesso ao painel
        </label>
        <label className={styles.campo}>
          Motivo da alteração (opcional)
          <textarea rows={2} maxLength={500} value={motivo} onChange={(event) => setMotivo(event.target.value)} />
        </label>
      </fieldset>
      <div className={styles.acoes}>
        <button type="button" className={styles.primario} disabled={!alterado || salvando || confirmarRenovacao} onClick={() => void salvar('salvar')}>
          Salvar acesso
        </button>
        <button
          type="button" className={styles.secundario} disabled={alterado || salvando || confirmarRenovacao}
          aria-expanded={confirmarRenovacao} aria-controls={renovacaoId}
          onClick={() => setConfirmarRenovacao(true)}
        >
          Renovar por um mês
        </button>
      </div>
      <div id={renovacaoId} hidden={!confirmarRenovacao} className={styles.confirmacao}>
        <p role="status">Novo prazo até <strong>{formatarData(renovarAte(estado))}</strong>.{estado.acessoSuspenso && ' A suspensão continuará ativa.'}</p>
        <div className={styles.acoes}>
          <button ref={botaoConfirmar} type="button" className={styles.primario} disabled={salvando} onClick={() => void salvar('renovar')}>Confirmar renovação</button>
          <button type="button" className={styles.secundario} disabled={salvando} onClick={() => setConfirmarRenovacao(false)}>Cancelar</button>
        </div>
      </div>
      {aviso && <p role="status">{aviso}</p>}
      {salvando && <Esqueleto mensagem="Salvando acesso…" />}
      {erro && <p role="alert">{erro}</p>}

      <div className={styles.historico}>
        <h3>Histórico de acesso</h3>
        {erroHistorico ? (
          <>
            <p role="alert">Não foi possível carregar o histórico de acesso.</p>
            <button type="button" className={styles.secundario} onClick={() => setVersaoHistorico((atual) => atual + 1)}>Tentar novamente</button>
          </>
        ) : !historico ? (
          <Esqueleto mensagem="Carregando histórico…" />
        ) : historico.length === 0 ? (
          <p>Nenhuma alteração de acesso registrada.</p>
        ) : (
          <ol className={styles.registros} role="list">
            {historico.map(({ id: alteracao, createdAt, operador, anterior, novo, motivo: justificativa }) => (
              <li key={alteracao}>
                <p className={styles.autoria}>
                  <time dateTime={createdAt}>{horarioDeBrasilia.format(new Date(createdAt))}</time>
                  <span>{operador}</span>
                </p>
                <dl>
                  <div><dt>De</dt><dd>{resumirEstado(anterior)}</dd></div>
                  <div><dt>Para</dt><dd>{resumirEstado(novo)}</dd></div>
                  {justificativa && <div><dt>Motivo</dt><dd>{justificativa}</dd></div>}
                </dl>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
