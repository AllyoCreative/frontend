import { expect, test } from '@playwright/test'

const extensionlessImageUrl = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"%3E%3Crect width="1080" height="1080" fill="%23d7ff70"/%3E%3C/svg%3E'

const task = {
  id: 'task-carousel',
  publicId: '234567',
  projectId: 'project-carousel',
  title: 'Carrossel de lançamento',
  team: 'Design team',
  status: 'Em revisão',
  delivery: 'Aguardando aprovação',
  deadlineDays: 2,
  orderIndex: 0,
  briefing: {
    inheritedFromProject: true,
    deliverables: ['Carrossel'],
    formats: ['PNG'],
    creativeDirection: [],
    deliverySchema: {
      version: 1,
      taskType: 'carousel',
      structure: 'cards',
      itemLabel: 'card',
      items: [1, 2, 3].map((position) => ({ id: `card-${position}`, position, label: `Card ${position}`, title: '', copy: '', instructions: '', cta: '' })),
    },
  },
}

const uploadedCards = [1, 2, 3].map((id) => ({
  id,
  projectId: 'project-carousel',
  taskId: task.id,
  name: `Card ${String(id).padStart(2, '0')}`,
  version: 'v1',
  color: '#d7ff70',
  approved: false,
  contentType: 'application/octet-stream',
  fileKey: `workspaces/workspace-1/designs/card-${id}`,
  fileUrl: extensionlessImageUrl,
}))

const designs = [{
  id: 0,
  projectId: 'project-carousel',
  taskId: task.id,
  name: 'Teste Entrega V1',
  version: 'v1',
  color: '#d7ff70',
  approved: false,
  contentType: 'application/octet-stream',
  fileKey: 'workspaces/workspace-1/designs/delivery-shell',
  fileUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"%3E%3Crect width="1080" height="1080" fill="%23ff917b"/%3E%3C/svg%3E',
}, ...uploadedCards]

const project = {
  id: 'project-carousel',
  name: 'Campanha de lançamento',
  service: 'Carrossel',
  status: 'Em revisão',
  deadline: 'A definir',
  progress: 80,
  tasks: 1,
  unread: 0,
  accent: '#bde8e1',
  team: [],
  description: 'Campanha',
  tasksList: [task],
}

