import { expect, type Page } from '@playwright/test'
import nextEnv from '@next/env'

nextEnv.loadEnvConfig(process.cwd(), true)

/** Contas criadas por `npm run seed:demo`, todas com a senha de ESTOQUE_DEMO_PASSWORD. */
export const contas = { dev: 'dev@dev.com', norte: 'admin.norte@estoque.test', sul: 'admin.sul@estoque.test' } as const

export function senhaDaDemo() {
  const senha = process.env.ESTOQUE_DEMO_PASSWORD
  if (!senha || senha.length < 8) throw new Error('Defina ESTOQUE_DEMO_PASSWORD (a mesma usada no seed) para rodar os e2e.')
  return senha
}

export async function entrar(page: Page, email: string) {
  await page.goto('/admin/login')
  await page.locator('input[name="email"]').fill(email)
  await page.locator('input[name="password"]').fill(senhaDaDemo())
  await page.locator('form.login__form button[type="submit"]').click()
  await expect(page).not.toHaveURL(/\/admin\/login/)
}
