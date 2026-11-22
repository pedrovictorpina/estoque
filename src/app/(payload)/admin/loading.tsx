import Esqueleto from '@/ui/Esqueleto'

export default function CarregandoPainel() {
  return <main style={{ padding: 'max(24px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))', maxWidth: 1200, marginInline: 'auto' }}><Esqueleto tipo="pagina" mensagem="Carregando painel…" /></main>
}
