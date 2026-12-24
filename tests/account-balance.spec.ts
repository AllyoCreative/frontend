import { expect, test } from '@playwright/test'

const syntheticProjects = [
  {
    id: 'bal-done-1',
    name: 'Motion Ad Sintético',
    service: 'Motion Ads',
    status: 'Concluído',
    deadline: '2026-12-10',
    progress: 100,
    tasks: 1,
    unread: 0,
    accent: '#bde8e1',
    team: ['AL'],
    description: '',
    favorite: false,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    tasksList: [
      {
        id: 'bal-t1',
        publicId: '800001',
        projectId: 'bal-done-1',
        title: 'Motion principal',
        team: 'Video team',
        status: 'Concluído',
        delivery: 'Aprovado',
        credits: 6,
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
  {
    id: 'bal-active-1',
    name: 'Campanha UGC Sintética',
    service: 'UGC Ads',
    status: 'Em andamento',
    deadline: '2026-12-28',
    progress: 45,
    tasks: 1,
    unread: 1,
    accent: '#f8e5bd',
    team: ['VT'],
    description: '',
    favorite: false,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    tasksList: [
      {
        id: 'bal-t2',
        publicId: '800002',
        projectId: 'bal-active-1',
        title: 'Vídeos UGC',
        team: 'Video team',
        status: 'Em andamento',
        credits: 4,
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
]

test('aba Saldo exibe fechamento coerente entre Saldo inicial, utilizado e em andamento', async ({ page }) => {
  await page.route('http://localhost:4000/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/projects') return route.fulfill({ json: syntheticProjects })
    if (path.endsWith('/auth/me')) {
      return route.fulfill({
        json: {
          user: { id: 'syn-user-1', name: 'Usuário Sintético', email: 'qa@example.invalid' },
          workspace: { id: 'syn-ws-1', name: 'Marca Sintética', plan: 'Enterprise', credits: 15 },
        },
      })
    }
    if (path.endsWith('/members')) return route.fulfill({ json: [] })
    if (path.endsWith('/account/overview')) {
      return route.fulfill({
        json: {
          workspace: {
            id: 'syn-ws-1',
            name: 'Marca Sintética',
            plan: 'Enterprise',
            contractStatus: 'VIGENTE',
            planStatus: 'ATIVO',
            boosterIncluded: false,
            monthlyBoosterUnits: 0,
            simultaneousTaskLimit: 2,
            creditsAvailable: 15,
            creditAllowance: 20,
            creditBank: 5,
            creditsUsed: 10,
            boosters: 0,
            cycleStart: null,
            cycleEnd: null,
            contractStart: null,
            contractEnd: null,
          },
          members: [],
          brands: [],
          teams: [],
          contracts: [],
          creditTransactions: [],
          creditPackages: [],
        },
      })
    }
    return route.fulfill({ json: {} })
  })

  await page.addInitScript(() => localStorage.setItem('allyo-auth-token', 'synthetic-balance-token'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/conta/creditos')

  await expect(page.getByText('Detalhes do saldo')).toBeVisible()
  await expect(page.locator('.balance-amount strong')).toHaveText('15 cr')

  // Saldo inicial: 20 + 5 = 25 cr
  await expect(page.getByRole('button', { name: /Saldo inicial/ })).toContainText('25 cr')

  // Saldo utilizado: 1 projeto (6 cr)
  const usedTrigger = page.getByRole('button', { name: /Saldo utilizado/ })
  await expect(usedTrigger).toContainText('6 cr')
  await expect(usedTrigger).toContainText('1 projeto')
  await expect(page.getByText('Motion Ad Sintético')).toBeVisible()
  await expect(page.getByText('Saldo compartilhado · Marca Sintética').first()).toBeVisible()

  // Saldo em andamento: 1 projeto em andamento (4 cr), expansível
  const inProgressTrigger = page.getByRole('button', { name: /Saldo em andamento/ })
  await expect(inProgressTrigger).toContainText('4 cr')
  await expect(inProgressTrigger).toContainText('1 projeto em andamento')
  await expect(page.getByText('Campanha UGC Sintética')).toBeVisible()

  // Recolher e expandir Saldo em andamento
  await inProgressTrigger.click()
  await expect(page.getByText('Campanha UGC Sintética')).toBeHidden()
  await inProgressTrigger.click()
  await expect(page.getByText('Campanha UGC Sintética')).toBeVisible()

  // Aba Uso: tabela agrupada por status com 5 colunas e subtotais coerentes
  await page.getByRole('button', { name: 'Uso' }).click()
  await expect(page.locator('.acc-usage-head')).toContainText('Projeto')
  await expect(page.locator('.acc-usage-head')).toContainText('Coberto')
  await expect(page.getByRole('button', { name: /Em andamento/ })).toContainText('0 cr')
  await expect(page.getByRole('button', { name: /Concluído/ })).toContainText('6 cr')
  await expect(page.getByText('Campanha UGC Sintética')).toBeVisible()
  await expect(page.getByText('Motion Ad Sintético')).toBeVisible()
})
