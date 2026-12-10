// npm run dev:prod — o projeto local contra o banco e o bucket do Neon (.env.neon), sem mexer no .env.
// As variáveis do .env.neon entram primeiro; o Next carrega o .env depois sem sobrescrevê-las.
import { spawn } from 'node:child_process'

try {
  process.loadEnvFile('.env.neon')
} catch {
  console.error('Falta o .env.neon. Gere com: neon env pull --file .env.neon')
  process.exit(1)
}
console.warn('Atenção: banco de PRODUÇÃO (Neon). O que você alterar aqui vale para os clientes.')

const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', '3018'], { stdio: 'inherit' })
next.on('exit', (code) => process.exit(code ?? 0))
