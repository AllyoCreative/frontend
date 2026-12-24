import type { CreditTransactionSummary } from '../services/api'
import type { Project, ProjectStatus } from '../types'
import { effectiveProjectStatus } from './projectFilters'

export interface UsageProjectRow {
  id: string
  code: string
  name: string
  status: ProjectStatus
  accent: string
  teamName: string
  teamInitial: string
  ownerName: string
  ownerInitials: string
  deliveryLabel: string
  coveredCredits: number
  sortTime: number
}

export interface UsageStatusGroup {
  status: ProjectStatus
  label: string
  totalCoveredCredits: number
  rows: UsageProjectRow[]
}

export interface BalanceProjectRow {
  id: string
  name: string
  subtitle: string
  credits: number
}

export interface MonthlyBalanceSummary {
  isCurrentMonth: boolean
  availableCredits: number
  startingTotal: number
  allowance: number
  carriedOver: number
  adjustments: number
  usedTotal: number
  usedProjects: BalanceProjectRow[]
  usedReconciliationDelta: number
  inProgressTotal: number
  inProgressProjects: BalanceProjectRow[]
  hasMonthActivity: boolean
}

function roundCredits(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatCredits(value: number): string {
  const rounded = roundCredits(value)
  if (Object.is(rounded, -0)) return '0 cr'
  const formatted = Number.isInteger(rounded)
    ? rounded.toLocaleString('pt-BR')
    : rounded.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
  return `${formatted} cr`
}

function isSameYearMonth(isoDate: string | undefined | null, targetMonth: Date): boolean {
  if (!isoDate) return false
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return false
  return parsed.getFullYear() === targetMonth.getFullYear() && parsed.getMonth() === targetMonth.getMonth()
}

function splitProjectTaskCredits(project: Project): { completed: number; inProgress: number } {
  const tasks = project.tasksList || []
  const status = effectiveProjectStatus(project)
  let completed = 0
  let inProgress = 0

  for (const task of tasks) {
    if (task.status === 'Inativa') continue
    const taskCredits = typeof task.credits === 'number' && Number.isFinite(task.credits) && task.credits > 0
      ? task.credits
      : 0
    if (status === 'Concluído' || task.status === 'Concluído') {
      completed += taskCredits
    } else {
      inProgress += taskCredits
    }
  }

  return {
    completed: roundCredits(completed),
    inProgress: roundCredits(inProgress),
  }
}

export function buildMonthlyBalanceSummary(params: {
  allowance: number
  creditBank: number
  creditsAvailable: number
  creditsUsed: number
  projects: readonly Project[]
  creditTransactions: readonly CreditTransactionSummary[]
  workspaceName: string
  selectedMonth: Date
  isCurrentMonth: boolean
}): MonthlyBalanceSummary {
  const {
    allowance,
    creditBank,
    creditsAvailable,
    creditsUsed,
    projects,
    creditTransactions,
    workspaceName,
    selectedMonth,
    isCurrentMonth,
  } = params

  const sharedLabel = workspaceName ? `Saldo compartilhado · ${workspaceName}` : 'Saldo compartilhado'

  if (!isCurrentMonth) {
    const monthTransactions = creditTransactions.filter((entry) => isSameYearMonth(entry.createdAt, selectedMonth))
    const monthProjects = projects.filter(
      (project) =>
        isSameYearMonth(project.updatedAt, selectedMonth) || isSameYearMonth(project.createdAt, selectedMonth),
    )

    const usedProjects: BalanceProjectRow[] = monthProjects
      .map((project) => {
        const { completed, inProgress } = splitProjectTaskCredits(project)
        const total = roundCredits(completed + inProgress)
        return {
          id: project.id,
          name: project.name,
          subtitle: sharedLabel,
          credits: total,
        }
      })
      .filter((row) => row.credits > 0)

    const ledgerDebits = roundCredits(
      monthTransactions
        .filter((entry) => entry.amount < 0)
        .reduce((acc, entry) => acc + Math.abs(entry.amount), 0),
    )
    const trackedUsed = roundCredits(usedProjects.reduce((acc, row) => acc + row.credits, 0))
    const usedTotal = ledgerDebits > 0 ? ledgerDebits : trackedUsed
    const usedReconciliationDelta = roundCredits(usedTotal - trackedUsed)
    const hasMonthActivity = monthTransactions.length > 0 || usedProjects.length > 0

    return {
      isCurrentMonth: false,
      availableCredits: hasMonthActivity ? Math.max(0, roundCredits(allowance - usedTotal)) : 0,
      startingTotal: hasMonthActivity ? roundCredits(allowance) : 0,
      allowance: hasMonthActivity ? roundCredits(allowance) : 0,
      carriedOver: 0,
      adjustments: 0,
      usedTotal,
      usedProjects,
      usedReconciliationDelta,
      inProgressTotal: 0,
      inProgressProjects: [],
      hasMonthActivity,
    }
  }

  const usedProjects: BalanceProjectRow[] = []
  const inProgressProjects: BalanceProjectRow[] = []

  for (const project of projects) {
    const status = effectiveProjectStatus(project)
    if (status === 'Rascunho') continue

    const { completed, inProgress } = splitProjectTaskCredits(project)

    if (status === 'Concluído') {
      usedProjects.push({
        id: project.id,
        name: project.name,
        subtitle: sharedLabel,
        credits: completed,
      })
      continue
    }

    if (completed > 0) {
      usedProjects.push({
        id: `${project.id}-done`,
        name: project.name,
        subtitle: sharedLabel,
        credits: completed,
      })
    }

    inProgressProjects.push({
      id: project.id,
      name: project.name,
      subtitle: sharedLabel,
      credits: inProgress,
    })
  }

  const rawUsed = roundCredits(usedProjects.reduce((acc, row) => acc + row.credits, 0))
  const inProgressTotal = roundCredits(inProgressProjects.reduce((acc, row) => acc + row.credits, 0))
  const trackedTotal = roundCredits(rawUsed + inProgressTotal)
  const usedReconciliationDelta = roundCredits(creditsUsed - trackedTotal)
  const usedTotal = roundCredits(rawUsed + usedReconciliationDelta)

  const baseStarting = roundCredits(allowance + creditBank)
  const expectedAvailable = roundCredits(baseStarting - usedTotal - inProgressTotal)
  const adjustments = roundCredits(creditsAvailable - expectedAvailable)
  const startingTotal = roundCredits(baseStarting + adjustments)

  return {
    isCurrentMonth: true,
    availableCredits: roundCredits(creditsAvailable),
    startingTotal,
    allowance: roundCredits(allowance),
    carriedOver: roundCredits(creditBank),
    adjustments,
    usedTotal,
    usedProjects,
    usedReconciliationDelta,
    inProgressTotal,
    inProgressProjects,
    hasMonthActivity: true,
  }
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AL'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function deliveryLabelForProject(project: Project): string {
  const days = (project.tasksList || [])
    .map((task) => task.deadlineDays)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0)
  if (days.length > 0) {
    const minDays = Math.min(...days)
    return minDays <= 1 ? 'Expresso · 24h' : 'Padrão · 48h+'
  }
  if (project.deadline && project.deadline !== 'A definir') return 'Padrão · 48h+'
  return 'A definir'
}

