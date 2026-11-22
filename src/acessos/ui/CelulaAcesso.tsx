import type { DefaultServerCellComponentProps } from 'payload'

import { estadoDoAcesso, situacaoDoAcesso } from '../datas'
import styles from './acessos.module.css'
import { formatarData, textosSituacao } from './textos'

export default function CelulaAcesso({ rowData }: DefaultServerCellComponentProps) {
  if (rowData.role === 'dev') return '—'

  const estado = estadoDoAcesso(rowData)
  const situacao = situacaoDoAcesso(estado)

  return (
    <div className={styles.celula}>
      <span className={styles.situacao} data-situacao={situacao}>
        {situacao === 'vencendo' ? 'Vencendo' : textosSituacao[situacao]}
      </span>
      {estado.acessoLimitado && estado.acessoAte && (
        <time dateTime={estado.acessoAte}>{formatarData(estado.acessoAte)}</time>
      )}
    </div>
  )
}
