import { expect, test } from '@playwright/test'

import { contas, entrar } from './apoio'

test('o Admin registra uma entrada no painel de estoque e o saldo muda', async ({ page }) => {
  await entrar(page, contas.norte)
  // O id da loja vem da própria REST, com a sessão do Admin.
  const resposta = await page.request.get('/api/tenants?where[slug][equals]=atelie-norte&depth=0')
  expect(resposta.ok()).toBe(true)
  const { docs: [loja] } = await resposta.json() as { docs: { id: number }[] }
  expect(loja).toBeTruthy()

  await page.goto(`/admin/estoque?loja=${loja.id}`)
  await expect(page.getByRole('heading', { name: 'Painel de estoque' })).toBeVisible()
  const cartao = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Xícara Aurora' }) })
  const saldo = cartao.locator('strong').first()
  const antes = Number((await saldo.innerText()).replace(/\D/g, ''))

  await cartao.getByRole('button', { name: 'Entrada' }).click()
  await cartao.getByLabel('Quantidade').fill('3')
  await cartao.getByLabel('Motivo').fill('Entrada pelo teste e2e')
  await cartao.getByRole('button', { name: 'Confirmar movimentação' }).click()

  await expect(cartao.getByRole('status')).toHaveText('Movimentação registrada.')
  await expect(saldo).toHaveText(`${antes + 3} un.`)
  await expect(page.getByRole('list').filter({ hasText: 'Entrada · +3 un.' }).first()).toBeVisible()
})
