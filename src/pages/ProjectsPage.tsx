import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  CircleDot,
  Folder,
  List,
  ListFilter,
  Search,
  X,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { SsIcon } from '../components/SupersideIcons'
import type { Project, ProjectStatus } from '../types'
import {
  PROJECT_DEADLINE_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  countActiveProjectFilters,
  dateKey,
  effectiveProjectStatus,
  extractProjectTeams,
  filterAndSortProjects,
  formatProjectDeadline,
  isProjectOverdue,
  matchesFilterSearch,
  parseProjectDate,
  projectRequiresAction,
  startOfDay,
  type ProjectDeadlineFilter,
  type ProjectSortBy,
} from '../utils/projectFilters'

function toSixDigitProjectId(rawId: string): string {
  const digitsOnly = rawId.replace(/\D/g, '')
  if (/^\d{6}$/.test(rawId)) return rawId
  let hash = 2166136261
  for (let i = 0; i < rawId.length; i += 1) {
    hash ^= rawId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const num = 100000 + (Math.abs(hash) % 900000)
  return String(digitsOnly.length === 6 ? digitsOnly : num)
}

function ProjectStatusGlyph({ status }: { status: ProjectStatus | string }) {
  if (status === 'Concluído') {
    return (
      <span className="ss-status-done-icon" aria-hidden="true">
        <Check size={10} strokeWidth={3} />
      </span>
    )
  }
  if (status === 'Rascunho') return <CircleDashed size={14} strokeWidth={1.8} style={{ color: '#6b706d' }} />
  if (status === 'Em revisão') return <CircleDot size={14} strokeWidth={1.8} style={{ color: '#1b1d1f' }} />
  return <span className="project-in-progress-icon" style={{ color: '#1b1d1f' }} aria-hidden="true" />
}

type ProjectsView = 'list' | 'calendar'
type ProjectCollapseOverrides = Record<string, boolean>

function readProjectCollapseOverrides(storageKey: string | null): ProjectCollapseOverrides {
  if (!storageKey) return {}
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (!stored) return {}
    const parsed = JSON.parse(stored)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

const weekDayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

function monthCalendarDays(cursor: Date) {
  const firstDay = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const gridStart = new Date(firstDay)
  gridStart.setDate(firstDay.getDate() - mondayOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return date
  })
}

function ProjectsCalendar({ projects, cursor, showWeekends, onCursorChange, onShowWeekendsChange }: {
  projects: Project[]
  cursor: Date
  showWeekends: boolean
  onCursorChange: (date: Date) => void
  onShowWeekendsChange: (show: boolean) => void
}) {
  const navigate = useNavigate()
  const today = useMemo(() => startOfDay(new Date()), [])
  const days = useMemo(() => monthCalendarDays(cursor), [cursor])
  const visibleDays = showWeekends ? days : days.filter((date) => date.getDay() !== 0 && date.getDay() !== 6)
  const visibleWeekDays = showWeekends ? weekDayNames : weekDayNames.slice(0, 5)
  const taskEntries = useMemo(() => projects.flatMap((project) => (project.tasksList || [])
    .filter((task) => task.status !== 'Inativa')
    .map((task) => ({
      project,
      task,
      start: parseProjectDate(task.createdAt || project.createdAt, today),
      end: parseProjectDate(task.deadlineAt || project.deadline, today),
    }))), [projects, today])
  const scheduledTasks = taskEntries.filter((entry): entry is typeof entry & { start: Date; end: Date } => Boolean(entry.start && entry.end))
  const unscheduledTasks = taskEntries.filter((entry) => !entry.start || !entry.end)
  const rawMonthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(cursor)
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1)

  const changeMonth = (amount: number) => {
    onCursorChange(new Date(cursor.getFullYear(), cursor.getMonth() + amount, 1))
  }

  return (
    <section className="projects-calendar" aria-label={`Calendário de projetos de ${monthLabel}`}>
      <header className="projects-calendar__header">
        <div className="projects-calendar__navigation">
          <h2>{monthLabel}</h2>
          <button type="button" onClick={() => changeMonth(-1)} aria-label="Mês anterior"><ChevronLeft size={21} /></button>
          <button type="button" onClick={() => changeMonth(1)} aria-label="Próximo mês"><ChevronRight size={21} /></button>
          <button type="button" className="projects-calendar__today" onClick={() => onCursorChange(new Date(today.getFullYear(), today.getMonth(), 1))}>Hoje</button>
        </div>
        <label className="projects-calendar__weekends">
          <input type="checkbox" checked={showWeekends} onChange={(event) => onShowWeekendsChange(event.target.checked)} />
          <i aria-hidden="true" />
          <span>Finais de semana</span>
        </label>
      </header>

      <div className={`projects-calendar__grid${showWeekends ? ' has-weekends' : ''}`} role="grid" aria-label={monthLabel}>
        {visibleWeekDays.map((day) => <div className="projects-calendar__weekday" role="columnheader" key={day}>{day}</div>)}
        {visibleDays.map((date, dayIndex) => {
          const day = startOfDay(date)
          const columnCount = showWeekends ? 7 : 5
          const weekStart = Math.floor(dayIndex / columnCount) * columnCount
          const weekDays = visibleDays.slice(weekStart, weekStart + columnCount)
          const weekStartDate = startOfDay(weekDays[0])
          const weekEndDate = startOfDay(weekDays[weekDays.length - 1])
          const weekRanges = scheduledTasks.filter((entry) => startOfDay(entry.end) >= weekStartDate && startOfDay(entry.start) <= weekEndDate)
          const isToday = dateKey(date) === dateKey(today)
          const isOutsideMonth = date.getMonth() !== cursor.getMonth()
          return (
            <div className={`projects-calendar__day${isOutsideMonth ? ' is-outside' : ''}${isToday ? ' is-today' : ''}`} role="gridcell" aria-label={new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date)} key={dateKey(date)}>
              <time dateTime={`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`}>{date.getDate()}</time>
              <div className="projects-calendar__events">
                {weekRanges.map(({ project, task, start, end }) => {
                  const activeOnDay = day >= startOfDay(start) && day <= startOfDay(end)
                  if (!activeOnDay) return <span className="projects-calendar__event-placeholder" aria-hidden="true" key={task.id} />
                  const startsHere = dateKey(start) === dateKey(day)
                  const endsHere = dateKey(end) === dateKey(day)
                  const visualStart = startsHere || dayIndex % columnCount === 0
                  const visualEnd = endsHere || dayIndex % columnCount === columnCount - 1
                  const beginsVisibleRange = visualStart
                  const deadlineTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(end)
                  return (
                    <button
                      type="button"
                      className={`projects-calendar__event projects-calendar__event--range${visualStart ? ' is-range-start' : ''}${visualEnd ? ' is-range-end' : ''}${visualStart && visualEnd ? ' is-range-single' : ''}${task.status === 'Concluído' ? ' is-concluido' : ''}`}
                      style={{ '--project-accent': project.accent } as CSSProperties}
                      onClick={() => navigate(`/projetos/${project.id}/visao-geral?task=${encodeURIComponent(task.id)}`)}
                      title={`${task.title} · ${project.name} · prazo ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(end)}`}
                      aria-label={`${task.title} · ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(day)}`}
                      key={task.id}
                    >
                      <span>{beginsVisibleRange ? task.title : ''}</span>
                      {endsHere && <time>{deadlineTime}</time>}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {unscheduledTasks.length > 0 && (
        <div className="projects-calendar__unscheduled">
          <div><strong>Tarefas sem data</strong><span>Sem criação ou deadline definido</span></div>
          <div>
            {unscheduledTasks.map(({ project, task }) => (
              <button type="button" onClick={() => navigate(`/projetos/${project.id}/visao-geral?task=${encodeURIComponent(task.id)}`)} key={task.id}>
                <i style={{ background: project.accent }} /><span>{task.title}</span><small>{project.name}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function ProjectTableRow({ project }: {
  project: Project
  collapsed?: boolean
  onToggleCollapsed?: () => void
}) {
  const navigate = useNavigate()
  const status = effectiveProjectStatus(project)
  const teamNames = project.team?.length ? project.team.slice(0, 4) : ['AL']
  const needsHighlight = project.unread > 0 || projectRequiresAction(project)
  const designsCount = (project as { designs?: unknown[] }).designs?.length || 0
  const isOverdue = isProjectOverdue(project)
  const updatedLabel = (() => {
    const raw = (project as { updatedAt?: string; createdAt?: string }).updatedAt || (project as { createdAt?: string }).createdAt
    if (!raw) return 'Hoje'
    const dt = new Date(raw)
    if (Number.isNaN(dt.getTime())) return 'Hoje'
    const startToday = new Date()
    startToday.setHours(0, 0, 0, 0)
    const startTarget = new Date(dt)
    startTarget.setHours(0, 0, 0, 0)
    const diffDays = Math.round((startToday.getTime() - startTarget.getTime()) / 86_400_000)
    if (diffDays <= 0) return 'Hoje'
    if (diffDays === 1) return 'Ontem'
    return `Há ${diffDays} dias`
  })()

  return (
    <div
      className="project-row ss-proj-list-row"
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/projetos/${project.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate(`/projetos/${project.id}`)
        }
      }}
    >
      <div className="project-name">
        <span className={`folder-tint${needsHighlight ? ' is-warm' : ''}`}>
          <Folder size={15} strokeWidth={1.7} />
        </span>
        <span className="ss-proj-list-title">
          <strong>
            {project.name}
            <span className="ss-proj-id-pill">#{toSixDigitProjectId(project.id)}</span>
          </strong>
          <small>
            {project.service}
            {project.groupName && (
              <span className="ss-proj-group-pill">
                <Folder size={10} strokeWidth={2} /> {project.groupName}
              </span>
            )}
          </small>
        </span>
      </div>

      <span className="ss-proj-list-status">
        <ProjectStatusGlyph status={status} />
        <span>{status}</span>
      </span>

      <span className="ss-proj-list-updates">
        <small>{updatedLabel}</small>
        {project.unread > 0 && (
          <span className="ss-proj-new-badge">{project.unread} nova{project.unread > 1 ? 's' : ''}</span>
        )}
      </span>

      <span className="ss-proj-avatars">
        {teamNames.map((person, idx) => (
          <span
            key={`${person}-${idx}`}
            className="ss-proj-avatar-dot"
            title={person}
            style={{ background: ['#e7ece6', '#d9defb', '#f7d5e8', '#f8e5bd'][idx % 4] }}
          >
            {person.slice(0, 2).toUpperCase()}
          </span>
        ))}
      </span>

      <span className={`ss-proj-list-date${isOverdue ? ' is-overdue' : ''}`}>
        <Calendar size={14} strokeWidth={1.7} />
        <span>{formatProjectDeadline(project.deadline)}</span>
      </span>

      <span className="ss-proj-list-designs">
        {designsCount > 0 && (
          <>
            <span className="ss-proj-design-minis" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <small>{designsCount} design{designsCount > 1 ? 's' : ''}</small>
          </>
        )}
      </span>
    </div>
  )
}

export function ProjectsPage() {
  const navigate = useNavigate()
  const { projects, currentUser, workspace } = useApp()
  const [view, setView] = useState<ProjectsView>('list')
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const [showWeekends, setShowWeekends] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilters, setStatusFilters] = useState<ProjectStatus[]>([])
  const [deadlineFilter, setDeadlineFilter] = useState<ProjectDeadlineFilter>('any')
  const [actionRequiredOnly, setActionRequiredOnly] = useState(false)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [teamFilters, setTeamFilters] = useState<string[]>([])
  const [sortBy, setSortBy] = useState<ProjectSortBy>('status')
  const [groupByMode, setGroupByMode] = useState<'status' | 'group' | 'none'>('status')
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [filterSearch, setFilterSearch] = useState('')
  const filterWrapRef = useRef<HTMLDivElement | null>(null)
  const filterButtonRef = useRef<HTMLButtonElement | null>(null)
  const filterSearchInputRef = useRef<HTMLInputElement | null>(null)
  const collapseStorageKey = workspace?.id && currentUser?.id ? `allyo-space:collapsed-projects:${workspace.id}:${currentUser.id}` : null
  const [projectCollapseOverrides, setProjectCollapseOverrides] = useState<ProjectCollapseOverrides>(
    () => readProjectCollapseOverrides(collapseStorageKey)
  )

  useEffect(() => {
    if (!isFilterOpen) return
    filterSearchInputRef.current?.focus()

    const handlePointerDown = (event: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsFilterOpen(false)
        filterButtonRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isFilterOpen])

  const displayProjects = useMemo(
    () => projects.map((project) => ({ ...project, status: effectiveProjectStatus(project) })),
    [projects],
  )

  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('')
  const projectGroups = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of displayProjects) {
      const g = p.groupName?.trim()
      if (g) counts.set(g, (counts.get(g) || 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [displayProjects])

  const teamOptions = useMemo(() => extractProjectTeams(displayProjects), [displayProjects])

  const activeFilterCount = useMemo(
    () =>
      countActiveProjectFilters({
        statuses: statusFilters,
        deadline: deadlineFilter,
        actionRequiredOnly,
        unreadOnly,
        favoritesOnly,
        teams: teamFilters,
      }) + (selectedGroupFilter ? 1 : 0),
    [actionRequiredOnly, deadlineFilter, favoritesOnly, selectedGroupFilter, statusFilters, teamFilters, unreadOnly],
  )

  const visible = useMemo(() => {
    const base = filterAndSortProjects(displayProjects, {
      query,
      statuses: statusFilters,
      deadline: deadlineFilter,
      actionRequiredOnly,
      unreadOnly,
      favoritesOnly,
      teams: teamFilters,
      sortBy,
    })
    return selectedGroupFilter
      ? base.filter((p) => (p.groupName?.trim() || '') === selectedGroupFilter)
      : base
  }, [actionRequiredOnly, deadlineFilter, displayProjects, favoritesOnly, query, selectedGroupFilter, sortBy, statusFilters, teamFilters, unreadOnly])

  const statusGroups = useMemo(() => {
    const preferredOrder: ProjectStatus[] = ['Em revisão', 'Em andamento', 'Rascunho', 'Concluído']
    const grouped = new Map<string, Project[]>()
    visible.forEach((project) => grouped.set(project.status, [...(grouped.get(project.status) || []), project]))
    return Array.from(grouped.entries()).sort(([left], [right]) => {
      const leftIndex = preferredOrder.indexOf(left as ProjectStatus)
      const rightIndex = preferredOrder.indexOf(right as ProjectStatus)
      return (leftIndex < 0 ? 99 : leftIndex) - (rightIndex < 0 ? 99 : rightIndex)
    })
  }, [visible])

  const campaignGroups = useMemo(() => {
    const grouped = new Map<string, Project[]>()
    visible.forEach((project) => {
      const label = project.groupName?.trim() || 'Sem grupo'
      grouped.set(label, [...(grouped.get(label) || []), project])
    })
    return Array.from(grouped.entries()).sort(([left], [right]) => {
      if (left === 'Sem grupo') return 1
      if (right === 'Sem grupo') return -1
      return left.localeCompare(right, 'pt-BR')
    })
  }, [visible])

  const filteredGroupOptions = useMemo(
    () => projectGroups.filter((g) => matchesFilterSearch(filterSearch, g.name, ['grupo', 'grupos', 'pasta', 'campanha'])),
    [filterSearch, projectGroups],
  )

  const clearAllFilters = () => {
    setStatusFilters([])
    setDeadlineFilter('any')
    setActionRequiredOnly(false)
    setUnreadOnly(false)
    setFavoritesOnly(false)
    setTeamFilters([])
    setSelectedGroupFilter('')
    setFilterSearch('')
  }

  const toggleStatusFilter = (status: ProjectStatus) => {
    setStatusFilters((current) =>
      current.includes(status) ? current.filter((item) => item !== status) : [...current, status],
    )
  }

  const toggleTeamFilter = (team: string) => {
    setTeamFilters((current) =>
      current.includes(team) ? current.filter((item) => item !== team) : [...current, team],
    )
  }

  const filteredStatusOptions = useMemo(
    () => PROJECT_STATUS_OPTIONS.filter((opt) => matchesFilterSearch(filterSearch, opt.label, ['status', ...opt.keywords])),
    [filterSearch],
  )

  const filteredDeadlineOptions = useMemo(
    () => PROJECT_DEADLINE_OPTIONS.filter((opt) => matchesFilterSearch(filterSearch, opt.label, ['deadline', 'prazo', ...opt.keywords])),
    [filterSearch],
  )

  const showOnlyOptions = useMemo(() => [
    {
      id: 'action-required',
      label: 'Ação necessária',
      keywords: ['acao necessaria', 'action required', 'mostrar apenas', 'show only', 'aprovacao', 'revisao'],
      checked: actionRequiredOnly,
      toggle: () => setActionRequiredOnly((curr) => !curr),
    },
    {
      id: 'unread-messages',
      label: 'Mensagens não lidas',
      keywords: ['mensagens nao lidas', 'unread messages', 'nao lidas', 'mostrar apenas', 'show only'],
      checked: unreadOnly,
      toggle: () => setUnreadOnly((curr) => !curr),
    },
    {
      id: 'favorites',
      label: 'Favoritos',
      keywords: ['favoritos', 'favorites', 'mostrar apenas', 'show only'],
      checked: favoritesOnly,
      toggle: () => setFavoritesOnly((curr) => !curr),
    },
  ], [actionRequiredOnly, favoritesOnly, unreadOnly])

  const filteredShowOnlyOptions = useMemo(
    () => showOnlyOptions.filter((opt) => matchesFilterSearch(filterSearch, opt.label, opt.keywords)),
    [filterSearch, showOnlyOptions],
  )

  const filteredTeamOptions = useMemo(
    () => teamOptions.filter((team) => matchesFilterSearch(filterSearch, team, ['time', 'equipe', 'team'])),
    [filterSearch, teamOptions],
  )

  const showGroupingOption = useMemo(
    () => matchesFilterSearch(filterSearch, 'Agrupar por status', ['agrupar', 'visualizacao', 'exibicao', 'status']),
    [filterSearch],
  )

  const hasVisibleFilterOption =
    filteredStatusOptions.length > 0 ||
    filteredDeadlineOptions.length > 0 ||
    filteredShowOnlyOptions.length > 0 ||
    filteredTeamOptions.length > 0 ||
    filteredGroupOptions.length > 0 ||
    showGroupingOption

  const isBriefingTabActive = statusFilters.length === 1 && statusFilters[0] === 'Rascunho' && !actionRequiredOnly
  const isCompletedTabActive = statusFilters.length === 1 && statusFilters[0] === 'Concluído' && !actionRequiredOnly
  const isAttentionTabActive = actionRequiredOnly && statusFilters.length === 0

  const isProjectCollapsed = (project: Project) => Object.prototype.hasOwnProperty.call(projectCollapseOverrides, project.id)
    ? projectCollapseOverrides[project.id]
    : effectiveProjectStatus(project) === 'Concluído'

  const toggleProject = (project: Project) => setProjectCollapseOverrides((current) => {
    const currentlyCollapsed = Object.prototype.hasOwnProperty.call(current, project.id)
      ? current[project.id]
      : effectiveProjectStatus(project) === 'Concluído'
    const next = { ...current, [project.id]: !currentlyCollapsed }
    if (collapseStorageKey) {
      try {
        window.localStorage.setItem(collapseStorageKey, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
    }
    return next
  })

  return (
    <section className="page-body">
      <header className="page-heading">
        <h1>Projetos</h1>
        <div className="ui-tools">
          <label className="ui-search" aria-label="Buscar projetos">
            <SsIcon id="search" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar projetos" />
          </label>
          <button type="button" className="ui-button primary" onClick={() => navigate('/inbox?new=1')}>
            <SsIcon id="add" /> Criar projeto
          </button>
        </div>
      </header>

      <div className="ui-bar">
        <div className="ui-tabs" role="group" aria-label="Filtros rápidos">
          <button
            type="button"
            className="ui-tab"
            aria-pressed={activeFilterCount === 0}
            onClick={clearAllFilters}
          >
            Todos os projetos
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={isAttentionTabActive}
            onClick={() => {
              setActionRequiredOnly((curr) => !curr)
              setStatusFilters([])
            }}
          >
            Precisa da sua atenção
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={isBriefingTabActive}
            onClick={() => {
              setActionRequiredOnly(false)
              setStatusFilters(isBriefingTabActive ? [] : ['Rascunho'])
            }}
          >
            Briefing
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={isCompletedTabActive}
            onClick={() => {
              setActionRequiredOnly(false)
              setStatusFilters(isCompletedTabActive ? [] : ['Concluído'])
            }}
          >
            Concluídos
          </button>
        </div>

        <div className="ui-tools">
          <div className="ss-proj-filter-wrap" ref={filterWrapRef}>
            <button
              ref={filterButtonRef}
              type="button"
              className={`ui-button ss-proj-filter-trigger${activeFilterCount > 0 ? ' has-active' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={isFilterOpen}
              aria-controls="projects-filter-popover"
              onClick={() => setIsFilterOpen((open) => !open)}
            >
              <ListFilter size={14} strokeWidth={1.8} />
              <span>Filtros</span>
              {activeFilterCount > 0 && (
                <span className="ss-proj-filter-count" aria-label={`${activeFilterCount} filtro${activeFilterCount > 1 ? 's' : ''} ativo${activeFilterCount > 1 ? 's' : ''}`}>
                  {activeFilterCount}
                </span>
              )}
            </button>

            {isFilterOpen && (
              <div
                id="projects-filter-popover"
                className="ss-proj-filter-popover"
                role="dialog"
                aria-label="Filtrar projetos"
              >
                <div className="ss-proj-filter-search">
                  <Search size={14} strokeWidth={1.8} aria-hidden="true" />
                  <input
                    ref={filterSearchInputRef}
                    type="search"
                    value={filterSearch}
                    onChange={(event) => setFilterSearch(event.target.value)}
                    placeholder="Buscar filtros..."
                    aria-label="Buscar filtros"
                  />
                  {filterSearch && (
                    <button
                      type="button"
                      className="ss-proj-filter-search-clear"
                      aria-label="Limpar busca de filtros"
                      onClick={() => {
                        setFilterSearch('')
                        filterSearchInputRef.current?.focus()
                      }}
                    >
                      <X size={12} strokeWidth={2} />
                    </button>
                  )}
                </div>

                <div className="ss-proj-filter-body">
                  {!hasVisibleFilterOption ? (
                    <p className="ss-proj-filter-empty">Nenhum filtro encontrado</p>
                  ) : (
                    <>
                      {filteredStatusOptions.length > 0 && (
                        <div className="ss-proj-filter-section" role="group" aria-label="Status">
                          <span className="ss-proj-filter-heading">Status</span>
                          {filteredStatusOptions.map((option) => {
                            const selected = statusFilters.includes(option.value)
                            return (
                              <button
                                key={option.value}
                                type="button"
                                className="ss-proj-filter-option"
                                aria-pressed={selected}
                                onClick={() => toggleStatusFilter(option.value)}
                              >
                                <span className={`ss-proj-filter-check${selected ? ' is-checked' : ''}`} aria-hidden="true">
                                  {selected && <Check size={11} strokeWidth={2.5} />}
                                </span>
                                <ProjectStatusGlyph status={option.value} />
                                <span className="ss-proj-filter-label">{option.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {filteredDeadlineOptions.length > 0 && (
                        <div className="ss-proj-filter-section" role="radiogroup" aria-label="Prazo">
                          <span className="ss-proj-filter-heading">Prazo</span>
                          {filteredDeadlineOptions.map((option) => {
                            const selected = deadlineFilter === option.value
                            return (
                              <button
                                key={option.value}
                                type="button"
                                role="radio"
                                className="ss-proj-filter-option"
                                aria-checked={selected}
                                onClick={() => setDeadlineFilter(option.value)}
                              >
                                <span className={`ss-proj-filter-radio${selected ? ' is-checked' : ''}`} aria-hidden="true" />
                                <span className="ss-proj-filter-label">{option.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {filteredShowOnlyOptions.length > 0 && (
                        <div className="ss-proj-filter-section" role="group" aria-label="Mostrar apenas">
                          <span className="ss-proj-filter-heading">Mostrar apenas</span>
                          {filteredShowOnlyOptions.map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              className="ss-proj-filter-option"
                              aria-pressed={option.checked}
                              onClick={option.toggle}
                            >
                              <span className={`ss-proj-filter-check${option.checked ? ' is-checked' : ''}`} aria-hidden="true">
                                {option.checked && <Check size={11} strokeWidth={2.5} />}
                              </span>
                              <span className="ss-proj-filter-label">{option.label}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {filteredTeamOptions.length > 0 && (
                        <div className="ss-proj-filter-section" role="group" aria-label="Time">
                          <span className="ss-proj-filter-heading">Time</span>
                          {filteredTeamOptions.map((team) => {
                            const selected = teamFilters.includes(team)
                            return (
                              <button
                                key={team}
                                type="button"
                                className="ss-proj-filter-option"
                                aria-pressed={selected}
                                onClick={() => toggleTeamFilter(team)}
                              >
                                <span className={`ss-proj-filter-check${selected ? ' is-checked' : ''}`} aria-hidden="true">
                                  {selected && <Check size={11} strokeWidth={2.5} />}
                                </span>
                                <span className="ss-proj-filter-label">{team}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {filteredGroupOptions.length > 0 && (
                        <div className="ss-proj-filter-section" role="group" aria-label="Grupos de projetos">
                          <span className="ss-proj-filter-heading">Grupos</span>
                          {filteredGroupOptions.map((g) => {
                            const selected = selectedGroupFilter === g.name
                            return (
                              <button
                                key={g.name}
                                type="button"
                                className="ss-proj-filter-option"
                                aria-pressed={selected}
                                onClick={() => setSelectedGroupFilter((curr) => (curr === g.name ? '' : g.name))}
                              >
                                <span className={`ss-proj-filter-check${selected ? ' is-checked' : ''}`} aria-hidden="true">
                                  {selected && <Check size={11} strokeWidth={2.5} />}
                                </span>
                                <Folder size={13} strokeWidth={1.8} style={{ color: '#484a4d' }} />
                                <span className="ss-proj-filter-label">{g.name}</span>
                                <small style={{ marginLeft: 'auto', color: '#7c8681', fontSize: 11 }}>{g.count}</small>
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {showGroupingOption && (
                        <div className="ss-proj-filter-section" role="radiogroup" aria-label="Agrupamento">
                          <span className="ss-proj-filter-heading">Agrupar por</span>
                          {([
                            ['status', 'Status'],
                            ['group', 'Grupo de projeto'],
                            ['none', 'Sem agrupamento'],
                          ] as const).map(([mode, label]) => {
                            const selected = groupByMode === mode
                            return (
                              <button
                                key={mode}
                                type="button"
                                role="radio"
                                className="ss-proj-filter-option"
                                aria-checked={selected}
                                onClick={() => setGroupByMode(mode)}
                              >
                                <span className={`ss-proj-filter-radio${selected ? ' is-checked' : ''}`} aria-hidden="true" />
                                <span className="ss-proj-filter-label">{label}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {activeFilterCount > 0 && (
                  <div className="ss-proj-filter-footer">
                    <button
                      type="button"
                      className="ss-proj-filter-clear"
                      onClick={clearAllFilters}
                    >
                      Limpar filtros
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <details className="ui-dropdown">
            <summary className="ui-icon" aria-label="Ordenar projetos" title="Ordenar">
              <ArrowUpDown size={15} strokeWidth={1.8} />
            </summary>
            <div className="ui-menu">
              {([
                ['status', 'Por status'],
                ['name', 'Por nome'],
                ['deadline', 'Por prazo'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={sortBy === key}
                  onClick={(e) => {
                    setSortBy(key)
                    e.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                >
                  <span>{label}</span>
                  <span aria-hidden="true">{sortBy === key ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          </details>

          <button
            type="button"
            className="ui-icon"
            aria-label={view === 'list' ? 'Alternar para calendário' : 'Alternar para lista'}
            title={view === 'list' ? 'Calendário' : 'Lista'}
            onClick={() => setView((v) => (v === 'list' ? 'calendar' : 'list'))}
          >
            {view === 'list' ? <List size={15} strokeWidth={1.8} /> : <CalendarDays size={15} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {view === 'calendar' ? (
        <ProjectsCalendar
          projects={visible}
          cursor={calendarCursor}
          showWeekends={showWeekends}
          onCursorChange={setCalendarCursor}
          onShowWeekendsChange={setShowWeekends}
        />
      ) : visible.length === 0 ? (
        <div className="ui-empty boxed">
          <div className="empty-icon"><SsIcon id="projects" /></div>
          <h2>Nenhum projeto encontrado</h2>
          <p>{projects.length === 0 ? 'Você ainda não possui projetos nesta conta.' : 'Tente alterar a busca ou remover os filtros.'}</p>
          {projects.length > 0 && (activeFilterCount > 0 || query.trim()) ? (
            <button
              type="button"
              className="ui-button"
              onClick={() => {
                clearAllFilters()
                setQuery('')
              }}
            >
              Limpar filtros
            </button>
          ) : (
            <button type="button" className="ui-button primary" onClick={() => navigate('/inbox?new=1')}>
              <SsIcon id="add" /> Criar primeiro projeto
            </button>
          )}
        </div>
      ) : (
        <div className="data-table">
          <div className="project-table-head">
            <span>Nome</span>
            <span>Status</span>
            <span>Atualizações</span>
            <span>Responsável</span>
            <span>Prazo</span>
            <span>Designs</span>
          </div>

          {groupByMode === 'status' ? (
            statusGroups.map(([status, groupedProjects]) => (
              <details key={status} className="project-group" open>
                <summary>
                  <ChevronDown size={14} strokeWidth={1.8} />
                  <ProjectStatusGlyph status={status} />
                  <span>{status}</span>
                  <small>{groupedProjects.length}</small>
                </summary>
                {groupedProjects.map((project) => (
                  <ProjectTableRow
                    key={project.id}
                    project={project}
                    collapsed={isProjectCollapsed(project)}
                    onToggleCollapsed={() => toggleProject(project)}
                  />
                ))}
              </details>
            ))
          ) : groupByMode === 'group' ? (
            campaignGroups.map(([groupLabel, groupedProjects]) => (
              <details key={groupLabel} className="project-group" open>
                <summary>
                  <ChevronDown size={14} strokeWidth={1.8} />
                  <Folder size={14} strokeWidth={1.8} style={{ color: '#484a4d' }} />
                  <span>{groupLabel}</span>
                  <small>{groupedProjects.length}</small>
                </summary>
                {groupedProjects.map((project) => (
                  <ProjectTableRow
                    key={project.id}
                    project={project}
                    collapsed={isProjectCollapsed(project)}
                    onToggleCollapsed={() => toggleProject(project)}
                  />
                ))}
              </details>
            ))
          ) : (
            visible.map((project) => (
              <ProjectTableRow
                key={project.id}
                project={project}
                collapsed={isProjectCollapsed(project)}
                onToggleCollapsed={() => toggleProject(project)}
              />
            ))
          )}
        </div>
      )}
    </section>
  )
}
