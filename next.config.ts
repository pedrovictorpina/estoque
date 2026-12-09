import { withPayload } from '@payloadcms/next/withPayload'

// O indicador do Next (só em desenvolvimento) fica no alto para não cobrir o menu do rodapé e o Sair do menu lateral.
export default withPayload({ agentRules: false, reactStrictMode: true, devIndicators: { position: 'top-right' } })
