import { useMemo, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  Star,
} from 'lucide-react'
import { useApp } from '../AppContext'
import { StatusPill } from '../components/StatusPill'
import { SsIcon } from '../components/SupersideIcons'
import type { Project, ProjectStatus, ProjectTask } from '../types'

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

const monthNumbers: Record<string, number> = {
  jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5,
  jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
}
const weekDayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function parseDate(value: string | null | undefined, today = new Date()): Date | null {
  if (!value || value === 'A definir') return null
  if (value.toLocaleLowerCase('pt-BR') === 'hoje') return startOfDay(today)
  const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) return parsed
  const match = value.trim().toLocaleLowerCase('pt-BR').match(/^(\d{1,2})\s+([a-zç]{3})$/)
  if (!match) return null
  const month = monthNumbers[match[2]]
  if (month === undefined) return null
  return new Date(today.getFullYear(), month, Number(match[1]))
}

function formatDeadline(value: string | null | undefined, today = new Date()) {
  const date = parseDate(value, today)
  if (!date) return 'Sem prazo definido'
  const sameDay = dateKey(date) === dateKey(today)
  const dateLabel = sameDay ? 'Hoje' : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
  const hasTime = Boolean(value?.includes('T'))
  return hasTime ? `${dateLabel}, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}` : dateLabel
}

function effectiveStatus(project: Project): ProjectStatus {
  const tasks = project.tasksList || []
  if (tasks.length > 0 && tasks.every((task) => task.status === 'Concluído')) return 'Concluído'
  if (project.status === 'Concluído' && tasks.length > 0) return tasks.some((task) => task.status === 'Em revisão') ? 'Em revisão' : 'Em andamento'
  return project.status
}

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
      start: parseDate(task.createdAt || project.createdAt, today),
      end: parseDate(task.deadlineAt || project.deadline, today),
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

