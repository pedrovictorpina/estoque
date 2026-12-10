'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { formatarPreco } from '../../lojas/moeda'
import { meioDia } from '../datas'
import type { Proposta } from './assistente-servidor'
import { salvarLancamento } from './FormularioLancamento'
import comuns from './aplicativo.module.css'
import styles from './assistente.module.css'

type Anexo = { nome: string; tipo: string; dados: string }
type EstadoDaProposta = 'pendente' | 'aplicando' | 'aplicada' | 'descartada'
type Mensagem = { papel: 'cliente' | 'assistente'; texto: string; anexos?: string[]; propostas?: Proposta[]; estado?: EstadoDaProposta; erro?: string }
type Reconhecimento = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void
  onresult: ((evento: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null; onerror: (() => void) | null }

const TAMANHO_MAXIMO = 5 * 1024 * 1024
const sugestoes = [
  'Quanto tenho para pagar nos próximos 7 dias?',
  'Lance o aluguel de R$ 1.500 todo dia 10 até junho.',
  'Marque a conta de luz deste mês como paga.',
  'Qual foi o meu resultado nos últimos 3 meses?',
]
const dataBr = (dia: string | null) => (dia ? dia.split('-').reverse().join('/') : '')

function construtorDeVoz(): (new () => Reconhecimento) | undefined {
  if (typeof window === 'undefined') return undefined
  const janela = window as unknown as Record<string, new () => Reconhecimento>
  return janela.SpeechRecognition ?? janela.webkitSpeechRecognition
}

function lerArquivo(arquivo: File) {
  return new Promise<Anexo>((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver({ nome: arquivo.name, tipo: arquivo.type || 'text/plain', dados: String(leitor.result).split(',')[1] ?? '' })
    leitor.onerror = () => rejeitar(new Error(`Não foi possível ler "${arquivo.name}".`))
    leitor.readAsDataURL(arquivo)
  })
}

function descreverProposta(p: Proposta) {
  const nome = p.atual?.descricao ?? p.descricao ?? ''
  const tipo = (p.tipo ?? p.atual?.tipo) === 'receber' ? 'Entrada' : 'Saída'
  if (p.acao === 'criar') return { titulo: `Criar “${nome}”`, detalhe: `${tipo} de ${formatarPreco(p.valorCentavos ?? 0)} · vence ${dataBr(p.vencimento)}${p.pagoEm ? ` · paga em ${dataBr(p.pagoEm)}` : ''}` }
  if (p.acao === 'excluir') return { titulo: `Excluir “${nome}”`, detalhe: p.atual ? `${formatarPreco(p.atual.valorCentavos)} · vence ${dataBr(p.atual.vencimento.slice(0, 10))}` : '' }
  if (p.acao === 'marcar_pago') return { titulo: `Dar baixa em “${nome}”`, detalhe: `${(p.atual?.tipo ?? p.tipo) === 'receber' ? 'Recebido' : 'Pago'} em ${p.pagoEm ? dataBr(p.pagoEm) : 'hoje'}` }
  if (p.acao === 'reabrir') return { titulo: `Reabrir “${nome}”`, detalhe: 'Volta a ficar em aberto' }
  const mudancas = [
    p.descricao && p.descricao !== p.atual?.descricao && `nome: ${p.descricao}`,
    p.valorCentavos && `valor: ${p.atual ? `${formatarPreco(p.atual.valorCentavos)} → ` : ''}${formatarPreco(p.valorCentavos)}`,
    p.vencimento && `vencimento: ${dataBr(p.vencimento)}`,
    p.tipo && p.tipo !== p.atual?.tipo && `tipo: ${p.tipo === 'receber' ? 'entrada' : 'saída'}`,
    p.pagoEm && `pago em ${dataBr(p.pagoEm)}`,
    p.observacao && `observação: ${p.observacao}`,
  ].filter(Boolean)
  return { titulo: `Editar “${nome}”`, detalhe: mudancas.join(' · ') }
}

async function aplicarProposta(p: Proposta, loja: number, hoje: string) {
  if (p.acao === 'criar') {
    return salvarLancamento(undefined, { tenant: loja, tipo: p.tipo, descricao: p.descricao, valorCentavos: p.valorCentavos, vencimento: meioDia(p.vencimento), pagoEm: meioDia(p.pagoEm), observacao: p.observacao })
  }
  if (!p.id) throw new Error('Alteração sem lançamento.')
  if (p.acao === 'excluir') return salvarLancamento(p.id, {}, 'DELETE')
  if (p.acao === 'marcar_pago') return salvarLancamento(p.id, { pagoEm: meioDia(p.pagoEm ?? hoje) })
  if (p.acao === 'reabrir') return salvarLancamento(p.id, { pagoEm: null })
  const campos = { tipo: p.tipo, descricao: p.descricao, valorCentavos: p.valorCentavos, vencimento: meioDia(p.vencimento), pagoEm: meioDia(p.pagoEm), observacao: p.observacao }
  return salvarLancamento(p.id, Object.fromEntries(Object.entries(campos).filter(([, valor]) => valor !== null)))
}

function Propostas({ mensagem, aoAplicar, aoDescartar }: { mensagem: Mensagem; aoAplicar: () => void; aoDescartar: () => void }) {
  const propostas = mensagem.propostas ?? []
  const estado = mensagem.estado ?? 'pendente'
  return (
    <div className={styles.propostas} data-estado={estado}>
      <ul role="list">
        {propostas.map((p, i) => {
          const { titulo, detalhe } = descreverProposta(p)
          return <li key={i} data-acao={p.acao}><strong>{titulo}</strong>{detalhe && <span>{detalhe}</span>}</li>
        })}
      </ul>
      {mensagem.erro && <p className={comuns.erro} role="alert">{mensagem.erro}</p>}
      {estado === 'aplicada' && <p className={styles.situacao} role="status">Alterações aplicadas.</p>}
      {estado === 'descartada' && <p className={styles.situacao}>Descartado. Nada foi alterado.</p>}
      {(estado === 'pendente' || estado === 'aplicando') && (
        <div className={styles.botoesDaProposta}>
          <button type="button" className={comuns.primario} disabled={estado === 'aplicando'} onClick={aoAplicar}>
            {estado === 'aplicando' ? 'Aplicando…' : propostas.length > 1 ? `Aplicar ${propostas.length} alterações` : 'Aplicar alteração'}
          </button>
          <button type="button" className={comuns.secundario} disabled={estado === 'aplicando'} onClick={aoDescartar}>Descartar</button>
        </div>
      )}
    </div>
  )
}

/** Aba Assistente: conversa por texto, voz (ditado do navegador), fotos, PDFs e planilhas; as mudanças só valem após o "Aplicar". */
export default function Assistente({ loja, hoje, configurado }: { loja: number; hoje: string; configurado: boolean }) {
  const router = useRouter()
  const chave = `assistente-financeiro-${loja}`
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [texto, setTexto] = useState('')
  const [anexos, setAnexos] = useState<Anexo[]>([])
  const [aviso, setAviso] = useState('')
  const [pensando, setPensando] = useState(false)
  const [ouvindo, setOuvindo] = useState(false)
  const [temVoz, setTemVoz] = useState(false)
  const voz = useRef<Reconhecimento | null>(null)
  const fim = useRef<HTMLDivElement>(null)
  const seletor = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setTemVoz(Boolean(construtorDeVoz()))
    try { setMensagens(JSON.parse(sessionStorage.getItem(chave) ?? '[]') as Mensagem[]) } catch { /* conversa salva inválida: começa do zero */ }
  }, [chave])
  useEffect(() => {
    sessionStorage.setItem(chave, JSON.stringify(mensagens.slice(-40)))
    fim.current?.scrollIntoView({ block: 'end', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [chave, mensagens, pensando])

  const atualizar = (indice: number, mudanca: Partial<Mensagem>) => setMensagens((atuais) => atuais.map((m, i) => (i === indice ? { ...m, ...mudanca } : m)))

  async function aplicar(indice: number) {
    const propostas = mensagens[indice]?.propostas ?? []
    atualizar(indice, { estado: 'aplicando', erro: undefined })
    for (const [posicao, proposta] of propostas.entries()) {
      try {
        await aplicarProposta(proposta, loja, hoje)
      } catch (falha) {
        atualizar(indice, { estado: 'pendente', propostas: propostas.slice(posicao), erro: `${posicao ? `${posicao} aplicada(s). ` : ''}${descreverProposta(proposta).titulo}: ${falha instanceof Error ? falha.message : 'falhou'}` })
        router.refresh()
        return
      }
    }
    atualizar(indice, { estado: 'aplicada' })
    router.refresh()
  }

  async function anexar(arquivos: FileList | null) {
    setAviso('')
    for (const arquivo of Array.from(arquivos ?? [])) {
      if (arquivo.type.startsWith('audio/')) { setAviso('Para falar com o assistente, use o botão do microfone.'); continue }
      if (arquivo.size > TAMANHO_MAXIMO) { setAviso(`"${arquivo.name}" passa de 5 MB.`); continue }
      try {
        const anexo = await lerArquivo(arquivo)
        setAnexos((atuais) => [...atuais, anexo].slice(0, 5))
      } catch (falha) {
        setAviso(falha instanceof Error ? falha.message : 'Não foi possível ler o arquivo.')
      }
    }
    if (seletor.current) seletor.current.value = ''
  }

  function alternarVoz() {
    if (ouvindo) return voz.current?.stop()
    const Construtor = construtorDeVoz()
    if (!Construtor) return
    const reconhecimento = new Construtor()
    reconhecimento.lang = 'pt-BR'
    reconhecimento.interimResults = false
    reconhecimento.continuous = true
    const inicio = texto ? `${texto.trimEnd()} ` : ''
    let falado = ''
    reconhecimento.onresult = (evento) => {
      for (let i = evento.resultIndex; i < evento.results.length; i++) if (evento.results[i].isFinal) falado += evento.results[i][0].transcript
      setTexto(inicio + falado.trim())
    }
    reconhecimento.onend = () => setOuvindo(false)
    reconhecimento.onerror = () => { setOuvindo(false); setAviso('Não consegui ouvir. Confira a permissão do microfone.') }
    voz.current = reconhecimento
    setOuvindo(true)
    reconhecimento.start()
  }

  async function enviar(evento?: FormEvent, sugestao?: string) {
    evento?.preventDefault()
    const mensagem = (sugestao ?? texto).trim()
    if ((!mensagem && !anexos.length) || pensando) return
    voz.current?.stop()
    // O servidor só usa as 20 últimas e corta cada uma em 4000 caracteres; mandar mais só gasta o limite do corpo.
    const historico = mensagens.slice(-20).map(({ papel, texto: conteudo }) => ({ papel, texto: conteudo.slice(0, 4000) }))
    const enviados = anexos
    setMensagens((atuais) => [...atuais, { papel: 'cliente', texto: mensagem, anexos: enviados.map(({ nome }) => nome) }])
    setTexto('')
    setAnexos([])
    setAviso('')
    setPensando(true)
    try {
      const resposta = await fetch(`/api/financeiro/assistente/${loja}`, {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagem, historico, anexos: enviados }),
      })
      const dados = await resposta.json().catch(() => ({})) as { texto?: string; propostas?: Proposta[]; error?: string }
      if (!resposta.ok) throw new Error(dados.error ?? 'O assistente não respondeu. Tente de novo.')
      setMensagens((atuais) => [...atuais, { papel: 'assistente', texto: dados.texto ?? '', propostas: dados.propostas?.length ? dados.propostas : undefined }])
    } catch (falha) {
      setMensagens((atuais) => [...atuais, { papel: 'assistente', texto: falha instanceof Error ? falha.message : 'O assistente não respondeu.', erro: 'falha' }])
    } finally {
      setPensando(false)
    }
  }

  if (!configurado) {
    return (
      <div className={styles.desligado}>
        <h2>Assistente ainda não ativado</h2>
        <p>Quando o suporte ativar o assistente nesta instalação, você poderá pedir por texto, voz, foto ou PDF para lançar, corrigir, dar baixa e excluir contas.</p>
      </div>
    )
  }

  return (
    <div className={styles.assistente}>
      <div className={styles.conversa} aria-live="polite">
        {!mensagens.length && (
          <div className={styles.boasVindas}>
            <h2>Peça do seu jeito</h2>
            <p>Escreva, fale ou mande a foto de um boleto, nota ou extrato. Eu preparo as alterações e você confirma antes de qualquer mudança.</p>
            <ul role="list">
              {sugestoes.map((sugestao) => <li key={sugestao}><button type="button" onClick={() => enviar(undefined, sugestao)}>{sugestao}</button></li>)}
            </ul>
          </div>
        )}
        {mensagens.map((mensagem, i) => (
          <div key={i} className={styles.mensagem} data-papel={mensagem.papel} data-erro={mensagem.erro === 'falha' || undefined}>
            {mensagem.texto && <p>{mensagem.texto}</p>}
            {!!mensagem.anexos?.length && <ul className={styles.anexosEnviados} role="list">{mensagem.anexos.map((nome) => <li key={nome}>{nome}</li>)}</ul>}
            {!!mensagem.propostas?.length && (
              <Propostas mensagem={mensagem} aoAplicar={() => aplicar(i)} aoDescartar={() => atualizar(i, { estado: 'descartada', erro: undefined })} />
            )}
          </div>
        ))}
        {pensando && (
          <div className={`${styles.mensagem} ${styles.pensando}`} data-papel="assistente" role="status">
            <span className={styles.oculto}>Pensando…</span>
            <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
          </div>
        )}
        <div ref={fim} />
      </div>

      <form className={styles.compositor} onSubmit={enviar}>
        {!!anexos.length && (
          <ul className={styles.anexos} role="list">
            {anexos.map(({ nome }, i) => (
              <li key={`${nome}-${i}`}>{nome}<button type="button" aria-label={`Remover ${nome}`} onClick={() => setAnexos((atuais) => atuais.filter((_, j) => j !== i))}>×</button></li>
            ))}
          </ul>
        )}
        {aviso && <p className={comuns.erro} role="alert">{aviso}</p>}
        <div className={styles.linhaDoCompositor}>
          <input ref={seletor} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,text/csv,.csv,.txt,.ofx" onChange={(e) => anexar(e.target.files)} />
          <button type="button" className={styles.icone} aria-label="Anexar foto ou arquivo" onClick={() => seletor.current?.click()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5 12.4 19a5 5 0 0 1-7-7l8-8a3.4 3.4 0 0 1 4.8 4.8l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3" /></svg>
          </button>
          <textarea rows={1} value={texto} placeholder={ouvindo ? 'Ouvindo…' : 'Peça ao assistente'} aria-label="Mensagem para o assistente" maxLength={4000}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() } }} />
          {temVoz && (
            <button type="button" className={styles.icone} data-ativo={ouvindo || undefined} aria-pressed={ouvindo} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar a mensagem'} onClick={alternarVoz}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
          )}
          <button type="submit" className={styles.enviar} aria-label="Enviar" disabled={pensando || (!texto.trim() && !anexos.length)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
          </button>
        </div>
        <p className={styles.privacidade}>As mensagens e os anexos são processados pelo Claude, da Anthropic.</p>
      </form>
    </div>
  )
}
