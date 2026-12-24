import type { Project, ProjectStatus } from '../types'

export type ProjectDeadlineFilter = 'any' | 'today' | 'next7' | 'next14' | 'more14' | 'overdue'
export type ProjectSortBy = 'status' | 'name' | 'deadline'

export interface ProjectFiltersState {
  query: string
  statuses: ProjectStatus[]
  deadline: ProjectDeadlineFilter
  actionRequiredOnly: boolean
  unreadOnly: boolean
  favoritesOnly: boolean
  teams: string[]
  sortBy: ProjectSortBy
}

export interface ProjectStatusOption {
  value: ProjectStatus
  label: string
  keywords: string[]
}

export interface ProjectDeadlineOption {
  value: ProjectDeadlineFilter
  label: string
  keywords: string[]
}

export const PROJECT_STATUS_OPTIONS: readonly ProjectStatusOption[] = [
  { value: 'Em revisão', label: 'Em revisão', keywords: ['aguardando aprovacao', 'needs approval', 'revisao', 'aprovacao'] },
  { value: 'Em andamento', label: 'Em andamento', keywords: ['em producao', 'in progress', 'andamento'] },
  { value: 'Rascunho', label: 'Briefing (Rascunho)', keywords: ['briefing', 'rascunho', 'draft'] },
  { value: 'Concluído', label: 'Concluído', keywords: ['fechado', 'encerrado', 'closed', 'concluido'] },
]

export const PROJECT_DEADLINE_OPTIONS: readonly ProjectDeadlineOption[] = [
  { value: 'any', label: 'Qualquer prazo', keywords: ['qualquer', 'todos', 'any time', 'prazo'] },
  { value: 'today', label: 'Hoje', keywords: ['hoje', 'today', 'prazo'] },
  { value: 'next7', label: 'Próximos 7 dias', keywords: ['7 dias', 'semana', 'next 7 days', 'prazo'] },
  { value: 'next14', label: 'Próximos 14 dias', keywords: ['14 dias', 'quinzena', 'next 14 days', 'prazo'] },
  { value: 'more14', label: 'Mais de 14 dias', keywords: ['mais de 14', 'futuro', 'more than 14 days', 'prazo'] },
  { value: 'overdue', label: 'Atrasado', keywords: ['atrasado', 'vencido', 'overdue', 'prazo'] },
]

const MONTH_NUMBERS: Record<string, number> = {
  jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5,
  jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
}

const MS_PER_DAY = 86_400_000

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function normalizeFilterSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
}

export function matchesFilterSearch(search: string, label: string, keywords: readonly string[] = []): boolean {
  const normalizedQuery = normalizeFilterSearch(search)
  if (!normalizedQuery) return true
  const haystack = [label, ...keywords].map(normalizeFilterSearch).join(' ')
  return haystack.includes(normalizedQuery)
}

export function parseProjectDate(value: string | null | undefined, today = new Date()): Date | null {
  if (!value || value === 'A definir') return null
  if (value.toLocaleLowerCase('pt-BR') === 'hoje') return startOfDay(today)
  const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) return parsed
  const match = value.trim().toLocaleLowerCase('pt-BR').match(/^(\d{1,2})\s+([a-zç]{3})$/)
  if (!match) return null
  const month = MONTH_NUMBERS[match[2]]
  if (month === undefined) return null
  return new Date(today.getFullYear(), month, Number(match[1]))
}

export function formatProjectDeadline(value: string | null | undefined, today = new Date()): string {
  const date = parseProjectDate(value, today)
  if (!date) return 'Sem prazo definido'
  const sameDay = dateKey(date) === dateKey(today)
  const dateLabel = sameDay
    ? 'Hoje'
    : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
  const hasTime = Boolean(value?.includes('T'))
  return hasTime
    ? `${dateLabel}, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}`
    : dateLabel
}

export function effectiveProjectStatus(project: Project): ProjectStatus {
  const tasks = project.tasksList || []
  if (tasks.length > 0 && tasks.every((task) => task.status === 'Concluído')) return 'Concluído'
  if (project.status === 'Concluído' && tasks.length > 0) {
    return tasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento'
  }
  return project.status
}

