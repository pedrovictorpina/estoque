import styles from './versao-do-sistema.module.css'

/** Rodapé discreto com o número da versão ("Estoque · versão 0.2.0"), em todas as telas do painel e da vitrine. */
export default function VersaoDoSistema({ nome }: { nome: string }) {
  return <p className={`${styles.versao} versao-do-sistema`}>{nome} · versão {process.env.NEXT_PUBLIC_VERSAO_DO_SISTEMA}</p>
}
