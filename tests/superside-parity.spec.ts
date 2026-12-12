import { expect, test } from '@playwright/test'

test.describe('Paridade Superside x Allyo Space', () => {
  test('rail, popovers da Home, teclado e rotas globais sem overflow', async ({ page }) => {
    await page.route('http://localhost:4000/api/**', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      const path = url.pathname

      if (path.endsWith('/auth/me')) {
        return route.fulfill({
          json: {
            user: { id: 'u-1', name: 'Levy Camara', email: 'levy@allyo.space', role: 'CLIENT', avatarInitials: 'LC' },
            workspace: { id: 'ws-1', name: 'Allyo QA', plan: 'Enterprise', credits: 25 },
          },
        })
      }
      if (path.endsWith('/auth/members')) return route.fulfill({ json: [] })
      if (path.endsWith('/account/overview')) {
        return route.fulfill({
          json: {
            workspace: {
              id: 'ws-1',
              name: 'Allyo QA',
              plan: 'Enterprise',
              contractStatus: 'VIGENTE',
              planStatus: 'ATIVO',
              boosterIncluded: true,
              monthlyBoosterUnits: 2,
              simultaneousTaskLimit: 3,
              creditsAvailable: 25,
              creditAllowance: 40,
              creditBank: 10,
              creditsUsed: 15,
              boosters: 2,
              cycleStart: new Date().toISOString(),
              cycleEnd: new Date(Date.now() + 86400000 * 15).toISOString(),
            },
            members: [],
            allyoTeam: [],
            brands: [{ id: 'brand-1', name: 'Marca Principal', description: 'Principal', color: '#004c46', initials: 'MP' }],
            teams: [{ id: 'team-1', name: 'Growth', color: '#cfe8df', creditsUsed: 5, memberIds: [], members: [] }],
            contracts: [],
            creditTransactions: [],
            creditPackages: [],
          },
        })
      }
      if (path === '/api/projects') return route.fulfill({ json: [] })
      if (path.endsWith('/dashboard/client')) {
        return route.fulfill({ json: { tasks: [], metrics: { queueCount: 0, pendingReviewCount: 0, averageRating: null } } })
      }
      if (path === '/api/notifications') {
        return route.fulfill({
          json: {
            items: [{ id: 'n-1', title: 'Entrega aguardando aprovação', body: 'Projeto Campanha Q4', route: '/projetos', read: false, createdAt: new Date().toISOString() }],
            unreadCount: 1,
          },
        })
      }
      if (path === '/api/account/data-sources') return route.fulfill({ json: { connections: [] } })
      if (path === '/api/account/analytics') {
        return route.fulfill({
          json: { creditsAvailable: 25, creditAllowance: 40, creditsUsed: 15, totalDebitRecorded: 15, projectsCount: 2, tasksCount: 4, projectsByStatus: {}, tasksByStatus: {}, teamUsage: [] },
        })
      }
      if (path === '/api/catalog') {
        return route.fulfill({
          json: {
            products: [
              {
                code: 'social-post',
                name: 'Posts e Carrosséis Sociais',
                description: 'Feed e stories',
                category: 'Redes Sociais',
                specialistRole: 'Design',
                slaHours: 48,
                billing: { unit: 'cards', step: 1, includedGroups: 1, includedQuantity: 1, countablePieces: true },
                credits: { original: 2, additionalAllowed: false, resizeAllowed: false, variationAllowed: false },
                formats: { editable: ['Figma'], final: ['PNG'], available: ['Post'], sizesAndRatios: ['1080x1080'] },
                channels: ['Instagram'],
                addons: [],
                relatedOptions: [],
              },
            ],
          },
        })
      }
      if (path === '/api/inbox') {
        return route.fulfill({
          json: {
            items: [
              {
                id: 'thread:t-1',
                sourceType: 'thread',
                projectId: null,
                threadId: 't-1',
                title: 'Atendimento de Conta',
                subtitle: 'Conversa de conta',
                status: 'Ativo',
                pinned: true,
                unreadCount: 0,
                messageCount: 1,
                lastMessageText: 'Olá, como podemos ajudar hoje?',
                lastMessageAuthor: 'Allyo CS',
                lastMessageAt: new Date().toISOString(),
                projectRoute: null,
              },
            ],
            totalUnread: 0,
          },
        })
      }
      if (path === '/api/inbox/threads/t-1/messages') {
        return route.fulfill({
          json: {
            thread: { id: 't-1', title: 'Atendimento de Conta', kind: 'account', pinned: true, unreadCount: 0 },
            messages: [
              { id: 'm-1', threadId: 't-1', authorName: 'Allyo CS', authorRole: 'CS', initials: 'AC', text: 'Olá, como podemos ajudar hoje?', attachments: [], mine: false, createdAt: new Date().toISOString() },
            ],
          },
        })
      }
      if (path === '/api/library') {
        return route.fulfill({
          json: {
            items: [
              { id: 'design:1', type: 'designs', title: 'Carrossel Hero (v1)', subtitle: 'Campanha Q4', status: 'Aprovado', projectId: 'p-1', projectName: 'Campanha Q4', brandId: null, brandName: null, folderName: 'Entregas', contentType: 'image/png', fileUrl: null, thumbnailUrl: null, sizeBytes: null, favorite: true, createdAt: new Date().toISOString() },
            ],
            brands: [],
            projects: [],
            counts: { all: 1, designs: 1, files: 0, brand: 0, reports: 0 },
          },
        })
      }
      if (path === '/api/loops') {
        return route.fulfill({
          json: {
            defaultTimezone: 'America/Sao_Paulo',
            loops: [
              {
                id: 'loop-1',
                name: 'Checkup Semanal de Projetos',
                description: '',
                prompt: 'Resumo de entregas aprovadas e prazos',
                cadence: 'Semanal',
                timezone: 'America/Sao_Paulo',
                status: 'ativo',
                sourceType: 'internal_projects',
                createdAt: new Date().toISOString(),
                runs: [
                  { id: 'r-1', loopId: 'loop-1', idempotencyKey: 'k-1', status: 'executado', summary: 'Relatório gerado com sucesso.', reportPayload: '{}', startedAt: new Date().toISOString(), createdAt: new Date().toISOString() },
                ],
              },
            ],
          },
        })
      }
      if (path === '/api/performance/overview') {
        const showDemo = url.searchParams.get('demo') === 'true'
        return route.fulfill({
          json: {
            period: url.searchParams.get('period') || '30d',
            hasExternalSources: false,
            connectedSources: [],
            internalMetrics: { projectsTotal: 2, projectsActive: 1, tasksTotal: 4, completedTasks: 2, designsTotal: 3, approvedDesigns: 2, approvalRate: 67, creditsSpentInPeriod: 8 },
            byProject: [],
            demoData: showDemo
              ? {
                  isDemo: true,
                  label: 'Dados de exemplo ilustrativos',
                  kpis: [{ label: 'ROAS estimado', value: '3,8x', delta: '+0,4x' }],
                  campaigns: [],
                }
              : null,
          },
        })
      }
      if (path === '/api/inspiration') {
        return route.fulfill({
          json: {
            items: [
              { id: 'fix-1', title: 'Sequência Editorial B2B', brandName: 'Referência Allyo Studio', category: 'Redes Sociais', channel: 'LinkedIn', format: 'Carrossel 4:5', summary: 'Estrutura editorial com CTA.', accent: '#004c46', source: 'fixture_local', bookmarked: false, collectionId: null },
            ],
            collections: [],
            categories: ['Redes Sociais'],
            channels: ['LinkedIn'],
            bookmarkedCount: 0,
          },
        })
      }
      return route.fulfill({ json: {} })
    })

    await page.addInitScript(() => localStorage.setItem('allyo-auth-token', 'parity-test-token'))
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')

    await expect(page.getByRole('heading', { name: /Bem-vindo,/ })).toBeVisible()

    // Popover de Créditos abre e fecha com Escape
    const creditsTrigger = page.getByRole('button', { name: /Créditos disponíveis:/ })
    await creditsTrigger.click()
    await expect(page.getByRole('dialog', { name: 'Créditos' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Créditos' })).toBeHidden()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/home-1440.png', fullPage: true })

    // Quick-start Briefing abre carrossel
    await page.getByRole('button', { name: 'Briefing', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Briefing' })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Briefing' }).getByText('Carrossel estratégico')).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/home-brief-popover.png', fullPage: true })
    await page.keyboard.press('Escape')

    // Navegação nas rotas globais (Inbox, Library, Loops, Performance, Inspiration, Conta)
    await page.getByRole('link', { name: 'Inbox' }).click()
    await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible()
    await expect(page.getByText('Atendimento de Conta').first()).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/inbox-1440.png', fullPage: true })

    await page.getByRole('link', { name: 'Biblioteca' }).click()
    await expect(page.getByRole('heading', { name: 'Biblioteca completa' })).toBeVisible()
    await expect(page.getByText('Carrossel Hero (v1)')).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/library-1440.png', fullPage: true })

    await page.getByRole('link', { name: 'Brand Kit' }).click()
    await expect(page.getByRole('heading', { name: 'Brand Kit', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: /Marca Principal/ }).first().click()
    await expect(page.getByRole('heading', { name: 'Logo', level: 2, exact: true })).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/brand-kit-1440.png', fullPage: true })

    await page.getByRole('button', { name: 'Mais' }).click()
    await page.getByRole('dialog', { name: 'Mais' }).getByRole('button', { name: 'Loops', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Loops' })).toBeVisible()
    await expect(page.getByText('Checkup Semanal de Projetos')).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/loops-1440.png', fullPage: true })

    await page.getByRole('link', { name: 'Performance' }).click()
    await expect(page.getByRole('heading', { name: 'Performance', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: 'Ver exemplo' }).click()
    await expect(page.getByRole('heading', { name: 'Visão geral de performance' })).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/performance-1440.png', fullPage: true })

    await page.getByRole('link', { name: 'Inspiração' }).click()
    await expect(page.getByRole('heading', { name: 'Inspiração', level: 1 })).toBeVisible()
    await expect(page.getByText('Sequência Editorial B2B')).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/inspiration-1440.png', fullPage: true })

    await page.getByRole('link', { name: 'Conta' }).click()
    await expect(page.getByRole('heading', { name: 'Visão geral', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: 'Fontes de dados' }).click()
    await expect(page.getByRole('heading', { name: 'Fontes de dados', level: 1 })).toBeVisible()
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/account-sources-1440.png', fullPage: true })

    // Verifica Tablet 1024x768 e Mobile 390x844 sem overflow
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/performance')
    await expect(page.getByRole('heading', { name: 'Performance', level: 1 })).toBeVisible()
    const tabletOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(tabletOverflow).toBe(false)
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/performance-1024.png', fullPage: true })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: /Bem-vindo,/ })).toBeVisible()
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(mobileOverflow).toBe(false)
    await page.screenshot({ path: '/private/tmp/allyo-visual-qa/home-390.png', fullPage: true })
  })
})
