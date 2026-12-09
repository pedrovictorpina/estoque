'use client'

import SeletorPersonalizado from '@/ui/SeletorPersonalizado'
import styles from '../clientes/clientes.module.css'
import { centavosDoPrecoColado, centavosDosDigitos, formatarPreco } from '../lojas/moeda'
import { tiposDeValor, valorMensal, type Cobranca, type PlanoResumo, type TipoDeValor } from './cobranca'
import proprios from './planos.module.css'

export type EstadoDaCobranca = { plano: string; tipo: TipoDeValor; desconto: string; valor: number | null }

export const estadoInicial = (inicial: { plano?: number; tipo?: TipoDeValor | null; desconto?: number | null; valor?: number | null } = {}): EstadoDaCobranca => ({
  plano: inicial.plano ? String(inicial.plano) : '',
  tipo: inicial.tipo ?? (typeof inicial.valor === 'number' ? 'personalizado' : 'plano'),
  desconto: inicial.desconto ? String(inicial.desconto) : '',
  valor: inicial.valor ?? null,
})

export const cobrancaDoEstado = ({ plano, tipo, desconto, valor }: EstadoDaCobranca): Cobranca => ({
  planoContratado: plano ? Number(plano) : null,
  tipoDeValor: tipo,
  descontoPercentual: tipo === 'desconto' && desconto ? Number(desconto) : null,
  mensalidadeCentavos: tipo === 'personalizado' ? valor : null,
})

/** O que falta para gravar, ou undefined quando está pronto. */
export function pendenciaDaCobranca({ plano, tipo, desconto, valor }: EstadoDaCobranca) {
  if ((tipo === 'plano' || tipo === 'desconto') && !plano) return 'Escolha um plano para usar o preço dele.'
  if (tipo === 'desconto' && !(Number.isInteger(Number(desconto)) && Number(desconto) >= 1 && Number(desconto) <= 100)) return 'Informe um desconto de 1% a 100%.'
  if (tipo === 'personalizado' && valor === null) return 'Informe o valor.'
}

type Props = { id: string; planos: PlanoResumo[]; estado: EstadoDaCobranca; aoAlterar: (novo: EstadoDaCobranca) => void }

/** Plano, tipo do valor e o valor do mês de um módulo: nas opções do cliente e no cadastro de cliente novo. */
export default function CamposDeCobranca({ id, planos, estado, aoAlterar }: Props) {
  const { plano, tipo, desconto, valor } = estado
  const mudar = (parte: Partial<EstadoDaCobranca>) => aoAlterar({ ...estado, ...parte })
  const total = valorMensal(cobrancaDoEstado(estado), new Map(planos.map((p) => [p.id, p])))
  const pendencia = pendenciaDaCobranca(estado)

  return (
    <>
      <div className={proprios.campo}>
        <label htmlFor={`${id}-plano`}>Plano</label>
        <SeletorPersonalizado id={`${id}-plano`} rotulo="Plano" valor={plano} aoAlterar={(novo) => mudar({ plano: novo })}
          opcoes={[{ valor: '', rotulo: 'Sem plano' }, ...planos.map((p) => ({ valor: String(p.id), rotulo: `${p.nome} · ${formatarPreco(p.precoCentavos)}` }))]} />
      </div>
      <div className={proprios.campo}>
        <label htmlFor={`${id}-tipo`}>Tipo do valor</label>
        <SeletorPersonalizado id={`${id}-tipo`} rotulo="Tipo do valor" valor={tipo} aoAlterar={(novo) => mudar({ tipo: novo as TipoDeValor })}
          opcoes={tiposDeValor.map(({ value, label }) => ({ valor: value, rotulo: label }))} />
      </div>
      {tipo === 'desconto' && (
        <div className={proprios.campo}>
          <label htmlFor={`${id}-desconto`}>Desconto (%)</label>
          <input id={`${id}-desconto`} className={styles.endereco} inputMode="numeric" required value={desconto}
            aria-invalid={Boolean(desconto) && Boolean(pendencia)} onChange={(e) => mudar({ desconto: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
        </div>
      )}
      {tipo === 'personalizado' && (
        <div className={proprios.campo}>
          <label htmlFor={`${id}-valor`}>Valor por mês</label>
          <input id={`${id}-valor`} className={styles.endereco} inputMode="numeric" required autoComplete="off" placeholder={formatarPreco(0)}
            value={valor === null ? '' : formatarPreco(valor)}
            onChange={(e) => {
              const digitos = e.target.value.replace(/\D/g, '')
              const centavos = centavosDosDigitos(digitos)
              if (digitos && centavos === null) return
              mudar({ valor: digitos ? centavos : null })
            }}
            onPaste={(e) => { e.preventDefault(); const centavos = centavosDoPrecoColado(e.clipboardData.getData('text')); if (centavos !== null) mudar({ valor: centavos }) }} />
        </div>
      )}
      <p className={proprios.total} aria-live="polite">
        {pendencia ?? (tipo === 'cortesia' ? 'Sem cobrança: não entra na receita.' : <>O cliente paga <strong>{formatarPreco(total ?? 0)}/mês</strong></>)}
      </p>
    </>
  )
}
