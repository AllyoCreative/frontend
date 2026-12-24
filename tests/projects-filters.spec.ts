import { expect, test } from '@playwright/test'

function isoDateOffset(daysFromToday: number): string {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + daysFromToday)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const syntheticProjects = [
  {
    id: 'syn-overdue-review',
    name: 'Campanha Atrasada em Revisão',
    service: 'Social Post Pack',
    status: 'Em revisão',
    deadline: isoDateOffset(-2),
    progress: 70,
    tasks: 1,
    unread: 3,
    accent: '#f8e5bd',
    team: ['AL', 'LC'],
    description: 'Projeto sintético atrasado e aguardando aprovação.',
    favorite: true,
    createdAt: isoDateOffset(-10),
    tasksList: [
      {
        id: 'syn-task-1',
        publicId: '900001',
        projectId: 'syn-overdue-review',
        title: 'Peças principais',
        team: 'Design team',
        status: 'Em revisão',
        delivery: 'Aguardando aprovação',
        deadlineAt: isoDateOffset(-2),
        createdAt: isoDateOffset(-10),
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
  {
    id: 'syn-today-progress',
    name: 'Vídeo Institucional Hoje',
    service: 'Motion Ads',
    status: 'Em andamento',
    deadline: isoDateOffset(0),
    progress: 40,
    tasks: 1,
    unread: 0,
    accent: '#d9defb',
    team: ['VT'],
    description: 'Projeto sintético com prazo para hoje.',
    favorite: false,
    createdAt: isoDateOffset(-4),
    tasksList: [
      {
        id: 'syn-task-2',
        publicId: '900002',
        projectId: 'syn-today-progress',
        title: 'Edição principal',
        team: 'Video team',
        status: 'Em andamento',
        deadlineAt: isoDateOffset(0),
        createdAt: isoDateOffset(-4),
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
  {
    id: 'syn-next7-draft',
    name: 'Briefing Próxima Semana',
    service: 'Landing Page',
    status: 'Rascunho',
    deadline: isoDateOffset(5),
    progress: 10,
    tasks: 1,
    unread: 1,
    accent: '#e7ece6',
    team: ['CP'],
    description: 'Projeto sintético em rascunho nos próximos 7 dias.',
    favorite: false,
    createdAt: isoDateOffset(-1),
    tasksList: [
      {
        id: 'syn-task-3',
        publicId: '900003',
        projectId: 'syn-next7-draft',
        title: 'Copy inicial',
        team: 'Copy team',
        status: 'A iniciar',
        deadlineAt: isoDateOffset(5),
        createdAt: isoDateOffset(-1),
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
  {
    id: 'syn-more14-done',
    name: 'Identidade Visual Concluída',
    service: 'Branding',
    status: 'Concluído',
    deadline: isoDateOffset(20),
    progress: 100,
    tasks: 1,
    unread: 0,
    accent: '#bde8e1',
    team: ['AL'],
    description: 'Projeto sintético concluído com prazo acima de 14 dias.',
    favorite: true,
    createdAt: isoDateOffset(-20),
    tasksList: [
      {
        id: 'syn-task-4',
        publicId: '900004',
        projectId: 'syn-more14-done',
        title: 'Guia da marca',
        team: 'Design team',
        status: 'Concluído',
        delivery: 'Aprovado',
        deadlineAt: isoDateOffset(20),
        createdAt: isoDateOffset(-20),
        briefing: { inheritedFromProject: true, deliverables: [], formats: [], creativeDirection: [] },
      },
    ],
  },
]

test('menu pesquisável de filtros em Projetos filtra por status, prazo, mostrar apenas, time e preserva teclado/agrupamento', async ({ page }) => {
  await page.route('http://localhost:4000/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/projects') return route.fulfill({ json: syntheticProjects })
    if (path.endsWith('/auth/me')) {
      return route.fulfill({
        json: {
          user: { id: 'syn-user-1', name: 'Usuário Sintético', email: 'qa@example.invalid' },
          workspace: { id: 'syn-ws-1', name: 'Workspace Sintético' },
        },
      })
    }
    if (path.endsWith('/members')) return route.fulfill({ json: [] })
    if (path.endsWith('/account/overview')) {
      return route.fulfill({
        json: {
          workspace: {
            id: 'syn-ws-1',
            name: 'Workspace Sintético',
            plan: 'Demo',
            creditsAvailable: 20,
            creditAllowance: 20,
            creditsUsed: 0,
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

  await page.addInitScript(() => localStorage.setItem('allyo-auth-token', 'synthetic-projects-filter-token'))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/projetos')

  await expect(page.getByText('Campanha Atrasada em Revisão')).toBeVisible()
  await expect(page.getByText('Vídeo Institucional Hoje')).toBeVisible()

  const filterButton = page.getByRole('button', { name: /^Filtros/ })
  await filterButton.click()

  const dialog = page.getByRole('dialog', { name: 'Filtrar projetos' })
  await expect(dialog).toBeVisible()

  // Foco automático no campo de busca de filtros
  const searchInput = dialog.getByRole('searchbox', { name: 'Buscar filtros' })
  await expect(searchInput).toBeFocused()

  // Busca sem acento encontra "Atrasado"
  await searchInput.fill('atrasado')
  await dialog.getByRole('radio', { name: 'Atrasado' }).click()
  await expect(page.getByText('Campanha Atrasada em Revisão')).toBeVisible()
  await expect(page.getByText('Vídeo Institucional Hoje')).toHaveCount(0)

  // Limpar filtros restaura todos os projetos
  await dialog.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page.getByText('Vídeo Institucional Hoje')).toBeVisible()
  await expect(page.getByText('Briefing Próxima Semana')).toBeVisible()

  // Mostrar apenas: Favoritos + Mensagens não lidas
  await dialog.getByRole('button', { name: 'Favoritos' }).click()
  await expect(page.getByText('Campanha Atrasada em Revisão')).toBeVisible()
  await expect(page.getByText('Identidade Visual Concluída')).toBeVisible()
  await expect(page.getByText('Vídeo Institucional Hoje')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Mensagens não lidas' }).click()
  await expect(page.getByText('Campanha Atrasada em Revisão')).toBeVisible()
  await expect(page.getByText('Identidade Visual Concluída')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Limpar filtros' }).click()

  // Time + agrupamento preservado
  await dialog.getByRole('button', { name: 'Video team' }).click()
  await expect(page.getByText('Vídeo Institucional Hoje')).toBeVisible()
  await expect(page.getByText('Campanha Atrasada em Revisão')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Agrupar por status' }).click()
  await expect(page.locator('.project-group')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Agrupar por status' }).click()
  await expect(page.locator('.project-group')).toHaveCount(1)

  // Escape fecha o menu e devolve foco ao botão Filtros
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(filterButton).toBeFocused()
})
