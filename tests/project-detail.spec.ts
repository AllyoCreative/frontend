import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { CatalogProduct } from '../src/services/api'

test('página do projeto usa dados reais, preserva favoritos e organiza recursos em tela estreita', async ({ page }) => {
  const project = {
    id: 'project-detail', name: 'Campanha de teste', service: 'Design', status: 'Em andamento',
    deadline: '2026-12-20', progress: 40, tasks: 0, unread: 0, accent: '#d7ff70', team: [],
    description: 'Descrição do projeto de teste.', createdAt: '2026-12-14T12:00:00Z', requestedBy: 'Marina',
    briefing: { catalogCode: 'design', overview: 'Briefing de teste', objective: 'Criar design', creditsEstimated: 2, estimatedHours: 8, deliverables: ['Arte'], formats: ['SVG'], creativeDirection: [] },
    tasksList: [],
  }
  const image = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/%3E'
  const designs = [
    { id: 51, name: 'Arte.svg', contentType: 'image/svg+xml', fileUrl: image, version: 'v1', approved: false },
    { id: 52, name: 'Arte IA.svg', contentType: 'image/svg+xml', fileUrl: image, version: 'v2', approved: false, aiGenerated: true },
  ]
  const member = { id: 'm1', name: 'Carlos', email: 'carlos@example.test' }
  let favorite = false
  let favoriteRequests = 0
  let links: { id: string; name: string; fileUrl: string; category: string }[] = []
  let message: { text: string; deliveryId?: number } | undefined
  let folderResource: Record<string, unknown> | undefined

  await page.route('http://localhost:4000/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: { id: 'u1', name: 'Pessoa logada' }, workspace: { id: 'w1', name: 'Allyo' } } })
    if (path.endsWith('/account/overview')) return route.fulfill({ json: { workspace: { id: 'w1', name: 'Allyo', plan: 'Demo', creditsAvailable: 10, creditAllowance: 10, creditBank: 0, creditsUsed: 0, boosters: 0 }, brands: [], members: [member], teams: [], contracts: [], creditTransactions: [], creditPackages: [] } })
    if (path.endsWith('/catalog')) {
      const product: CatalogProduct = {
        code: 'design', name: 'Design', description: 'Arte visual', category: 'Redes Sociais', subcategory: null,
        specialistRole: 'Design', slaHours: 24, deliveryQuantity: null, version: 1,
        billing: { label: null, ruleKey: null, unit: 'arte', step: 1, includedGroups: 1, includedQuantity: 1, countablePieces: false, maxQuantity: null, unitNote: null, wordsPerUnit: null, characterCredits: null },
        credits: { original: 2, additional: null, resize: null, variation: null, additionalAllowed: false, resizeAllowed: false, variationAllowed: false },
        formats: { editable: ['Figma'], final: ['SVG'], available: ['Post'], sizesAndRatios: ['1080x1080'], channels: ['Instagram'] },
        addons: [], relatedOptions: [],
      }
      return route.fulfill({ json: { products: [product] } })
    }
    if (path.endsWith('/brand-kit')) return route.fulfill({ json: [{ id: 'brand-folder', name: 'Ilustrações', resources: [] }] })
    if (path.endsWith('/storage/presigned-url')) return route.fulfill({ json: { uploadUrl: '/api/storage/local-upload', fileKey: 'workspaces/w1/brand-kit/arte.svg' } })
    if (path.endsWith('/storage/confirm')) return route.fulfill({ json: { fileKey: 'workspaces/w1/brand-kit/arte.svg' } })
    if (path.endsWith('/brand-kit/resources')) {
      folderResource = route.request().postDataJSON()
      return route.fulfill({ status: 201, json: { id: 'brand-resource', ...folderResource } })
    }
    if (path.endsWith('/members')) return route.fulfill({ json: [member] })
    if (path.endsWith('/projects')) return route.fulfill({ json: [{ ...project, favorite }] })
    if (path.endsWith('/projects/project-detail')) return route.fulfill({ json: { ...project, favorite } })
    if (path.endsWith('/designs')) return route.fulfill({ json: designs })
    if (path.endsWith('/files')) return route.fulfill({ json: links })
    if (path.endsWith('/favorite')) {
      favoriteRequests++
      favorite = !favorite
      return route.fulfill({ json: { id: project.id, favorite } })
    }
    if (path.endsWith('/resource-links')) {
      const data = route.request().postDataJSON()
      const saved = { id: 'resource-1', name: data.name, fileUrl: data.url, category: 'link' }
      links = [...links, saved]
      return route.fulfill({ status: 201, json: saved })
    }
    if (path.endsWith('/messages')) {
      if (route.request().method() === 'POST') {
        message = route.request().postDataJSON()
        return route.fulfill({ status: 201, json: { id: 200, ...message } })
      }
      return route.fulfill({ json: [] })
    }
    return route.fulfill({ json: {} })
  })

  await page.addInitScript(() => localStorage.setItem('allyo-auth-token', 'project-detail-test-token'))
  await page.goto('/projetos/project-detail')
  await expect(page.getByRole('region', { name: 'Histórico do projeto' })).toBeVisible()
  await expect(page.getByText('Solicitado por Marina')).toBeVisible()
  const properties = page.getByRole('complementary', { name: 'Propriedades do projeto' })
  const status = properties.getByRole('listitem').filter({ hasText: 'Em andamento' })
  await expect(status).toBeVisible()
  await expect(status.locator('.project-in-progress-icon')).toBeVisible()
  await expect(status.locator('.allyo-status-tag')).toHaveCount(0)
  await page.screenshot({ path: '/private/tmp/allyo-projeto-plano.png', animations: 'disabled' })
  await page.getByRole('button', { name: 'Salvar projeto nos favoritos' }).click()
  await expect.poll(() => favoriteRequests).toBe(1)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Remover projeto dos favoritos' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('Ações do projeto').click()
  const duplicate = page.getByRole('button', { name: 'Duplicar briefing' })
  await expect(duplicate.first()).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Copiar link', exact: true })).toBeHidden()

  await page.getByRole('button', { name: 'Convidar', exact: true }).click()
  const invite = page.getByRole('dialog', { name: 'Convidar colaboradores' })
  await invite.getByRole('searchbox').fill('Carlos')
  await invite.getByRole('checkbox', { name: /Carlos/ }).check()
  await expect(invite.getByRole('link', { name: 'Abrir e-mail' })).toHaveAttribute('href', /mailto:\?bcc=carlos%40example.test/)
  await invite.getByRole('button', { name: 'Agora não' }).click()

  await page.setViewportSize({ width: 440, height: 840 })
  await expect(page.getByRole('complementary', { name: 'Propriedades do projeto' })).toBeHidden()
  await page.getByRole('button', { name: 'Mostrar propriedades' }).click()
  const drawer = page.getByRole('dialog', { name: 'Detalhes do projeto' })
  await drawer.getByLabel('Adicionar recurso').click()
  await drawer.getByRole('button', { name: 'Adicionar link' }).click()
  const link = page.getByRole('dialog', { name: 'Adicionar link' })
  await expect(link.getByRole('button', { name: 'Adicionar link' })).toBeDisabled()
  await link.getByLabel('Nome').fill('Referência da campanha')
  await link.getByLabel('URL').fill('https://example.test/reference')
  await link.getByRole('button', { name: 'Adicionar link' }).click()
  await expect(drawer.getByRole('link', { name: 'Referência da campanha' })).toHaveAttribute('href', 'https://example.test/reference')
  await page.screenshot({ path: '/private/tmp/allyo-projeto-detalhes-celular.png', animations: 'disabled' })
  const downloadPromise = page.waitForEvent('download')
  await drawer.getByRole('button', { name: 'Baixar todos os recursos' }).click()
  const download = await downloadPromise
  const zip = await readFile((await download.path())!)
  expect(zip.readUInt32LE(0)).toBe(0x04034b50)
  expect(zip.includes(Buffer.from('https://example.test/reference'))).toBe(true)
  await drawer.getByRole('button', { name: 'Fechar', exact: true }).click()

  await page.getByRole('link', { name: /^Designs/ }).click()
  await expect(page.locator('.ss-design-card .ss-rail-ai-chip')).toHaveCount(1)
  await page.getByLabel('Ações de Arte.svg', { exact: true }).click()
  await page.getByRole('button', { name: 'Adicionar a uma pasta' }).click()
  const folder = page.getByRole('dialog', { name: 'Adicionar a uma pasta' })
  await folder.getByLabel('Pasta do Brand Kit').selectOption('brand-folder')
  await folder.getByRole('button', { name: 'Adicionar arquivo' }).click()
  await expect.poll(() => folderResource).toMatchObject({ folderId: 'brand-folder', name: 'Arte.svg', fileKey: 'workspaces/w1/brand-kit/arte.svg' })
  await expect(folder).toBeHidden()
  await page.getByLabel('Ações de Arte.svg', { exact: true }).click()
  await page.getByRole('button', { name: 'Conversar sobre esta entrega' }).click()
  await expect(page.getByText('Conversa sobre')).toBeVisible()
  await page.getByRole('textbox', { name: 'Digite sua resposta' }).fill('Vamos revisar esta arte.')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect.poll(() => message).toEqual({ text: 'Vamos revisar esta arte.', deliveryId: 51 })

  await page.getByLabel('Ações do projeto').click()
  await page.getByRole('button', { name: 'Duplicar briefing' }).click()
  await expect(page).toHaveURL(/\/novo-projeto$/)
  await expect(page.getByRole('textbox', { name: /Nome do novo projeto/ })).toHaveValue('Campanha de teste – cópia')
  await expect(page.getByRole('textbox', { name: /O que você quer criar/ })).toHaveValue('Briefing de teste')
})
