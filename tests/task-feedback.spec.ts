import { expect, test } from '@playwright/test'

const task = { id: 'task-1', publicId: '123456', projectId: 'project-1', title: 'Key visual principal', team: 'Design team', status: 'Em revisão', delivery: 'Aguardando aprovação', deadlineDays: 2, orderIndex: 0, briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] }, projectName: 'Campanha Q1', reviewDesignId: 1 }
const design = { id: 1, projectId: 'project-1', taskId: 'task-1', name: 'Key visual principal.png', version: 'v3', color: '#d7ff70', approved: false, contentType: 'image/png', fileUrl: '/assets/figma/designs_imgImage8.png' }
const copy = { id: 2, projectId: 'project-1', taskId: null, name: 'Legenda do lançamento', version: 'v1', color: '#f7f4ed', approved: false, contentType: 'text/plain', fileUrl: null, textContent: 'Chegou a hora de transformar ideias em resultados. Conheça nossa nova campanha.' }
const pdf = { id: 3, projectId: 'project-1', taskId: null, name: 'Apresentação final.pdf', version: 'v1', color: '#fbefed', approved: false, contentType: 'application/pdf', fileUrl: '/test-apresentacao.pdf' }
const project = { id: 'project-1', name: 'Campanha Q1', service: 'Estático', status: 'Em revisão', deadline: 'A definir', progress: 80, tasks: 1, unread: 0, accent: '#bde8e1', team: [], description: 'Campanha', tasksList: [task] }

