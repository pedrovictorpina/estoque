import type { TipoDeEsqueleto } from '../../ui/Esqueleto'

const porAba: Record<string, TipoDeEsqueleto> = { assistente: 'conversa', planilha: 'planilha', ajustes: 'ajustes' }

/** Formato do skeleton de cada aba do app financeiro (a aba vem de ?aba=). */
export const esqueletoDaAba = (aba: string | null): TipoDeEsqueleto => (aba && porAba[aba]) || 'app'