test('revisão de carrossel permite navegar e enviar marcações a partir dos arquivos', async ({ page }) => {
  let approvalBody: Record<string, unknown> | null = null
  let commentBody: Record<string, unknown> | null = null

  await page.route('http://localhost:4000/api/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: { id: 'user-1', name: 'Cliente', email: 'cliente@allyo.space' }, workspace: { id: 'workspace-1', name: 'Allyo' } } })
    if (path.endsWith('/dashboard/client')) return route.fulfill({ json: { tasks: [task], metrics: { queueCount: 1, pendingReviewCount: 1, averageRating: null, ratingCount: 0 } } })
    if (path.endsWith('/members')) return route.fulfill({ json: [] })
    if (path.endsWith('/account/overview')) return route.fulfill({ json: { workspace: { id: 'workspace-1', name: 'Allyo', plan: 'Demo', creditsAvailable: 10, creditAllowance: 10, creditBank: 0, creditsUsed: 0, boosters: 0 }, members: [], brands: [], teams: [], contracts: [], creditTransactions: [], creditPackages: [] } })
    if (path.endsWith('/library')) return route.fulfill({ json: {
      items: uploadedCards.map((design) => ({
        id: `design:${design.id}`,
        type: 'designs',
        title: design.name,
        subtitle: project.name,
        status: 'Em revisão',
        projectId: project.id,
        fileUrl: design.fileUrl,
        contentType: 'image/svg+xml',
        favorite: false,
      })),
      counts: { designs: uploadedCards.length },
    } })
    if (path.endsWith('/projects/project-carousel/messages') || path.endsWith('/projects/project-carousel/files')) return route.fulfill({ json: [] })
    if (path.endsWith('/projects/project-carousel/designs')) return route.fulfill({ json: designs })
    if (/\/designs\/\d+\/review$/.test(path)) {
      const design = designs.find((item) => path.includes(`/designs/${item.id}/`))!
      return route.fulfill({ json: { ...design, comments: [], annotations: [] } })
    }
    if (path.endsWith('/designs/2/comments') && request.method() === 'POST') {
      commentBody = request.postDataJSON()
      const body = request.postDataJSON()
      return route.fulfill({ json: {
        id: 8,
        author: 'Cliente',
        text: body.text,
        time: 'Agora',
        resolved: false,
        version: 1,
        page: 1,
        annotationId: 42,
        annotations: [{ ...body.annotations[0].payload, type: 'rectangle', color: '#2575c5', width: 8, version: 1, id: 42 }],
      } })
    }
    if (/\/designs\/\d+\/approval$/.test(path)) {
      approvalBody = request.postDataJSON()
      return route.fulfill({ json: { success: true, id: 2, approved: true, approvedDesignIds: [1, 2, 3], taskId: task.id } })
    }
    if (path.endsWith('/projects/project-carousel')) return route.fulfill({ json: { ...project, briefing: null, designs } })
    if (path.endsWith('/projects')) return route.fulfill({ json: [project] })
    return route.fulfill({ json: {} })
  })

  await page.addInitScript(() => {
    localStorage.setItem('allyo-auth-token', 'carousel-test-token')
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (value: string) => sessionStorage.setItem('review-test-link', value) },
    })
  })
  await page.goto('/projetos/project-carousel/arquivos')

  await page.getByRole('button', { name: 'Revisar Card 01' }).click()

  await expect(page).toHaveURL(/file=1$/)
  const reviewInWorkspace = page.getByRole('main').getByRole('region', { name: 'Revisão de entrega' })
  await expect(reviewInWorkspace).toBeVisible()
  const workspaceNav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(workspaceNav.getByRole('link', { name: 'Projetos' })).toBeVisible()
  await workspaceNav.getByRole('button', { name: 'Mais', exact: true }).click()
  await expect(workspaceNav.getByRole('button', { name: 'Mais', exact: true })).toHaveAttribute('aria-expanded', 'true')

  await expect(page.getByRole('group', { name: 'Navegação do carrossel' })).toContainText('Card 1')
  await expect(page.locator('.file-review-art[title="Card 01"] img')).toBeVisible()
  await expect(reviewInWorkspace.getByRole('button', { name: 'Arquivo anterior' })).toBeDisabled()
  await reviewInWorkspace.getByRole('button', { name: 'Próximo arquivo' }).click()
  await expect(page.getByRole('group', { name: 'Navegação do carrossel' })).toContainText('Card 2')
  await expect(page).toHaveURL(/file=2$/)
  await page.reload()
  await expect(page.locator('.file-review-art[title="Card 02"] img')).toBeVisible()
  await reviewInWorkspace.getByRole('button', { name: 'Próximo arquivo' }).click()
  await expect(page).toHaveURL(/file=3$/)
  await expect(reviewInWorkspace.getByRole('button', { name: 'Próximo arquivo' })).toBeDisabled()
  await reviewInWorkspace.getByRole('button', { name: 'Arquivo anterior' }).click()
  await expect(page).toHaveURL(/file=2$/)

  const review = page.getByRole('region', { name: 'Revisão de entrega' })
  await expect(review.getByRole('complementary', { name: 'Comentários da entrega' })).toBeHidden()
  await review.getByRole('button', { name: 'Alternar miniaturas' }).click()
  await expect(review.getByRole('complementary', { name: 'Miniaturas da coleção' }).getByRole('button', { name: 'Card 2' })).toHaveAttribute('aria-current', 'true')
  await review.getByRole('button', { name: 'Alternar miniaturas' }).click()

  const fitButton = review.getByRole('button', { name: /Ajustar à tela/ })
  const fittedZoom = Number((await fitButton.innerText()).replace('%', ''))
  await review.getByRole('button', { name: 'Aumentar zoom' }).click()
  await expect.poll(async () => Number((await fitButton.innerText()).replace('%', ''))).toBeGreaterThan(fittedZoom)
  await fitButton.click()
  await expect(fitButton).toHaveText(`${fittedZoom}%`)

  const art = review.locator('.file-review-art')
  await review.getByRole('button', { name: 'Comentário pontual' }).click()
  await art.click({ position: { x: 50, y: 50 } })
  await expect(review.getByLabel('Comentário neste ponto')).toBeFocused()
  await review.getByRole('button', { name: 'Cancelar comentário' }).click()

  await review.getByRole('button', { name: 'Ferramentas de marcação' }).click()
  await review.getByRole('button', { name: 'Cor da anotação' }).click()
  await review.getByRole('button', { name: 'Azul' }).click()
  await review.getByRole('button', { name: 'Espessura 4 pixels' }).click()
  await review.getByRole('button', { name: '8 px' }).click()
  await review.getByRole('button', { name: 'Destacar área' }).click()
  const bounds = (await art.boundingBox())!
  await page.mouse.move(bounds.x + 40, bounds.y + 40)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 160, bounds.y + 140, { steps: 4 })
  await page.mouse.up()
  const rectangle = review.locator('.file-review-annotation-layer rect')
  await expect(rectangle).toHaveAttribute('stroke', '#2575c5')
  expect(commentBody).toBeNull()
  await review.getByRole('button', { name: 'Desfazer anotação' }).click()
  await expect(rectangle).toHaveCount(0)
  await review.getByRole('button', { name: 'Refazer anotação' }).click()
  await expect(rectangle).toHaveCount(1)
  await review.getByLabel('Novo comentário').fill('Ajustar esta área.')
  await review.getByRole('button', { name: 'Enviar comentário' }).click()
  await expect.poll(() => commentBody).toMatchObject({
    text: 'Ajustar esta área.',
    annotations: [{ type: 'rectangle', color: '#2575c5', width: 8 }],
  })
  await expect(review.getByText('Ajustar esta área.')).toBeVisible()
  await expect(rectangle).toHaveCount(1)
  await review.getByRole('button', { name: 'Opções do arquivo' }).click()
  await expect(review.getByRole('button', { name: 'Enviar para alteração' })).toBeVisible()
  await expect(review.getByRole('link', { name: 'Baixar SVG' })).toBeVisible()
  await expect(review.getByRole('link', { name: 'Abrir em nova aba' })).toHaveAttribute('target', '_blank')
  await expect(review.getByRole('button', { name: 'Compartilhar' })).toBeVisible()
  await review.getByRole('button', { name: 'Copiar link' }).click()
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('review-test-link'))).toMatch(/file=2$/)
  await review.getByRole('button', { name: 'Opções do arquivo' }).click()
  await review.getByRole('button', { name: 'Adicionar aos favoritos' }).click()
  await review.getByRole('button', { name: 'Opções do arquivo' }).click()
  await expect(review.getByRole('button', { name: 'Remover dos favoritos' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 390, height: 844 })
  await review.getByRole('button', { name: 'Opções do arquivo' }).click()
  await review.getByRole('button', { name: 'Ocultar comentários' }).click()
  await expect(review.getByRole('complementary', { name: 'Comentários da entrega' })).toBeHidden()
  await review.getByRole('button', { name: 'Opções do arquivo' }).click()
  await expect(review.getByRole('button', { name: 'Mostrar comentários' })).toBeVisible()
  await page.keyboard.press('Escape')
  const mobileToolbar = review.getByRole('toolbar', { name: 'Opções de marcação' })
  await expect(mobileToolbar).toBeInViewport({ ratio: 1 })
  await expect(workspaceNav).toBeInViewport()
  await expect(review.getByText('Designs', { exact: true })).toBeInViewport()
  await expect(review.getByText('Mensagens', { exact: true })).toBeInViewport()
  await expect(review.getByRole('group', { name: 'Zoom' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Aprovar carrossel' }).click()
  await page.getByRole('button', { name: '5 estrelas' }).click()
  await page.getByRole('button', { name: 'Aprovar e enviar avaliação' }).click()

  await expect.poll(() => approvalBody).toEqual({ approved: true, rating: 5, scope: 'task' })
  await expect(page.getByText('Aprovado', { exact: true }).first()).toBeVisible()

  await review.getByRole('button', { name: 'Abrir chat do projeto' }).click()
  await expect(page).toHaveURL(/projetos\/project-carousel\/mensagens/)
  await expect(review).toBeHidden()

  await page.goto('/projetos/project-carousel/arquivos?file=1')
  await review.getByRole('button', { name: 'Abrir galeria de designs' }).click()
  await expect(page).toHaveURL(/\/entregas$/)
  await expect(review).toBeHidden()

  await page.getByRole('button', { name: 'Revisar Card 01' }).click()
  await expect(review).toBeVisible()
  await workspaceNav.getByRole('link', { name: 'Projetos' }).click()
  await expect(page).toHaveURL(/\/projetos$/)
  await expect(review).toBeHidden()

  await workspaceNav.getByRole('link', { name: 'Biblioteca' }).click()
  await page.getByRole('button', { name: /Favoritos/ }).click()
  const favorites = page.locator('.tile-open')
  await expect(favorites).toHaveCount(1)
  await favorites.getByText('Card 02').click()
  await expect(page).toHaveURL(/\/entregas\?file=2$/)
  await expect(review).toBeVisible()
})