test('cliente avalia a entrega ao aprovar uma tarefa', async ({ page }) => {
  let approvalBody: Record<string, unknown> | null = null
  let commentBody: Record<string, unknown> | null = null

  await page.route('http://localhost:4000/api/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/dashboard/client')) return route.fulfill({ json: { tasks: [task], metrics: { queueCount: 1, pendingReviewCount: 1, averageRating: 4.8, ratingCount: 5 } } })
    if (path.endsWith('/auth/me')) return route.fulfill({ json: { user: { id: 'user-1', name: 'Levy', email: 'levy@allyo.space' }, workspace: { id: 'workspace-1', name: 'Allyo' } } })
    if (path.endsWith('/members')) return route.fulfill({ json: [] })
    if (path.endsWith('/account/overview')) return route.fulfill({ json: { workspace: { id: 'workspace-1', name: 'Allyo', plan: 'Demo', creditsAvailable: 10, creditAllowance: 10, creditBank: 0, creditsUsed: 0, boosters: 0, cycleStart: null, cycleEnd: null, contractStart: null, contractEnd: null }, members: [], brands: [], teams: [], contracts: [], creditTransactions: [], creditPackages: [] } })
    if (path.endsWith('/projects/project-1/messages') || path.endsWith('/projects/project-1/files')) return route.fulfill({ json: [] })
    if (path.endsWith('/projects/project-1/designs')) return route.fulfill({ json: [design, copy, pdf] })
    if (path.endsWith('/designs/1/review')) return route.fulfill({ json: { ...design, comments: [
      { id: 11, author: 'Levy', text: 'Aumentar o contraste.', time: 'Agora', resolved: false, version: 3, point: { x: 24, y: 34 } },
      { id: 12, author: 'Levy', text: 'Comentário geral.', time: 'Agora', resolved: false, version: 3 },
      { id: 13, author: 'Levy', text: 'Rever alinhamento.', time: 'Agora', resolved: false, version: 3, point: { x: 72, y: 60 } },
    ], annotations: [] } })
    if (path.endsWith('/designs/2/review')) return route.fulfill({ json: { ...copy, comments: [], annotations: [] } })
    if (path.endsWith('/designs/3/review')) return route.fulfill({ json: { ...pdf, comments: [], annotations: [] } })
    if (path.endsWith('/designs/2/comments') && request.method() === 'POST') {
      commentBody = request.postDataJSON()
      return route.fulfill({ status: 201, json: { id: 20, author: 'Levy', text: 'Ajustar o CTA final.', time: 'Agora', resolved: false, version: 1 } })
    }
    if (path.endsWith('/projects/project-1')) return route.fulfill({ json: { ...project, briefing: null, designs: [design, copy, pdf] } })
    if (path.endsWith('/projects')) return route.fulfill({ json: [project] })
    if (path.endsWith('/designs/1/approval')) {
      approvalBody = request.postDataJSON()
      return route.fulfill({ json: { success: true, id: 1, approved: true, taskId: 'task-1', feedback: { rating: 5, comment: 'Entrega excelente.' } } })
    }
    return route.fulfill({ json: {} })
  })

  // The local fixture contains two blank pages. PDF.js can render it without a remote dependency.
  await page.route('**/test-apresentacao.pdf', (route) => route.fulfill({
    contentType: 'application/pdf',
    body: [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >> endobj',
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 420 560] >> endobj',
      '4 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 560 420] >> endobj',
      'trailer << /Root 1 0 R >>',
      '%%EOF',
    ].join('\n'),
  }))

  await page.addInitScript(() => localStorage.setItem('allyo-auth-token', 'feedback-test-token'))
  await page.goto('/')

  await expect(page.getByText('Key visual principal')).toBeVisible()
  await expect(page.locator('.home-rating-summary')).toContainText('4,8')
  await page.getByText('Key visual principal').click()
  await expect(page).toHaveURL(/\/projetos\/project-1\/entregas/)
  await page.screenshot({ path: '/private/tmp/allyo-deliveries-gallery.png', fullPage: true })

  await page.getByRole('button', { name: 'Revisar Legenda do lançamento' }).click()
  await expect(page.getByLabel('Copy em revisão').getByText(/Chegou a hora de transformar ideias/)).toBeVisible()
  await page.getByRole('button', { name: 'Comentar entrega' }).click()
  await page.getByLabel('Novo comentário').fill('Ajustar o CTA final.')
  await page.getByRole('button', { name: 'Enviar comentário' }).click()
  await expect.poll(() => commentBody).toEqual({ text: 'Ajustar o CTA final.', version: 1, page: 1 })
  await expect(page.getByText('Ajustar o CTA final.')).toBeVisible()
  await page.waitForTimeout(250)
  await page.screenshot({ path: '/private/tmp/allyo-copy-review.png' })
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Revisão de entrega' })).toBeHidden()

  await page.getByRole('button', { name: 'Revisar Apresentação final.pdf' }).click()
  await expect(page.getByRole('region', { name: 'Revisão de entrega' })).toBeVisible()
  await expect(page.locator('canvas[aria-label="PDF Apresentação final.pdf"]')).toBeVisible()
  await page.getByRole('button', { name: 'Alternar miniaturas' }).click()
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(page.getByRole('group', { name: 'Navegação do PDF' })).toHaveText(/2 \/ 2/)
  await page.waitForTimeout(250)
  await page.screenshot({ path: '/private/tmp/allyo-pdf-review.png' })
  await page.getByRole('button', { name: 'Fechar revisão' }).click()

  await page.getByRole('button', { name: 'Revisar Key visual principal.png' }).click()
  await expect(page.getByRole('button', { name: 'Arquivo anterior' })).toBeDisabled()
  await page.getByRole('button', { name: 'Próximo arquivo' }).click()
  await expect(page.getByLabel('Copy em revisão')).toBeVisible()
  await page.getByRole('button', { name: 'Arquivo anterior' }).click()
  await expect(page.getByRole('toolbar', { name: 'Ferramentas de anotação' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Comentário 1: Aumentar o contraste/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Comentário 2: Rever alinhamento/ })).toBeVisible()
  await page.screenshot({ path: '/private/tmp/allyo-visualizador-entrega.png', animations: 'disabled' })
  await page.getByRole('button', { name: 'Opções do arquivo' }).click()
  await expect(page.getByRole('link', { name: 'Baixar PNG' })).toBeVisible()
  await page.screenshot({ path: '/private/tmp/allyo-menu-arquivo.png', animations: 'disabled' })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Comentário 2: Rever alinhamento/ }).click()
  await expect(page.locator('#review-comment-13')).toHaveClass(/is-selected/)
  await page.waitForTimeout(250)
  await page.screenshot({ path: '/private/tmp/allyo-numbered-markers.png' })
  await page.getByRole('button', { name: 'Marcar como aprovado' }).click()
  await page.getByRole('button', { name: '5 estrelas' }).click()
  await page.getByPlaceholder(/Conte o que mais gostou/).fill('Entrega excelente.')
  await page.getByRole('button', { name: 'Aprovar e enviar avaliação' }).click()

  await expect.poll(() => approvalBody).toEqual({ approved: true, rating: 5, comment: 'Entrega excelente.' })
  await expect(page.getByText('Aprovado', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aprovado', exact: true })).toBeDisabled()
  await expect(page.locator('.file-review-review-closed')).toContainText('Projeto concluído · revisão encerrada')
  await expect(page.getByLabel('Novo comentário')).toHaveCount(0)
  await page.screenshot({ path: '/private/tmp/allyo-completed-project-review.png' })
  await page.getByRole('button', { name: 'Fechar revisão' }).click()
  await expect(page).toHaveURL((url) => url.pathname.endsWith('/entregas') && url.searchParams.get('task') === task.id && !url.searchParams.has('file'))
  await expect(page.getByRole('complementary', { name: 'Propriedades do projeto' }).getByText('Concluído', { exact: true })).toBeVisible()
})