function ProjectTableRow({ project, collapsed, onToggleCollapsed }: {
  project: Project
  collapsed: boolean
  onToggleCollapsed: () => void
}) {
  const navigate = useNavigate()
  const { toggleProjectFavorite } = useApp()
  const [savingFavorite, setSavingFavorite] = useState(false)
  const status = effectiveStatus(project)
  const lead = project.team?.[0] || 'AL'
  const tasks: ProjectTask[] = project.tasksList || []

  const toggleFavorite = async (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (savingFavorite) return
    setSavingFavorite(true)
    try {
      await toggleProjectFavorite(project.id)
    } finally {
      setSavingFavorite(false)
    }
  }

  return (
    <>
      <div className="project-row">
        <div className="project-name">
          <button
            type="button"
            className="ui-icon"
            style={{ width: 24, height: 24, border: 0, background: 'transparent' }}
            aria-label={collapsed ? `Expandir tarefas de ${project.name}` : `Recolher tarefas de ${project.name}`}
            aria-expanded={!collapsed}
            onClick={onToggleCollapsed}
          >
            <ChevronRight size={14} style={{ transform: collapsed ? 'none' : 'rotate(90deg)', transition: 'transform 120ms' }} />
          </button>
          <span className="folder-tint"><SsIcon id="projects" /></span>
          <button
            type="button"
            className="breadcrumb-link"
            style={{ textAlign: 'left', fontWeight: 500 }}
            onClick={() => navigate(`/projetos/${project.id}`)}
          >
            {project.name}
            <small>{project.service}</small>
          </button>
        </div>

        <span><StatusPill status={status} /></span>

        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          {project.unread > 0 ? `${project.unread} nova(s)` : `${tasks.length} tarefa(s)`}
        </span>

        <span>
          <span className="initial-badge" title={lead}>{lead.slice(0, 2).toUpperCase()}</span>
        </span>

        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          <SsIcon id="brief" />
          {formatDeadline(project.deadline)}
        </span>

        <div className="ui-tools">
          <button
            type="button"
            className="ui-icon"
            style={{ border: 0, background: 'transparent', color: project.favorite ? '#d97706' : '#848984' }}
            disabled={savingFavorite}
            onClick={(e) => void toggleFavorite(e)}
            aria-label={project.favorite ? `Remover ${project.name} dos favoritos` : `Adicionar ${project.name} aos favoritos`}
            aria-pressed={Boolean(project.favorite)}
          >
            <Star size={15} fill={project.favorite ? 'currentColor' : 'none'} />
          </button>
          <details className="ui-dropdown">
            <summary className="ui-icon" aria-label={`Ações para ${project.name}`}>
              <SsIcon id="more" />
            </summary>
            <div className="ui-menu">
              <button type="button" onClick={() => navigate(`/projetos/${project.id}`)}>Abrir projeto</button>
              <button type="button" onClick={() => navigate(`/projetos/${project.id}/mensagens`)}>Abrir chat</button>
              <button type="button" onClick={() => navigate(`/projetos/${project.id}/entregas`)}>Ver entregas</button>
            </div>
          </details>
        </div>
      </div>

      {!collapsed && tasks.length > 0 && (
        <div style={{ paddingLeft: 56, paddingBottom: 8, display: 'grid', gap: 4 }}>
          {tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className="side-link"
              style={{ border: '1px solid #f0f1ef', borderRadius: 6, background: '#fafbfa', justifyContent: 'space-between' }}
              onClick={() => navigate(`/projetos/${project.id}/visao-geral?task=${encodeURIComponent(task.id)}`)}
            >
              <span>{task.title} · <small style={{ marginLeft: 4 }}>{task.team || 'Equipe Allyo'}</small></span>
              <span className="ui-tools">
                {task.delivery && <span className="ui-badge ui-badge--blue">{task.delivery}</span>}
                <StatusPill status={task.status} />
              </span>
            </button>
          ))}
        </div>
      )}
    </>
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
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [teamFilter, setTeamFilter] = useState('')
  const [sortBy, setSortBy] = useState<'status' | 'name' | 'deadline'>('status')
  const [groupByStatus, setGroupByStatus] = useState(true)
  const collapseStorageKey = workspace?.id && currentUser?.id ? `allyo-space:collapsed-projects:${workspace.id}:${currentUser.id}` : null
  const [projectCollapseOverrides, setProjectCollapseOverrides] = useState<ProjectCollapseOverrides>(
    () => readProjectCollapseOverrides(collapseStorageKey)
  )

  const displayProjects = useMemo(() => projects.map((project) => ({ ...project, status: effectiveStatus(project) })), [projects])

  const statusOptions = useMemo(
    () => Array.from(new Set(displayProjects.map((project) => project.status))).sort(),
    [displayProjects]
  )

  const teamOptions = useMemo(() => {
    const names = new Set(displayProjects.flatMap((project) => project.tasksList?.map((task) => task.team).filter(Boolean) || []))
    return Array.from(names).sort() as string[]
  }, [displayProjects])

  const visible = useMemo(() => {
    const filtered = displayProjects.filter((project) => {
      const matchesQuery = `${project.name} ${project.service}`.toLowerCase().includes(query.toLowerCase())
      const matchesAttention = !attentionOnly || project.status === 'Em revisão'
      const matchesStatus = !statusFilter || project.status === statusFilter
      const taskTeams = project.tasksList?.map((task) => task.team) || []
      const matchesTeam = !teamFilter || taskTeams.includes(teamFilter)
      return matchesQuery && matchesAttention && matchesStatus && matchesTeam
    })
    return [...filtered].sort((left, right) => {
      if (sortBy === 'name') return left.name.localeCompare(right.name, 'pt-BR')
      if (sortBy === 'deadline') {
        const today = startOfDay(new Date())
        const leftDate = parseDate(left.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
        const rightDate = parseDate(right.deadline, today)?.getTime() ?? Number.MAX_SAFE_INTEGER
        return leftDate - rightDate
      }
      return left.status.localeCompare(right.status, 'pt-BR') || left.name.localeCompare(right.name, 'pt-BR')
    })
  }, [attentionOnly, displayProjects, query, sortBy, statusFilter, teamFilter])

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

  const isProjectCollapsed = (project: Project) => Object.prototype.hasOwnProperty.call(projectCollapseOverrides, project.id)
    ? projectCollapseOverrides[project.id]
    : effectiveStatus(project) === 'Concluído'

  const toggleProject = (project: Project) => setProjectCollapseOverrides((current) => {
    const currentlyCollapsed = Object.prototype.hasOwnProperty.call(current, project.id)
      ? current[project.id]
      : effectiveStatus(project) === 'Concluído'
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
          <button type="button" className="ui-button primary" onClick={() => navigate('/novo-projeto')}>
            <SsIcon id="add" /> Criar projeto
          </button>
        </div>
      </header>

      <div className="ui-bar">
        <div className="ui-tabs" role="group" aria-label="Filtros rápidos">
          <button
            type="button"
            className="ui-tab"
            aria-pressed={!attentionOnly && !statusFilter}
            onClick={() => {
              setAttentionOnly(false)
              setStatusFilter('')
            }}
          >
            Todos os projetos
          </button>
          <button
            type="button"
            className="ui-tab"
            aria-pressed={attentionOnly}
            onClick={() => {
              setAttentionOnly((curr) => !curr)
              setStatusFilter('')
            }}
          >
            Ação necessária
          </button>
          {statusOptions.map((st) => (
            <button
              key={st}
              type="button"
              className="ui-tab"
              aria-pressed={statusFilter === st}
              onClick={() => {
                setAttentionOnly(false)
                setStatusFilter(statusFilter === st ? '' : st)
              }}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="ui-tools">
          {teamOptions.length > 0 && (
            <details className="ui-dropdown">
              <summary className="ui-button">
                {teamFilter || 'Todos os times'} <SsIcon id="chevron" />
              </summary>
              <div className="ui-menu">
                <button
                  type="button"
                  aria-pressed={!teamFilter}
                  onClick={(e) => {
                    setTeamFilter('')
                    e.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                >
                  <span>Todos os times</span>
                  <span aria-hidden="true">{!teamFilter ? '✓' : ''}</span>
                </button>
                {teamOptions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={teamFilter === t}
                    onClick={(e) => {
                      setTeamFilter(t)
                      e.currentTarget.closest('details')?.removeAttribute('open')
                    }}
                  >
                    <span>{t}</span>
                    <span aria-hidden="true">{teamFilter === t ? '✓' : ''}</span>
                  </button>
                ))}
              </div>
            </details>
          )}

          <details className="ui-dropdown">
            <summary className="ui-icon" aria-label="Ordenar projetos" title="Ordenar">
              <SsIcon id="chevron" />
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
            className="ui-button"
            aria-pressed={groupByStatus}
            onClick={() => setGroupByStatus((g) => !g)}
          >
            {groupByStatus ? 'Agrupado: Status' : 'Lista plana'}
          </button>

          <div className="ui-tabs" role="group" aria-label="Modo de visualização">
            <button type="button" className="ui-tab" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List size={14} /> Lista
            </button>
            <button type="button" className="ui-tab" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
              <CalendarDays size={14} /> Calendário
            </button>
          </div>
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
          <button type="button" className="ui-button primary" onClick={() => navigate('/novo-projeto')}>
            <SsIcon id="add" /> Criar primeiro projeto
          </button>
        </div>
      ) : (
        <div className="data-table">
          <div className="project-table-head">
            <span>Nome</span>
            <span>Status</span>
            <span>Atualizações</span>
            <span>Responsável</span>
            <span>Prazo</span>
            <span>Ações</span>
          </div>

          {groupByStatus ? (
            statusGroups.map(([status, groupedProjects]) => (
              <details key={status} className="project-group" open>
                <summary>
                  <SsIcon id="chevron" />
                  <SsIcon id="brain" />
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