const USAGE_STATUS_ORDER: readonly ProjectStatus[] = ['Em andamento', 'Em revisão', 'Concluído', 'Rascunho']

const USAGE_STATUS_LABELS: Record<ProjectStatus, string> = {
  'Em andamento': 'Em andamento',
  'Em revisão': 'Em revisão',
  'Concluído': 'Concluído',
  'Rascunho': 'Briefing',
}

export function buildUsageGroups(params: {
  projects: readonly Project[]
  workspaceName: string
  fallbackOwnerName: string
  selectedMonth: Date
  isCurrentMonth: boolean
  statusFilter: ProjectStatus | ''
  teamFilter: string
  sortDesc: boolean
}): UsageStatusGroup[] {
  const {
    projects,
    workspaceName,
    fallbackOwnerName,
    selectedMonth,
    isCurrentMonth,
    statusFilter,
    teamFilter,
    sortDesc,
  } = params

  const rows: UsageProjectRow[] = []

  for (const project of projects) {
    const status = effectiveProjectStatus(project)

    if (!isCurrentMonth) {
      const inSelectedMonth =
        isSameYearMonth(project.updatedAt, selectedMonth) || isSameYearMonth(project.createdAt, selectedMonth)
      if (!inSelectedMonth) continue
    }

    if (statusFilter && status !== statusFilter) continue

    const taskTeams = (project.tasksList || []).map((task) => task.team).filter(Boolean)
    const primaryTeam = taskTeams[0] || workspaceName || 'Equipe'
    if (teamFilter && !taskTeams.includes(teamFilter) && primaryTeam !== teamFilter) continue

    const firstTask = project.tasksList?.[0]
    const ownerName =
      project.requestedBy?.trim() ||
      firstTask?.assigneeName?.trim() ||
      fallbackOwnerName.trim() ||
      'Não definido'

    const { completed } = splitProjectTaskCredits(project)
    const sortTime = new Date(project.updatedAt || project.createdAt || 0).getTime() || 0

    rows.push({
      id: project.id,
      code: firstTask?.publicId || project.id.slice(0, 6),
      name: project.name,
      status,
      accent: project.accent || '#f5eccd',
      teamName: workspaceName || primaryTeam,
      teamInitial: (workspaceName || primaryTeam)[0]?.toUpperCase() || 'A',
      ownerName,
      ownerInitials: initialsFromName(ownerName),
      deliveryLabel: deliveryLabelForProject(project),
      coveredCredits: completed,
      sortTime,
    })
  }

  rows.sort((left, right) => {
    const diff = left.sortTime - right.sortTime
    if (diff !== 0) return sortDesc ? -diff : diff
    return left.name.localeCompare(right.name, 'pt-BR')
  })

  const grouped = new Map<ProjectStatus, UsageProjectRow[]>()
  for (const row of rows) {
    const list = grouped.get(row.status) || []
    list.push(row)
    grouped.set(row.status, list)
  }

  return USAGE_STATUS_ORDER
    .filter((status) => (grouped.get(status)?.length || 0) > 0)
    .map((status) => {
      const groupRows = grouped.get(status) || []
      const totalCoveredCredits = roundCredits(groupRows.reduce((acc, row) => acc + row.coveredCredits, 0))
      return {
        status,
        label: USAGE_STATUS_LABELS[status],
        totalCoveredCredits,
        rows: groupRows,
      }
    })
}
