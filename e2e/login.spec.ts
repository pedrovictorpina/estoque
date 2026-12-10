import { expect, test } from '@playwright/test'

import { contas, entrar } from './apoio'

test('o Dev entra e vê o Início', async ({ page }) => {
  await entrar(page, contas.dev)
  await expect(page).toHaveURL(/\/admin\/?$/)
  await expect(page.locator('#inicio-titulo')).toHaveText(/Bom dia|Boa tarde|Boa noite/)
})
