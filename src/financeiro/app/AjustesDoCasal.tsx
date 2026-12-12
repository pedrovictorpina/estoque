'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'

import { pessoaDe, type Casal, type Privacidade } from '../casal-comum'
import comuns from './aplicativo.module.css'
import styles from './ajustes.module.css'

const validade = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

async function pedir(caminho: string, metodo: 'POST' | 'PATCH', corpo?: object) {
  const resposta = await fetch(caminho, {
    method: metodo, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const dados = await resposta.json().catch(() => ({})) as { message?: string; error?: string; url?: string }
  if (!resposta.ok) throw new Error(dados.error ?? dados.message ?? 'Não foi possível concluir. Tente de novo.')
  return dados
}

/** Ajustes do financeiro do casal: quem está nele, o convite para o par, o próprio nome e a privacidade. */
export default function AjustesDoCasal({ loja, casal, convite }: { loja: number; casal: Casal; convite: { id: number; expiresAt: string } | null }) {
  const router = useRouter()
  const eu = pessoaDe(casal, casal.eu)
  const par = casal.pessoas.find(({ id }) => id !== casal.eu)
  const [nome, setNome] = useState(eu?.nome ?? '')
  const [privacidade, setPrivacidade] = useState<Privacidade>(eu?.privacidade ?? 'tudo')
  const [link, setLink] = useState('')
  const [aviso, setAviso] = useState('')
  const [estado, setEstado] = useState<{ erro?: string; ocupado?: boolean }>({})

  async function executar(acao: () => Promise<void>) {
    setEstado({ ocupado: true })
    setAviso('')
    try {
      await acao()
      setEstado({})
      router.refresh()
    } catch (falha) {
      setEstado({ erro: falha instanceof Error ? falha.message : 'Não foi possível concluir. Tente de novo.' })
    }
  }

  const convidar = () => executar(async () => {
    const { url } = await pedir('/api/convites', 'POST', { loja })
    if (url) setLink(url)
  })
  const cancelar = (id: number) => executar(async () => {
    await pedir(`/api/convites?id=${id}`, 'PATCH')
    setLink('')
  })
  const salvarNome = (evento: FormEvent) => {
    evento.preventDefault()
    void executar(async () => {
      await pedir('/api/minha-conta', 'POST', { acao: 'casal', nome })
      setAviso('Nome salvo.')
    })
  }
  const escolher = (valor: Privacidade) => {
    setPrivacidade(valor)
    void executar(() => pedir('/api/minha-conta', 'POST', { acao: 'casal', privacidade: valor }).then(() => undefined))
  }
  async function compartilhar() {
    const texto = 'Vamos dividir o financeiro: abra o link e crie seu acesso.'
    if (navigator.share) {
      await navigator.share({ title: 'Convite para o financeiro', text: texto, url: link }).catch(() => undefined)
      return
    }
    await navigator.clipboard.writeText(link)
    setAviso('Link copiado.')
  }

  return (
    <>
      <section className={styles.grupo} aria-labelledby="ajustes-casal">
        <h2 id="ajustes-casal">Vocês dois</h2>
        <div className={styles.cartao}>
          {casal.pessoas.map((pessoa) => (
            <div key={pessoa.id} className={styles.linha}>
              <span>{pessoa.nome}{pessoa.id === casal.eu ? ' (você)' : ''}</span>
            </div>
          ))}
          {!par && (
            <div className={styles.formulario}>
              {link ? (
                <>
                  <p className={styles.pendente} role="status">{link}</p>
                  <p className={styles.nota}>Serve para uma pessoa e vale por 72 horas. Quem abrir cria a própria senha e já entra no financeiro de vocês.</p>
                  <div className={comuns.botoes}>
                    <button className={comuns.primario} type="button" onClick={() => void compartilhar()}>Compartilhar</button>
                    <button className={comuns.secundario} type="button" onClick={() => void navigator.clipboard.writeText(link).then(() => setAviso('Link copiado.'))}>Copiar link</button>
                  </div>
                </>
              ) : convite ? (
                <>
                  <p className={styles.nota}>Há um convite aberto até {validade.format(new Date(convite.expiresAt))}. O link só aparece quando é gerado; para enviar de novo, gere outro (o anterior deixa de valer).</p>
                  <div className={comuns.botoes}>
                    <button className={comuns.primario} type="button" disabled={estado.ocupado} onClick={convidar}>Gerar outro link</button>
                    <button className={comuns.secundario} type="button" disabled={estado.ocupado} onClick={() => cancelar(convite.id)}>Cancelar convite</button>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.nota}>Seu par entra pelo próprio celular e vê o mesmo financeiro. Uma assinatura para os dois.</p>
                  <button className={comuns.primario} type="button" disabled={estado.ocupado} onClick={convidar}>Convidar meu par</button>
                </>
              )}
            </div>
          )}
          <form className={styles.formulario} onSubmit={salvarNome} aria-label="Seu nome">
            <label>Seu nome, como {par ? par.nome : 'seu par'} vê
              <input required maxLength={60} autoComplete="given-name" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <button className={comuns.secundario} type="submit" disabled={estado.ocupado || !nome.trim() || nome.trim() === eu?.nome}>Salvar nome</button>
          </form>
        </div>
        {estado.erro && <p className={`${styles.nota} ${comuns.erro}`} role="alert">{estado.erro}</p>}
        {aviso && <p className={styles.nota} role="status">{aviso}</p>}
      </section>

      <section className={styles.grupo} aria-labelledby="ajustes-privacidade">
        <h2 id="ajustes-privacidade">Privacidade</h2>
        <div className={styles.cartao}>
          <div className={`${styles.linha} ${styles.linhaDasCores}`}>
            <span id="ajustes-privacidade-rotulo">O que {par?.nome ?? 'seu par'} vê dos seus lançamentos pessoais</span>
            <div className={styles.segmentos} role="radiogroup" aria-labelledby="ajustes-privacidade-rotulo">
              {([['tudo', 'Tudo'], ['valor', 'Só o valor']] as const).map(([valor, rotulo]) => (
                <label key={valor}>
                  <input type="radio" name="privacidade" checked={privacidade === valor} disabled={estado.ocupado} onChange={() => escolher(valor)} />
                  <span>{rotulo}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <p className={styles.nota}>
          {privacidade === 'valor'
            ? `Seus lançamentos marcados como "Meu" aparecem para ${par?.nome ?? 'seu par'} como "Gasto pessoal de ${eu?.nome ?? 'você'}", só com o valor. Bom para presentes. O que é Nosso aparece sempre.`
            : `${par?.nome ?? 'Seu par'} vê os seus lançamentos pessoais como você vê.`}
        </p>
      </section>
    </>
  )
}