export function isProjectOverdue(project: Project, today = new Date()): boolean {
  if (effectiveProjectStatus(project) === 'Concluído') return false
  const parsed = parseProjectDate(project.deadline, today)
  if (!parsed) return false
  return startOfDay(parsed).getTime() < startOfDay(today).getTime()
}

export function projectRequiresAction(project: Project): boolean {
  if (effectiveProjectStatus(project) === 'Em revisão') return true
  return (project.tasksList || []).some(
    (task) => task.status === 'Em revisão' || task.delivery === 'Aguardando aprovação',
  )
}

export function matchesDeadlineFilter(
  project: Project,
  deadlineFilter: ProjectDeadlineFilter,
  today = new Date(),
): boolean {
  if (deadlineFilter === 'any') return true
  const parsed = parseProjectDate(project.deadline, today)
  if (!parsed) return false

  const todayStart = startOfDay(today)
  const deadlineStart = startOfDay(parsed)
  const diffDays = Math.round((deadlineStart.getTime() - todayStart.getTime()) / MS_PER_DAY)

  if (deadlineFilter === 'today') return diffDays === 0
  if (deadlineFilter === 'next7') return diffDays >= 0 && diffDays <= 7
  if (deadlineFilter === 'next14') return diffDays >= 0 && diffDays <= 14
  if (deadlineFilter === 'more14') return diffDays > 14
  return effectiveProjectStatus(project) !== 'Concluído' && diffDays < 0
}

export function extractProjectTeams(projects: readonly Project[]): string[] {
  const names = new Set(
    projects.flatMap((project) => project.tasksList?.map((task) => task.team).filter(Boolean) || []),
  )
  return Array.from(names).sort((left, right) => left.localeCompare(right, 'pt-BR'))
}

export function countActiveProjectFilters(state: Pick<
  ProjectFiltersState,
  'statuses' | 'deadline' | 'actionRequiredOnly' | 'unreadOnly' | 'favoritesOnly' | 'teams'
>): number {
  return (
    state.statuses.length +
    (state.deadline !== 'any' ? 1 : 0) +
    (state.actionRequiredOnly ? 1 : 0) +
    (state.unreadOnly ? 1 : 0) +
    (state.favoritesOnly ? 1 : 0) +
    state.teams.length
  )
}

export function filterAndSortProjects(
  projects: readonly Project[],
  state: ProjectFiltersState,
  today = new Date(),
): Project[] {
  const normalizedQuery = normalizeFilterSearch(state.query)

  const filtered = projects.filter((project) => {
    const status = effectiveProjectStatus(project)
    const matchesQuery =
      !normalizedQuery ||
      normalizeFilterSearch(`${project.name} ${project.service}`).includes(normalizedQuery)
    const matchesStatus = state.statuses.length === 0 || state.statuses.includes(status)
    const matchesDeadline = matchesDeadlineFilter(project, state.deadline, today)
    const matchesAction = !state.actionRequiredOnly || projectRequiresAction(project)
    const matchesUnread = !state.unreadOnly || (project.unread || 0) > 0
    const matchesFavorites = !state.favoritesOnly || Boolean(project.favorite)
    const taskTeams = project.tasksList?.map((task) => task.team).filter(Boolean) || []
    const matchesTeam = state.teams.length === 0 || state.teams.some((team) => taskTeams.includes(team))

    return (
      matchesQuery &&
      matchesStatus &&
      matchesDeadline &&
      matchesAction &&
      matchesUnread &&
      matchesFavorites &&
      matchesTeam
    )
  })

  return [...filtered].sort((left, right) => {
    if (state.sortBy === 'name') return left.name.localeCompare(right.name, 'pt-BR')
    if (state.sortBy === 'deadline') {
      const leftDate = parseProjectDate(left.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
      const rightDate = parseProjectDate(right.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
      return leftDate - rightDate
    }
    return left.status.localeCompare(right.status, 'pt-BR') || left.name.localeCompare(right.name, 'pt-BR')
  })
}
