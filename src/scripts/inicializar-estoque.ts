import nextEnv from '@next/env'

async function executar() {
  nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production')
  process.env.DISABLE_PAYLOAD_HMR = 'true'
  const { getPayload } = await import('payload')
  const { default: config } = await import('../payload.config')
  const { inicializarEstoque } = await import('../estoque/movimentacoes')
  const payload = await getPayload({ config })
  try {
    return await inicializarEstoque(payload)
  } finally {
    await payload.destroy()
  }
}

// shortcut: o adaptador mantém uma conexão aberta após destroy(), remova quando ele encerrar o pool.
executar().then(
  ({ aberturas }) => process.stdout.write(`Saldos iniciais registrados: ${aberturas}.\n`, () => process.exit(0)),
  (error: unknown) => process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao iniciar o estoque.'}\n`, () => process.exit(1)),
)
