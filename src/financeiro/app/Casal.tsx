import { formatarPreco } from '../../lojas/moeda'
import { idDe, nomeRelativo, pessoaDe, privadoPraMim, rotuloDoDono, type Casal } from '../casal-comum'
import type { Atividade, Lancamento } from './dados'
import styles from './aplicativo.module.css'

const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short' })

/** Pastilha "Nosso", "Meu" ou o nome do par, com cadeado quando o par escolheu mostrar só o valor. */
export function DonoDoLancamento({ casal, lancamento }: { casal: Casal; lancamento: Lancamento }) {
  const id = idDe(lancamento.dono)
  const tipo = id === null ? 'nosso' : id === casal.eu ? 'meu' : 'par'
  return (
    <span className={styles.dono} data-dono={tipo}>
      {privadoPraMim(casal, id) && <svg viewBox="0 0 24 24" aria-label="Só o valor"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>}
      {rotuloDoDono(casal, id)}
    </span>
  )
}

export function textoDoPagador(casal: Casal, lancamento: Lancamento) {
  return lancamento.pagoPor ? ` por ${nomeRelativo(casal, lancamento.pagoPor)}` : ''
}

/** Quem gasta o quê no mês, o acerto das contas nossas e o que o par fez por último. */
export function ResumoDoCasal({ casal, lancamentos, nomeDoMes, atividade }: {
  casal: Casal
  lancamentos: Lancamento[]
  nomeDoMes: string
  atividade: Atividade[]
}) {
  const saidas = lancamentos.filter((l) => l.tipo === 'pagar')
  const somar = (filtro: (l: Lancamento) => boolean) => saidas.filter(filtro).reduce((total, l) => total + l.valorCentavos, 0)
  const nome = (id: number) => (id === casal.eu ? `${pessoaDe(casal, id)?.nome} (você)` : pessoaDe(casal, id)?.nome) ?? 'Outra conta'
  const fatias = [
    { id: 'nosso', nome: 'Nosso', valor: somar((l) => idDe(l.dono) === null) },
    ...casal.pessoas.map((pessoa) => ({ id: pessoa.id === casal.eu ? 'meu' : 'par', nome: nome(pessoa.id), valor: somar((l) => idDe(l.dono) === pessoa.id) })),
  ]
  const total = fatias.reduce((soma, { valor }) => soma + valor, 0)

  // Acerto meio a meio do mês: quanto cada um já pagou das contas nossas.
  const pagoPor = casal.pessoas.map((pessoa) => ({ pessoa, valor: somar((l) => idDe(l.dono) === null && Boolean(l.pagoEm) && idDe(l.pagoPor) === pessoa.id) }))
  const [a, b] = pagoPor
  const diferenca = a && b ? Math.round((a.valor - b.valor) / 2) : 0
  const credor = diferenca >= 0 ? a : b
  const devedor = diferenca >= 0 ? b : a
  const frase = !a || !b ? 'Quando vocês forem dois, o acerto aparece aqui.'
    : diferenca === 0 ? 'Vocês estão meio a meio nas contas nossas.'
      : devedor.pessoa.id === casal.eu
        ? `Para ficar meio a meio, você passa ${formatarPreco(Math.abs(diferenca))} para ${credor.pessoa.nome}.`
        : `Para ficar meio a meio, ${devedor.pessoa.nome} passa ${formatarPreco(Math.abs(diferenca))} para ${nomeRelativo(casal, credor.pessoa.id)}.`

  return (
    <section className={styles.casal} aria-label="Vocês dois">
      <div className={styles.cartaoDoCasal}>
        <h2>Quem gasta em {nomeDoMes}</h2>
        {total > 0 && (
          <div className={styles.barraDoCasal} aria-hidden="true">
            {fatias.filter(({ valor }) => valor).map((fatia) => <span key={fatia.nome} data-dono={fatia.id} style={{ flexGrow: fatia.valor }} />)}
          </div>
        )}
        <ul role="list">
          {fatias.map((fatia) => (
            <li key={fatia.nome}><span className={styles.ponto} data-dono={fatia.id} aria-hidden="true" />{fatia.nome}<strong>{formatarPreco(fatia.valor)}</strong></li>
          ))}
        </ul>
      </div>
      <div className={styles.cartaoDoCasal}>
        <h2>Acerto das contas nossas</h2>
        <p className={styles.frase}>{frase}</p>
        {a && b && <p className={styles.detalhe}>Em {nomeDoMes}, {a.pessoa.nome} pagou {formatarPreco(a.valor)} e {b.pessoa.nome} {formatarPreco(b.valor)} das contas nossas.</p>}
      </div>
      {atividade.length > 0 && (
        <div className={styles.cartaoDoCasal}>
          <h2>Atividade de vocês</h2>
          <ul role="list">
            {atividade.map((item) => (
              <li key={item.id}>
                <span className={styles.inicial} data-dono={item.pessoa === casal.eu ? 'meu' : 'par'} aria-hidden="true">{(pessoaDe(casal, item.pessoa)?.nome ?? '?').charAt(0)}</span>
                <span>{item.pessoa === casal.eu ? 'Você' : pessoaDe(casal, item.pessoa)?.nome ?? 'Alguém'} {item.acao} {privadoPraMim(casal, item.dono) ? (item.tipo === 'receber' ? 'uma entrada pessoal' : 'um gasto pessoal') : item.descricao}</span>
                <small>{quando.format(new Date(item.quando)).replace('.', '')}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
