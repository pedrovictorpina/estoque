'use client'

import { useState, type FormEvent } from 'react'
import { centavosDoPrecoColado, formatarPreco } from '../../lojas/moeda'
import type { Lancamento } from './dados'
import { preverCaixa, preverFaturas, type Parcela } from './planejamento'
import comuns from './aplicativo.module.css'
import styles from './planejamento.module.css'

const dataCurta = (dia: string) => dia.slice(8, 10) + '/' + dia.slice(5, 7)
const mesLegivel = new Intl.DateTimeFormat('pt-BR', { year: 'numeric', month: 'long', timeZone: 'UTC' })
const maximo = 999_999_999
const lerValor = (texto: string) => {
  const limpo = texto.trim()
  const negativo = limpo.startsWith('-')
  const numero = centavosDoPrecoColado(negativo ? limpo.slice(1).trim() : limpo)
  return numero == null || numero > maximo ? null : numero * (negativo ? -1 : 1)
}

export default function Planejamento({ hoje, mes, lancamentos }: { hoje: string; mes: string; lancamentos: Lancamento[] }) {
  const [saldo, setSaldo] = useState('')
  const [gasto, setGasto] = useState('')
  const [parcelas, setParcelas] = useState<Parcela[]>([])
  const [editando, setEditando] = useState<number | null>(null)
  const [erro, setErro] = useState('')
  const saldoCentavos = lerValor(saldo)
  const gastoCentavos = gasto.trim() ? lerValor(gasto) : 0
  const atual = mes === hoje.slice(0, 7)
  const previsao = atual && saldoCentavos != null && gastoCentavos != null && gastoCentavos >= 0
    ? preverCaixa(hoje, saldoCentavos, lancamentos, gastoCentavos) : null
  const faturas = preverFaturas(parcelas, mes)
  const reg = parcelas.find((p) => p.id === editando)
  function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    const nome = String(dados.get('nome') ?? '').trim()
    const valor = lerValor(String(dados.get('valor') ?? ''))
    const quantidade = Number(dados.get('quantidade'))
    const inicio = String(dados.get('inicio') ?? '')
    if (!nome || nome.length > 90 || !valor || valor < 0 || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 60 ||
        !/^20\d{2}-(0[1-9]|1[0-2])$/.test(inicio)) return setErro('Confira o nome, o valor, o mês e a quantidade (de 1 a 60).')
    if (!reg && parcelas.length >= 50) return setErro('Limite de 50 compras por simulação.')
    const parcela = { id: reg?.id ?? Math.max(0, ...parcelas.map((p) => p.id)) + 1, nome, valor, quantidade, inicio }
    setParcelas((existentes) => reg ? existentes.map((p) => p.id === reg.id ? parcela : p) : [...existentes, parcela])
    setEditando(null)
    setErro('')
    form.reset()
  }

  return (
    <section className={styles.grade} aria-label="Planejamento do Meu Mês">
      <details className={comuns.cartao} open>
        <summary>Se eu gastar isso hoje?</summary>
        {!atual ? <p>Volte ao mês atual para simular um gasto de hoje.</p> : <>
          <p>Informe o saldo disponível agora. Usamos as contas abertas desta loja para prever se vai faltar dinheiro antes da próxima entrada.</p>
          <div className={styles.campos}>
            <label>Saldo disponível hoje (R$)<input inputMode="decimal" maxLength={17} value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="Ex.: 500,00" /></label>
            <label>Gasto para simular (R$)<input inputMode="decimal" maxLength={16} value={gasto} onChange={(e) => setGasto(e.target.value)} placeholder="Opcional" /></label>
          </div>
          <div aria-live="polite">
            {saldo && saldoCentavos == null || gasto && (gastoCentavos == null || gastoCentavos < 0)
              ? <p className={comuns.erro}>Use um valor válido, como 120,00.</p> : null}
            {previsao && <div className={styles.resultado} data-alerta={Boolean(previsao.falta || previsao.naoCobreAgora)}>
              {previsao.naoCobreAgora && <strong>Seu saldo de agora não cobre esse gasto.</strong>}
              {previsao.falta ? <strong>Podem faltar {formatarPreco(-previsao.falta.saldo)} em {dataCurta(previsao.falta.dia)}.</strong>
                : !previsao.naoCobreAgora && <strong>Nenhum saldo negativo nas datas previstas.</strong>}
              <span>Previsão no fim do mês: {formatarPreco(previsao.saldoFinal)}.</span>
              {(gastoCentavos ?? 0) === 0 && !previsao.falta && <span>Estimativa diária: {formatarPreco(previsao.porDia)}.</span>}
            </div>}
          </div>
          {previsao && <details><summary>Ver previsão por data</summary><ul className={styles.lista}>
            {previsao.dias.map((d) => <li key={d.dia}><div><strong>{dataCurta(d.dia)}</strong>
              {d.eventos.map((e) => <small key={e.id}>{e.descricao} · {e.tipo === 'pagar' ? '−' : '+'}{formatarPreco(e.valorCentavos)}</small>)}</div>
              <strong>{formatarPreco(d.saldo)}</strong></li>)}
          </ul></details>}
          <small>Receitas atrasadas não entram na previsão. A simulação não salva lançamentos.</small>
        </>}
      </details>

      <details className={comuns.cartao}>
        <summary>Próximas faturas</summary>
        <p>Some compras parceladas para ver quanto já está comprometido. A simulação é temporária e não desconta nada do saldo.</p>
        {parcelas.length > 0 && <ul className={styles.lista}>{parcelas.map((p) => (
          <li key={p.id}><div><strong>{p.nome}</strong><small>{p.quantidade} × {formatarPreco(p.valor)}</small></div>
            <div className={styles.acoes}>
              <button className={comuns.secundario} type="button" onClick={() => { setEditando(p.id); setErro('') }}>Editar<span className={styles.sr}> {p.nome}</span></button>
              <button className={comuns.secundario} type="button" onClick={() => { setParcelas((itens) => itens.filter((item) => item.id !== p.id)); if (editando === p.id) setEditando(null) }}>Remover<span className={styles.sr}> {p.nome}</span></button>
            </div>
          </li>
        ))}</ul>}
        {faturas.length > 0 && <ul className={styles.lista} aria-label="Previsão mensal das faturas" aria-live="polite">{faturas.map((item) =>
          <li key={item.mes}><div><strong>{mesLegivel.format(new Date(item.mes + '-01T12:00:00Z'))}</strong><small>{item.parcelas.map((p) => p.nome).join(' · ')}</small></div><strong>{formatarPreco(item.total)}</strong></li>
        )}</ul>}
        <form key={editando ?? 'nova'} onSubmit={salvar} className={styles.campos}>
          <label>Compra<input name="nome" required maxLength={90} defaultValue={reg?.nome} placeholder="Ex.: Geladeira" /></label>
          <label>Valor da parcela (R$)<input name="valor" inputMode="decimal" required maxLength={16} defaultValue={reg ? (reg.valor / 100).toFixed(2).replace('.', ',') : ''} placeholder="0,00" /></label>
          <label>Parcelas que faltam<input name="quantidade" type="number" required min={1} max={60} defaultValue={reg?.quantidade ?? 1} /></label>
          <label>Mês da primeira fatura<input name="inicio" type="month" required defaultValue={reg?.inicio ?? mes} min="2000-01" max="2099-12" /></label>
          {erro && <p className={comuns.erro} role="alert">{erro}</p>}
          <div className={styles.acoes}>
            <button className={comuns.primario} type="submit">{reg ? 'Salvar parcela' : 'Adicionar parcelamento'}</button>
            {reg && <button className={comuns.secundario} type="button" onClick={() => { setEditando(null); setErro('') }}>Cancelar</button>}
          </div>
        </form>
      </details>
    </section>
  )
}
