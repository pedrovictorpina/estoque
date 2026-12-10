import { expect, test } from '@playwright/test'

test('a vitrine pública de uma loja publicada mostra os produtos', async ({ page }) => {
  await page.goto('/loja/atelie-norte')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible()
  const grade = page.locator('.vitrine__grade')
  await expect(grade.getByRole('heading', { name: 'Xícara Aurora' })).toBeVisible()
  await expect(grade.getByRole('heading', { name: 'Vaso Brisa' })).toBeVisible()
  // Produtos de outra loja não aparecem.
  await expect(grade.getByRole('heading', { name: 'Manta Horizonte' })).toHaveCount(0)
  await expect(page.getByText(/\d+ produtos? encontrados?/)).toBeVisible()
})
