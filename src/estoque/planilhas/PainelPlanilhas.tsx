'use client'

import { useRouter } from 'next/navigation'
import { useId, useRef, useState, type FormEvent } from 'react'

import { maximoArquivo, maximoLinhas, type PreviaDaPlanilha } from './contrato'
import Esqueleto from '@/ui/Esqueleto'
import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import styles from './planilhas.module.css'

type Loja = { id: number; nome: string }

export default function PainelPlanilhas({ lojas, lojaInicial }: { lojas: Loja[]; lojaInicial?: number }) {
  const id = useId()
  const router = useRouter()
  const arquivoInput = useRef<HTMLInputElement>(null)
  const [loja, setLoja] = useState(String(lojaInicial ?? (lojas.length === 1 ? lojas[0].id : '')))
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [alterarEstoque, setAlterarEstoque] = useState(false)
  const [previa, setPrevia] = useState<PreviaDaPlanilha | null>(null)
  const [executando, setExecutando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  function reiniciarPrevia() {
    setPrevia(null)
    setMensagem('')
    setErro('')
  }

  function selecionar(arquivo: File | null) {
    reiniciarPrevia()
    setArquivo(null)
    if (!arquivo) return
    if (!/\.xlsx$/i.test(arquivo.name) || !arquivo.size || arquivo.size > maximoArquivo) {
      setErro('Selecione um arquivo .xlsx válido de até 2 MB.')
      return
    }
    setArquivo(arquivo)
  }

  async function enviar(acao: 'prever' | 'aplicar') {
    if (!loja || !arquivo || executando) return
    if (acao === 'aplicar' && !previa?.revisao) return
    setExecutando(true)
    setErro('')
    setMensagem('')
    try {
      const corpo = new FormData()
      corpo.set('arquivo', arquivo)
      corpo.set('acao', acao)
      corpo.set('loja', loja)
      corpo.set('alterarEstoque', String(alterarEstoque))
      if (acao === 'aplicar' && previa?.revisao) corpo.set('revisao', previa.revisao)
      const resposta = await fetch('/api/estoque/planilha', { method: 'POST', body: corpo })
      const dados = await resposta.json()
      if (!resposta.ok) {
        if (acao === 'aplicar' && [400, 409].includes(resposta.status)) setPrevia(null)
        setErro(typeof dados.message === 'string' ? dados.message : 'Não foi possível concluir a importação.')
      } else if (acao === 'prever') {
        setPrevia(dados)
        setMensagem(dados.erros.length ? 'Corrija os erros indicados antes de importar.' : 'Prévia pronta para conferência.')
      } else {
        setPrevia(null)
        setArquivo(null)
        if (arquivoInput.current) arquivoInput.current.value = ''
        setMensagem(`Importação concluída. Produtos criados: ${dados.criados}. Produtos atualizados: ${dados.atualizados}.`)
        router.refresh()
      }
    } catch {
      setErro('Não foi possível concluir a importação. Tente novamente.')
    } finally {
      setExecutando(false)
    }
  }

  function prever(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void enviar('prever')
  }

  const alteracoes = previa?.itens.filter((item) => item.acao !== 'manter').length ?? 0

  return (
    <section id="planilhas-de-estoque" className={styles.secao} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`}>Planilhas de estoque</h2>
      {!lojas.length ? <p>Nenhuma loja vinculada à sua conta.</p> : (
        <form className={styles.formulario} onSubmit={prever}>
          <label htmlFor={`${id}-loja`}>Loja da planilha</label>
          <SeletorPersonalizado id={`${id}-loja`} rotulo="Loja da planilha" valor={loja} disabled={executando}
            aoAlterar={(valor) => { setLoja(valor); reiniciarPrevia() }}
            opcoes={[{ valor: '', rotulo: 'Selecione uma loja', disabled: true }, ...lojas.map((opcao) => ({ valor: String(opcao.id), rotulo: opcao.nome }))]} />
          {loja && (
            <div className={styles.acoes}>
              <a href={`/api/estoque/planilha?tipo=modelo&loja=${loja}`}>Baixar modelo Excel</a>
              <a href={`/api/estoque/planilha?tipo=catalogo&loja=${loja}`}>Exportar catálogo Excel</a>
            </div>
          )}
          <div className={styles.arquivo} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault()
            if (!executando) {
              if (arquivoInput.current) arquivoInput.current.value = ''
              selecionar(event.dataTransfer.files[0] ?? null)
            }
          }}>
            <label htmlFor={`${id}-arquivo`}>Importar planilha Excel</label>
            <input ref={arquivoInput} type="file" id={`${id}-arquivo`} accept=".xlsx" disabled={executando} aria-describedby={`${id}-arquivo-limite`}
              onChange={(event) => selecionar(event.target.files?.[0] ?? null)} />
            <small id={`${id}-arquivo-limite`}>Arquivo .xlsx de até 2 MB e {maximoLinhas} produtos.</small>
            {arquivo && <p>Arquivo selecionado: {arquivo.name}</p>}
          </div>
          <label className={styles.estoque}>
            <input type="checkbox" checked={alterarEstoque} disabled={executando} onChange={(event) => { setAlterarEstoque(event.target.checked); reiniciarPrevia() }} />
            Atualizar o saldo de estoque informado na planilha
          </label>
          <div className={styles.acoes}>
            <button type="submit" disabled={executando || !loja || !arquivo}>Conferir prévia</button>
          </div>
          {executando && <Esqueleto mensagem="Processando a planilha…" />}
          {erro && <p className={styles.erro} role="alert">{erro}</p>}
          {mensagem && <p role="status">{mensagem}</p>}
          {previa && (
            <div className={styles.previa}>
              <h3>Prévia da importação</h3>
              {previa.erros.length > 0 ? (
                <ul>{previa.erros.map(({ linha, mensagem }, index) => <li key={`${linha}-${index}`}><strong>Linha {linha}.</strong> {mensagem}</li>)}</ul>
              ) : (
                <>
                  <p>{alteracoes} {alteracoes === 1 ? 'produto com alteração' : 'produtos com alterações'}.</p>
                  <ul>
                    {previa.itens.map((item) => (
                      <li key={item.linha}>
                        <strong>{item.nome}</strong> ({item.sku})<br />
                        {item.acao === 'criar' && 'Criar produto'}
                        {item.acao === 'manter' && 'Sem alteração'}
                        {item.dadosMudam && 'Atualizar cadastro'}
                        {(item.estoqueAnterior ?? 0) !== item.estoqueNovo && (
                          <p>Ajustar estoque: {item.estoqueAnterior ?? 0} → {item.estoqueNovo}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                  {alteracoes > 0 && previa.revisao && (
                    <div className={styles.acoes}>
                      <button type="button" data-principal onClick={() => void enviar('aplicar')} disabled={executando}>Confirmar importação</button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </form>
      )}
    </section>
  )
}
